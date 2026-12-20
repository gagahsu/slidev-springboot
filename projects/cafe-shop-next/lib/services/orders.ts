// 訂單（004）的商業規則。route.ts 和頁面都呼叫這裡，不直接用 Prisma（constitution §2）。
// 金額一律用資料庫的價格重算（constitution §3）；扣庫存用條件式更新，不先查再扣（plan §3.1）。
import { calcTotals } from '@/lib/cart/rules';
import { prisma } from '@/lib/db';
import { Prisma } from '@/lib/generated/prisma/client';
import { BizError } from '@/lib/http';
import { ORDER_MESSAGES } from '@/lib/orders/messages';
import { newOrderNo } from '@/lib/orders/order-no';
import { totalsFor } from '@/lib/orders/pickup';
import type { FulfillmentMethod, OrderStatus } from '@/lib/generated/prisma/enums';
import { CANCEL_REASONS, canChangeTo, PAYMENT_TIMEOUT_MINUTES, statusLabel } from '@/lib/orders/status';
import { toTaipeiLocalIso, toTaipeiLocalIsoOrNull } from '@/lib/orders/time';
import { lockCart } from '@/lib/services/locks';
import type { ExpireOrdersResult, OrderDetail, OrderSummary } from '@/lib/types';
import type { CheckoutInput } from '@/lib/validation/orders';

/** 撞號時整個 createOrder 最多跑幾次（plan §3.2） */
const ORDER_NO_ATTEMPTS = 3;

const orderDetailSelect = {
  orderNo: true,
  status: true,
  fulfillmentMethod: true,
  itemsAmount: true,
  shippingFee: true,
  totalAmount: true,
  receiverName: true,
  receiverPhone: true,
  receiverAddress: true,
  note: true,
  trackingNo: true,
  createdAt: true,
  paidAt: true,
  shippedAt: true,
  completedAt: true,
  cancelledAt: true,
  cancelReason: true,
  items: {
    orderBy: { id: 'asc' },
    select: {
      productId: true,
      variantId: true,
      productName: true,
      variantName: true,
      unitPrice: true,
      quantity: true,
      subtotal: true,
    },
  },
  // 005 R11：最新一筆付款（建立時間最晚的；一樣時 id 大的），只取狀態
  payments: {
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 1,
    select: { status: true },
  },
} satisfies Prisma.OrderSelect;

type OrderDetailRow = Prisma.OrderGetPayload<{ select: typeof orderDetailSelect }>;

/**
 * 資料庫的訂單 → 契約的 OrderDetail；payments、warning 只有後台會填，客人一律 null（plan §3.7）。
 * lastPaymentStatus：最新一筆付款的狀態，沒有付款紀錄是 null（005 R11、005 plan §2）。
 */
function toOrderDetail(row: OrderDetailRow): OrderDetail {
  return {
    orderNo: row.orderNo,
    status: row.status,
    // 自取的 SHIPPED／COMPLETED 是「可取貨」「已取貨」（004 §4 v2.0、AC-26）
    statusLabel: statusLabel(row.status, row.fulfillmentMethod),
    fulfillmentMethod: row.fulfillmentMethod,
    itemsAmount: row.itemsAmount,
    shippingFee: row.shippingFee,
    totalAmount: row.totalAmount,
    receiverName: row.receiverName,
    receiverPhone: row.receiverPhone,
    receiverAddress: row.receiverAddress,
    note: row.note,
    trackingNo: row.trackingNo,
    createdAt: toTaipeiLocalIso(row.createdAt),
    paidAt: toTaipeiLocalIsoOrNull(row.paidAt),
    shippedAt: toTaipeiLocalIsoOrNull(row.shippedAt),
    completedAt: toTaipeiLocalIsoOrNull(row.completedAt),
    cancelledAt: toTaipeiLocalIsoOrNull(row.cancelledAt),
    cancelReason: row.cancelReason,
    items: row.items,
    lastPaymentStatus: row.payments[0]?.status ?? null,
    payments: null,
    warning: null,
  };
}

/**
 * 撞到 orders.order_no 的 unique（R10）。
 * driver adapter 的 meta 格式跟內建引擎不同（001 plan §3.2），所以把 meta 整個找一遍有沒有這個欄位。
 */
function isOrderNoConflict(e: unknown): boolean {
  if (!(e instanceof Prisma.PrismaClientKnownRequestError) || e.code !== 'P2002') return false;
  const meta = JSON.stringify(e.meta ?? {});
  return meta.includes('order_no') || meta.includes('orderNo');
}

export type CreateOrderDeps = {
  /** 訂單編號產生器；測試用來重現撞號 */
  newOrderNo?: (now: Date) => string;
};

/**
 * 下單（R1～R6、R10、R15；AC-01～AC-06、AC-13、AC-14、AC-21～AC-23；plan §3.1、§3.2、§8.5）。
 * 到店自取：運費 0、總額 = 小計、地址存 ''；宅配照 calcTotals（v1.x 行為不變）。
 * 撞號時整個交易已經 rollback，在交易外重跑，最多 3 次；第三次還撞就丟出去（500）。
 */
export async function createOrder(userId: number, input: CheckoutInput, deps: CreateOrderDeps = {}): Promise<OrderDetail> {
  const makeOrderNo = deps.newOrderNo ?? newOrderNo;
  for (let attempt = 1; ; attempt++) {
    try {
      return await createOrderOnce(userId, input, makeOrderNo);
    } catch (e) {
      if (attempt >= ORDER_NO_ATTEMPTS || !isOrderNoConflict(e)) throw e;
    }
  }
}

async function createOrderOnce(userId: number, input: CheckoutInput, makeOrderNo: (now: Date) => string): Promise<OrderDetail> {
  // R15：沒帶取貨方式就是宅配（v1.x 的呼叫方式行為不變）
  const fulfillmentMethod = input.fulfillmentMethod ?? 'DELIVERY';
  const row = await prisma.$transaction(async (tx) => {
    // 跟 003 的購物車寫入同一把鎖：同一位會員重複送出、結帳途中改購物車，都會排隊（plan §3.1）
    await lockCart(tx, userId);

    // R1：用資料庫裡這位會員的購物車；順序跟購物車頁一樣
    const lines = await tx.cartItem.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        variantId: true,
        quantity: true,
        variant: { select: { name: true, deletedAt: true, product: { select: { name: true, status: true } } } },
      },
    });
    if (lines.length === 0) throw new BizError(400, ORDER_MESSAGES.cartEmpty);

    // R4：依購物車順序，第一個下架或規格已刪除的
    const offShelf = lines.find((l) => l.variant.product.status !== 'ON_SALE' || l.variant.deletedAt !== null);
    if (offShelf) throw new BizError(400, ORDER_MESSAGES.offShelf(offShelf.variant.product.name));

    // R4、R5：依 variantId 由小到大條件式扣庫存（避免死結）；第一個扣不下去的 → 409，整個交易復原
    const byVariant = [...lines].sort((a, b) => a.variantId - b.variantId);
    for (const line of byVariant) {
      const { count } = await tx.productVariant.updateMany({
        where: { id: line.variantId, deletedAt: null, stock: { gte: line.quantity } },
        data: { stock: { decrement: line.quantity } },
      });
      if (count === 0) {
        throw new BizError(409, ORDER_MESSAGES.stockShort(line.variant.product.name, line.variant.name));
      }
    }

    // R2、R3：扣完才讀價格與名稱（這些規格列已被這個交易鎖住，價格在 commit 前不會被改）
    const variants = await tx.productVariant.findMany({
      where: { id: { in: lines.map((l) => l.variantId) } },
      select: { id: true, name: true, price: true, productId: true, product: { select: { name: true } } },
    });
    const variantById = new Map(variants.map((v) => [v.id, v]));
    const items = lines.map((line) => {
      const v = variantById.get(line.variantId)!;
      return {
        productId: v.productId,
        variantId: v.id,
        productName: v.product.name,
        variantName: v.name,
        unitPrice: v.price,
        quantity: line.quantity,
        subtotal: v.price * line.quantity,
      };
    });
    // 運費規則只有一份（003 R5）；宅配照 calcTotals 不變
    const delivery = calcTotals(items.map((i) => ({ price: i.unitPrice, quantity: i.quantity, available: true })));
    // R2 v2.0：到店自取運費一律 0、總額 = 小計；地址不儲存，存 ''（ADR-003、plan §8.5）
    // 結帳頁顯示的金額也用同一個 totalsFor（T18）
    const isPickup = fulfillmentMethod === 'PICKUP';
    const { itemsAmount, shippingFee, totalAmount } = totalsFor(delivery, fulfillmentMethod);

    const order = await tx.order.create({
      data: {
        orderNo: makeOrderNo(new Date()),
        userId,
        status: 'PENDING_PAYMENT',
        fulfillmentMethod,
        itemsAmount,
        shippingFee,
        totalAmount,
        receiverName: input.receiverName,
        receiverPhone: input.receiverPhone,
        receiverAddress: isPickup ? '' : input.receiverAddress,
        note: input.note,
        items: { create: items },
      },
      select: orderDetailSelect,
    });

    // R6：能走到這裡代表每一行都下單了
    await tx.cartItem.deleteMany({ where: { userId } });
    return order;
  });

  return toOrderDetail(row);
}

/**
 * 我的訂單（plan §3.7）：只查自己的（R9），新的在前，一次全部回傳（規格 §3 不分頁）。
 * itemCount = 所有明細的數量加總，不是行數（R11）。
 */
export async function listOrders(userId: number): Promise<OrderSummary[]> {
  const rows = await prisma.order.findMany({
    where: { userId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: {
      orderNo: true,
      status: true,
      fulfillmentMethod: true,
      totalAmount: true,
      receiverName: true,
      createdAt: true,
      items: { select: { quantity: true } },
    },
  });
  return rows.map((row) => ({
    orderNo: row.orderNo,
    status: row.status,
    statusLabel: statusLabel(row.status, row.fulfillmentMethod),
    fulfillmentMethod: row.fulfillmentMethod,
    totalAmount: row.totalAmount,
    itemCount: row.items.reduce((sum, i) => sum + i.quantity, 0),
    receiverName: row.receiverName,
    createdAt: toTaipeiLocalIso(row.createdAt),
  }));
}

/** 訂單明細：一律用 orderNo + userId 查，不存在或不是自己的都是 404（R9、AC-09、constitution §4） */
export async function getOrder(userId: number, orderNo: string): Promise<OrderDetail> {
  const row = await prisma.order.findFirst({ where: { orderNo, userId }, select: orderDetailSelect });
  if (!row) throw new BizError(404, ORDER_MESSAGES.notFound);
  return toOrderDetail(row);
}

/**
 * 取消一張訂單（plan §3.4.2）：客人取消、逾時取消、006 管理員取消共用，只差允許的起始狀態和原因。
 * 1. 條件式更新：狀態還在 fromStatuses 裡才改成 CANCELLED（同時有人改過 → count = 0，什麼都不做）。
 * 2. 改到了才依 variantId 由小到大把數量加回庫存（跟扣庫存同一個順序，避免死結；plan §3.1）。
 *    規格已軟刪除、商品已下架也照樣加回（plan §3.4.3）。
 * 回傳是否真的取消了這張訂單。要在呼叫端的交易裡跑（改 orders 和 product_variants 兩張表，constitution §3）。
 *
 * method（004 v2.0、plan §8.5）：
 * - 沒給：照宅配的圖檢查 fromStatuses、where 不加取貨方式（客人取消、逾時只動 PENDING_PAYMENT，兩種圖都允許，呼叫端不用改）。
 * - 有給：照那個取貨方式的圖檢查、where 多 fulfillmentMethod。006 取消可取貨的自取訂單用（SHIPPED → CANCELLED 只有自取的圖有，R18）。
 */
export async function cancelOrderTx(
  tx: Prisma.TransactionClient,
  orderId: number,
  fromStatuses: readonly OrderStatus[],
  reason: string,
  /** 取消時間（逾時取消用排程的 now；plan §3.4.2）；沒給就是現在 */
  now: Date = new Date(),
  /** 取貨方式（plan §8.5）；沒給就照宅配的圖、不限定訂單的取貨方式 */
  method?: FulfillmentMethod,
): Promise<boolean> {
  // 照狀態圖檢查（規格 §4、constitution §3）：宅配只允許待付款、已付款 → 已取消，自取多可取貨；傳錯是程式 bug
  const invalid = fromStatuses.filter((s) => !canChangeTo(s, 'CANCELLED', method));
  if (invalid.length > 0) throw new Error(`不能從 ${invalid.join(', ')} 取消訂單`);

  const { count } = await tx.order.updateMany({
    where: {
      id: orderId,
      status: { in: [...fromStatuses] },
      // 有給取貨方式時，訂單不是這個取貨方式 → count = 0，回 false
      ...(method === undefined ? {} : { fulfillmentMethod: method }),
    },
    data: { status: 'CANCELLED', cancelledAt: now, cancelReason: reason },
  });
  if (count === 0) return false;

  const items = await tx.orderItem.findMany({
    where: { orderId },
    orderBy: [{ variantId: 'asc' }, { id: 'asc' }],
    select: { variantId: true, quantity: true },
  });
  for (const item of items) {
    await tx.productVariant.update({
      where: { id: item.variantId },
      data: { stock: { increment: item.quantity } },
    });
  }
  return true;
}

/**
 * 逾時取消（R8、AC-11；plan §3.4.2、§3.4.3）：Vercel Cron 每分鐘經 /api/cron/expire-orders 呼叫。
 * 1. 找出待付款而且「超過」30 分鐘（createdAt < now - 30 分；剛好 30:00 不算）的訂單，舊的先，最多 limit 張。
 * 2. 每張各自一個交易呼叫 cancelOrderTx（條件式更新）：同時有客人取消、付款通知、另一個排程改過的，
 *    count = 0，什麼都不做，所以重複、重疊執行都只會加回一次庫存。
 * 回傳這次真的取消了幾張；剩下的下一分鐘繼續。
 */
export async function expireOverdueOrders(now: Date, limit: number): Promise<ExpireOrdersResult> {
  const deadline = new Date(now.getTime() - PAYMENT_TIMEOUT_MINUTES * 60_000);
  const overdue = await prisma.order.findMany({
    where: { status: 'PENDING_PAYMENT', createdAt: { lt: deadline } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: limit,
    select: { id: true },
  });

  let cancelled = 0;
  for (const { id } of overdue) {
    try {
      const done = await prisma.$transaction((tx) => cancelOrderTx(tx, id, ['PENDING_PAYMENT'], CANCEL_REASONS.timeout, now));
      if (done) cancelled++;
    } catch (e) {
      // 一張失敗不影響別張（plan §3.4.2），下一分鐘會再試。只記訂單 id 和錯誤種類，不印收件人資料。
      console.error('逾時取消失敗', { orderId: id, error: e instanceof Error ? e.name : typeof e, code: (e as { code?: unknown })?.code });
    }
  }
  return { cancelled };
}

/**
 * 客人取消（R7、R9；AC-07～AC-09；plan §3.7）。
 * 只找自己的訂單（不是自己的、不存在都是 404）；只有待付款可以取消，其他 → 409。
 * 已逾時但排程還沒跑到的待付款訂單照樣可以取消，原因是「客人取消」。
 */
export async function cancelByCustomer(userId: number, orderNo: string): Promise<OrderDetail> {
  const row = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({ where: { orderNo, userId }, select: { id: true } });
    if (!order) throw new BizError(404, ORDER_MESSAGES.notFound);

    // count = 0：不是待付款（可能剛被排程、付款通知或另一個請求改掉）
    const cancelled = await cancelOrderTx(tx, order.id, ['PENDING_PAYMENT'], CANCEL_REASONS.customer);
    if (!cancelled) throw new BizError(409, ORDER_MESSAGES.cancelNotPending);

    return tx.order.findUniqueOrThrow({ where: { id: order.id }, select: orderDetailSelect });
  });
  return toOrderDetail(row);
}

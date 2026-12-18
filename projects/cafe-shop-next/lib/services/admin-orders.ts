// 後台的訂單（規格 006 R4、R5；plan §3.4）。Server Action（app/admin/_actions/orders.ts）和後台頁面呼叫這裡（constitution §2）。
// - 輸入已經過 lib/validation/admin.ts（訂單編號格式、物流單號、取消原因的上限）。
// - 出貨、改物流單號、完成：「狀態還是 X 才改」的條件式更新（plan §3.4.1、§3.4.2）。兩個管理員同時按、跟取消或付款通知同時，
//   只有一方改得到；count = 0 時重新讀：找不到 → 404，狀態不對 → 409。不先查再改。
// - 管理員取消：先 SELECT … FOR UPDATE 鎖訂單，看「取消那一刻」是待付款還是已付款（決定原因要不要加 R5 的後綴），
//   再呼叫 004 的 cancelOrderTx（條件式更新 + 依 variantId 加回庫存），同一個交易（plan §3.4.3、constitution §3）。
//   鎖的順序：訂單列 → 規格列，跟 005 createPayment、逾時排程一致。
// - 時間存 UTC（timestamptz），回傳轉成台北本地時間（跟 004 的 OrderDetail 一樣）。
// - 訂單沒有 'use cache'，action 成功後 refresh() 後台自己的畫面就好（plan §3.8.2）。
// - 列表、明細（R6、R10；plan §3.4.4）：明細的警告用 paymentWarnings()；列表的 `需人工處理` 用 SQL 算同樣的三個條件，
//   不把每張訂單的付款都撈回來。兩邊的判斷要一致（tests/integration/admin-order-list.test.ts 用同一組資料測兩邊）。
import { prisma } from '@/lib/db';
import { ADMIN_MESSAGES as M } from '@/lib/admin/messages';
import { paymentWarnings } from '@/lib/ecpay/warnings';
import { Prisma } from '@/lib/generated/prisma/client';
import type { OrderStatus } from '@/lib/generated/prisma/enums';
import { BizError } from '@/lib/http';
import { canChangeTo, STATUS_LABELS } from '@/lib/orders/status';
import { toTaipeiLocalIso, toTaipeiLocalIsoOrNull } from '@/lib/orders/time';
import { cancelOrderTx } from '@/lib/services/orders';
import type { AdminOrderDetail, AdminOrderListItem, AdminPage } from '@/lib/types';
import {
  ADMIN_PAGE_SIZE,
  type AdminOrderListQuery,
  type CancelOrderInput,
  type CompleteOrderInput,
  type ShipOrderInput,
  type UpdateTrackingNoInput,
} from '@/lib/validation/admin';

type Db = Prisma.TransactionClient | typeof prisma;

/** 管理員可以從這兩個狀態取消（R5：004 狀態圖的兩個「→ CANCELLED」箭頭） */
const ADMIN_CANCELLABLE: readonly OrderStatus[] = ['PENDING_PAYMENT', 'PAID'];

const adminOrderSelect = {
  orderNo: true,
  status: true,
  itemsAmount: true,
  shippingFee: true,
  totalAmount: true,
  receiverName: true,
  receiverPhone: true,
  receiverAddress: true,
  note: true,
  trackingNo: true,
  trackingNoUpdatedAt: true,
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
  // R6：所有付款紀錄，依建立時間（一樣時 id 小的在前）
  payments: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      merchantTradeNo: true,
      amount: true,
      status: true,
      rtnCode: true,
      rtnMsg: true,
      simulatePaid: true,
      paymentDate: true,
      createdAt: true,
    },
  },
} satisfies Prisma.OrderSelect;

type AdminOrderRow = Prisma.OrderGetPayload<{ select: typeof adminOrderSelect }>;

function toAdminOrderDetail(row: AdminOrderRow): AdminOrderDetail {
  return {
    orderNo: row.orderNo,
    status: row.status,
    statusLabel: STATUS_LABELS[row.status],
    itemsAmount: row.itemsAmount,
    shippingFee: row.shippingFee,
    totalAmount: row.totalAmount,
    receiverName: row.receiverName,
    receiverPhone: row.receiverPhone,
    receiverAddress: row.receiverAddress,
    note: row.note,
    trackingNo: row.trackingNo,
    trackingNoUpdatedAt: toTaipeiLocalIsoOrNull(row.trackingNoUpdatedAt),
    createdAt: toTaipeiLocalIso(row.createdAt),
    paidAt: toTaipeiLocalIsoOrNull(row.paidAt),
    shippedAt: toTaipeiLocalIsoOrNull(row.shippedAt),
    completedAt: toTaipeiLocalIsoOrNull(row.completedAt),
    cancelledAt: toTaipeiLocalIsoOrNull(row.cancelledAt),
    cancelReason: row.cancelReason,
    items: row.items,
    payments: row.payments.map((p) => ({
      id: p.id,
      merchantTradeNo: p.merchantTradeNo,
      amount: p.amount,
      status: p.status,
      rtnCode: p.rtnCode,
      rtnMsg: p.rtnMsg,
      simulatePaid: p.simulatePaid,
      paymentDate: toTaipeiLocalIsoOrNull(p.paymentDate),
      createdAt: toTaipeiLocalIso(p.createdAt),
    })),
    warnings: paymentWarnings({ status: row.status, paidAt: row.paidAt }, row.payments),
  };
}

async function readAdminOrder(db: Db, orderNo: string): Promise<AdminOrderDetail> {
  const row = await db.order.findUnique({ where: { orderNo }, select: adminOrderSelect });
  if (!row) throw new BizError(404, M.orderNotFound);
  return toAdminOrderDetail(row);
}

/** 後台訂單明細：狀態、明細、收件人、付款紀錄、R6 的警告。找不到 → 404 找不到這張訂單 */
export function getAdminOrder(orderNo: string): Promise<AdminOrderDetail> {
  return readAdminOrder(prisma, orderNo);
}

/**
 * 條件式更新改到 0 筆時決定回哪一句（資料已經沒有被改）：訂單不存在 → 404；否則狀態不對 → 409 conflictMessage。
 */
async function failUnchanged(orderNo: string, conflictMessage: string): Promise<never> {
  const exists = await prisma.order.findUnique({ where: { orderNo }, select: { id: true } });
  if (!exists) throw new BizError(404, M.orderNotFound);
  throw new BizError(409, conflictMessage);
}

/** 出貨（R4、AC-03、AC-04、AC-20）：PAID → SHIPPED，記物流單號與出貨時間 */
export async function shipOrder(input: ShipOrderInput): Promise<AdminOrderDetail> {
  if (!canChangeTo('PAID', 'SHIPPED')) throw new Error('狀態圖不允許 PAID → SHIPPED');
  const { count } = await prisma.order.updateMany({
    where: { orderNo: input.orderNo, status: 'PAID' },
    data: { status: 'SHIPPED', trackingNo: input.trackingNo, shippedAt: new Date() },
  });
  if (count === 0) await failUnchanged(input.orderNo, M.shipNotPaid);
  return readAdminOrder(prisma, input.orderNo);
}

/** 修改物流單號（R4 v2.0、AC-31）：只有 SHIPPED（還沒完成）；記最後修改時間，出貨時間不變 */
export async function updateTrackingNo(input: UpdateTrackingNoInput): Promise<AdminOrderDetail> {
  const { count } = await prisma.order.updateMany({
    where: { orderNo: input.orderNo, status: 'SHIPPED' },
    data: { trackingNo: input.trackingNo, trackingNoUpdatedAt: new Date() },
  });
  if (count === 0) await failUnchanged(input.orderNo, M.trackingNotShipped);
  return readAdminOrder(prisma, input.orderNo);
}

/** 完成（R4、AC-16）：SHIPPED → COMPLETED，記完成時間 */
export async function completeOrder(input: CompleteOrderInput): Promise<AdminOrderDetail> {
  if (!canChangeTo('SHIPPED', 'COMPLETED')) throw new Error('狀態圖不允許 SHIPPED → COMPLETED');
  const { count } = await prisma.order.updateMany({
    where: { orderNo: input.orderNo, status: 'SHIPPED' },
    data: { status: 'COMPLETED', completedAt: new Date() },
  });
  if (count === 0) await failUnchanged(input.orderNo, M.completeNotShipped);
  return readAdminOrder(prisma, input.orderNo);
}

/**
 * 管理員取消（R5、AC-05、AC-18、AC-19；plan §3.4.3）。
 * 先鎖訂單列：付款通知、逾時排程、另一個管理員同時改的話在這裡排隊，鎖到之後看到的狀態就是取消那一刻的狀態。
 * 已付款的原因加「（已付款，我們會盡快退款給您）」（客人看得到）。
 */
export async function cancelByAdmin(input: CancelOrderInput): Promise<AdminOrderDetail> {
  return prisma.$transaction(async (tx) => {
    const [locked] = await tx.$queryRaw<{ id: number; status: OrderStatus }[]>`
      SELECT id, status FROM orders WHERE order_no = ${input.orderNo} FOR UPDATE`;
    if (!locked) throw new BizError(404, M.orderNotFound);
    if (!ADMIN_CANCELLABLE.includes(locked.status)) throw new BizError(409, M.cancelNotAllowed);

    const reason = locked.status === 'PAID' ? `${input.reason}${M.paidCancelSuffix}` : input.reason;
    // 訂單列已經鎖住，狀態不會再變；count = 0 只會是程式寫錯，照樣回 409，不會改到資料
    const cancelled = await cancelOrderTx(tx, locked.id, [locked.status], reason);
    if (!cancelled) throw new BizError(409, M.cancelNotAllowed);

    return readAdminOrder(tx, input.orderNo);
  });
}


/**
 * Prisma 的 contains 會變成 ILIKE '%…%'，不會跳脫 % 和 _（跟 002 lib/services/catalog.ts 同一個做法）。
 * PostgreSQL 的 LIKE 預設用反斜線跳脫，所以先跳脫 \、%、_，讓它們都當一般字元。
 */
function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * 訂單列表（R10、AC-35）：新的在前（下單時間；一樣時 id 大的在前），每頁 20 筆；可以用狀態篩選、
 * 用訂單編號或收件人姓名的一段搜尋（大小寫不分）。query 要先用 parseAdminOrderListQuery 整理過。
 * `需人工處理`（R6）：這一頁的訂單用一個 SQL 算（plan §3.4.4），條件跟 paymentWarnings() 的三句一樣：
 *   (1)／(2) 已取消，而且取消前已付款（paid_at 有值）或之後收到 PAID 的付款；(3) PAID 的付款 ≥ 2 筆。
 */
export async function listAdminOrders(query: AdminOrderListQuery): Promise<AdminPage<AdminOrderListItem>> {
  const { page, status, q } = query;
  const where: Prisma.OrderWhereInput = {
    ...(status !== undefined && { status }),
    ...(q !== undefined && {
      OR: [
        { orderNo: { contains: escapeLike(q), mode: 'insensitive' } },
        { receiverName: { contains: escapeLike(q), mode: 'insensitive' } },
      ],
    }),
  };

  // count 與 findMany 放同一個交易，拿到同一個快照
  const [totalElements, rows] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: page * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      select: { id: true, orderNo: true, createdAt: true, receiverName: true, totalAmount: true, status: true },
    }),
  ]);

  const flagged = new Set<number>();
  if (rows.length > 0) {
    const flags = await prisma.$queryRaw<{ id: number }[]>`
      SELECT o.id
      FROM orders o
      WHERE o.id IN (${Prisma.join(rows.map((r) => r.id))})
        AND (
          (o.status = 'CANCELLED'
            AND (o.paid_at IS NOT NULL
                 OR EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.id AND p.status = 'PAID')))
          OR (SELECT count(*) FROM payments p WHERE p.order_id = o.id AND p.status = 'PAID') >= 2
        )`;
    for (const f of flags) flagged.add(f.id);
  }

  return {
    content: rows.map((r) => ({
      orderNo: r.orderNo,
      createdAt: toTaipeiLocalIso(r.createdAt),
      receiverName: r.receiverName,
      totalAmount: r.totalAmount,
      status: r.status,
      statusLabel: STATUS_LABELS[r.status],
      needsManualHandling: flagged.has(r.id),
    })),
    page,
    size: ADMIN_PAGE_SIZE,
    totalElements,
    totalPages: Math.ceil(totalElements / ADMIN_PAGE_SIZE),
  };
}

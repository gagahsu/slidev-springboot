// 後台的訂單（規格 006 R4、R4a、R5；plan §3.4、§12.2）。Server Action（app/admin/_actions/orders.ts）和後台頁面呼叫這裡（constitution §2）。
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
import type { FulfillmentMethod, OrderStatus, PaymentStatus } from '@/lib/generated/prisma/enums';
import { BizError } from '@/lib/http';
import { canChangeTo, statusLabel } from '@/lib/orders/status';
import { toTaipeiLocalIso, toTaipeiLocalIsoOrNull } from '@/lib/orders/time';
import { cancelOrderTx } from '@/lib/services/orders';
import { QUERY_MESSAGES } from '@/lib/ecpay/messages';
import { applyQueryResult, queryTrade, type QueryDeps, type QueryTradeResult } from '@/lib/services/payment';
import type { AdminOrderDetail, AdminOrderListItem, AdminPage, AdminPaymentApply, AdminPaymentQuery } from '@/lib/types';
import {
  ADMIN_PAGE_SIZE,
  type AdminOrderListQuery,
  type CancelOrderInput,
  type CompleteOrderInput,
  type MarkPickedUpInput,
  type MarkReadyForPickupInput,
  type PaymentQueryInput,
  type ShipOrderInput,
  type UpdateTrackingNoInput,
} from '@/lib/validation/admin';

type Db = Prisma.TransactionClient | typeof prisma;

/**
 * 管理員可以從哪些狀態取消（R5：004 狀態圖的「→ CANCELLED」箭頭）。
 * 宅配：待付款、已付款；到店自取多「可取貨」（SHIPPED，v3.0、plan §12.2）。
 */
const ADMIN_CANCELLABLE: Readonly<Record<FulfillmentMethod, readonly OrderStatus[]>> = {
  DELIVERY: ['PENDING_PAYMENT', 'PAID'],
  PICKUP: ['PENDING_PAYMENT', 'PAID', 'SHIPPED'],
};
const CANCEL_NOT_ALLOWED: Readonly<Record<FulfillmentMethod, string>> = {
  DELIVERY: M.cancelNotAllowed,
  PICKUP: M.cancelNotAllowedPickup,
};

const adminOrderSelect = {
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
    fulfillmentMethod: row.fulfillmentMethod,
    // 自取的 SHIPPED／COMPLETED 是「可取貨」「已取貨」（R4a、AC-39、AC-42；004 的 statusLabel）
    statusLabel: statusLabel(row.status, row.fulfillmentMethod),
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

/** 條件式更新改到 0 筆時要用的訊息：這個操作只給哪一種取貨方式、取貨方式不對／狀態不對各回哪一句 */
type FailRule = { method: FulfillmentMethod; wrongMethod: string; wrongStatus: string };

/**
 * 條件式更新改到 0 筆時決定回哪一句（資料已經沒有被改；plan §12.2）：
 * 訂單不存在 → 404；取貨方式不對 → 409 wrongMethod；否則狀態不對 → 409 wrongStatus（規格 v3.1 R4a 的檢查順序）。
 * 取貨方式下單後不會變（004 R15），所以這裡讀到的一定準；狀態可能又變了，但反正是「狀態不對」那句。
 */
async function failUnchanged(orderNo: string, rule: FailRule): Promise<never> {
  const row = await prisma.order.findUnique({ where: { orderNo }, select: { fulfillmentMethod: true } });
  if (!row) throw new BizError(404, M.orderNotFound);
  if (row.fulfillmentMethod !== rule.method) throw new BizError(409, rule.wrongMethod);
  throw new BizError(409, rule.wrongStatus);
}

/** 出貨（R4、AC-03、AC-04、AC-20；R4a AC-43）：宅配 PAID → SHIPPED，記物流單號與出貨時間 */
export async function shipOrder(input: ShipOrderInput): Promise<AdminOrderDetail> {
  if (!canChangeTo('PAID', 'SHIPPED', 'DELIVERY')) throw new Error('狀態圖不允許 PAID → SHIPPED');
  const { count } = await prisma.order.updateMany({
    where: { orderNo: input.orderNo, status: 'PAID', fulfillmentMethod: 'DELIVERY' },
    data: { status: 'SHIPPED', trackingNo: input.trackingNo, shippedAt: new Date() },
  });
  if (count === 0) {
    await failUnchanged(input.orderNo, { method: 'DELIVERY', wrongMethod: M.shipIsPickup, wrongStatus: M.shipNotPaid });
  }
  return readAdminOrder(prisma, input.orderNo);
}

/** 修改物流單號（R4 v2.0、AC-31；R4a AC-43）：只有宅配 SHIPPED（還沒完成）；記最後修改時間，出貨時間不變 */
export async function updateTrackingNo(input: UpdateTrackingNoInput): Promise<AdminOrderDetail> {
  const { count } = await prisma.order.updateMany({
    where: { orderNo: input.orderNo, status: 'SHIPPED', fulfillmentMethod: 'DELIVERY' },
    data: { trackingNo: input.trackingNo, trackingNoUpdatedAt: new Date() },
  });
  if (count === 0) {
    await failUnchanged(input.orderNo, { method: 'DELIVERY', wrongMethod: M.trackingIsPickup, wrongStatus: M.trackingNotShipped });
  }
  return readAdminOrder(prisma, input.orderNo);
}

/** 完成（R4、AC-16；R4a v3.1 AC-50）：宅配 SHIPPED → COMPLETED，記完成時間 */
export async function completeOrder(input: CompleteOrderInput): Promise<AdminOrderDetail> {
  if (!canChangeTo('SHIPPED', 'COMPLETED', 'DELIVERY')) throw new Error('狀態圖不允許 SHIPPED → COMPLETED');
  const { count } = await prisma.order.updateMany({
    where: { orderNo: input.orderNo, status: 'SHIPPED', fulfillmentMethod: 'DELIVERY' },
    data: { status: 'COMPLETED', completedAt: new Date() },
  });
  if (count === 0) {
    await failUnchanged(input.orderNo, { method: 'DELIVERY', wrongMethod: M.completeIsPickup, wrongStatus: M.completeNotShipped });
  }
  return readAdminOrder(prisma, input.orderNo);
}

/** 可以取貨了（R4a、AC-39、AC-40）：自取 PAID → SHIPPED，記可取貨時間（shippedAt）；不寫物流單號 */
export async function markReadyForPickup(input: MarkReadyForPickupInput): Promise<AdminOrderDetail> {
  if (!canChangeTo('PAID', 'SHIPPED', 'PICKUP')) throw new Error('狀態圖不允許 PAID → SHIPPED');
  const { count } = await prisma.order.updateMany({
    where: { orderNo: input.orderNo, status: 'PAID', fulfillmentMethod: 'PICKUP' },
    data: { status: 'SHIPPED', shippedAt: new Date() },
  });
  if (count === 0) {
    await failUnchanged(input.orderNo, { method: 'PICKUP', wrongMethod: M.readyNotPickup, wrongStatus: M.readyNotPaid });
  }
  return readAdminOrder(prisma, input.orderNo);
}

/** 已取貨（R4a、AC-42、AC-50）：自取 SHIPPED → COMPLETED，記取貨時間（completedAt） */
export async function markPickedUp(input: MarkPickedUpInput): Promise<AdminOrderDetail> {
  if (!canChangeTo('SHIPPED', 'COMPLETED', 'PICKUP')) throw new Error('狀態圖不允許 SHIPPED → COMPLETED');
  const { count } = await prisma.order.updateMany({
    where: { orderNo: input.orderNo, status: 'SHIPPED', fulfillmentMethod: 'PICKUP' },
    data: { status: 'COMPLETED', completedAt: new Date() },
  });
  if (count === 0) {
    await failUnchanged(input.orderNo, { method: 'PICKUP', wrongMethod: M.pickedUpNotPickup, wrongStatus: M.pickedUpNotReady });
  }
  return readAdminOrder(prisma, input.orderNo);
}

/**
 * 管理員取消（R5、AC-05、AC-18、AC-19、AC-44、AC-45；plan §3.4.3、§12.2）。
 * 先鎖訂單列：付款通知、逾時排程、另一個管理員同時改的話在這裡排隊，鎖到之後看到的狀態就是取消那一刻的狀態。
 * 可以取消的狀態、不能取消時的訊息依取貨方式（取貨方式下單後不會變，004 R15）。
 * 已付款的（PAID，或可取貨的自取訂單）原因加「（已付款，我們會盡快退款給您）」（客人看得到）。
 */
export async function cancelByAdmin(input: CancelOrderInput): Promise<AdminOrderDetail> {
  return prisma.$transaction(async (tx) => {
    const [locked] = await tx.$queryRaw<{ id: number; status: OrderStatus; fulfillment_method: FulfillmentMethod }[]>`
      SELECT id, status, fulfillment_method FROM orders WHERE order_no = ${input.orderNo} FOR UPDATE`;
    if (!locked) throw new BizError(404, M.orderNotFound);
    const method = locked.fulfillment_method;
    if (!ADMIN_CANCELLABLE[method].includes(locked.status)) throw new BizError(409, CANCEL_NOT_ALLOWED[method]);

    const paid = locked.status === 'PAID' || (method === 'PICKUP' && locked.status === 'SHIPPED');
    const reason = paid ? `${input.reason}${M.paidCancelSuffix}` : input.reason;
    // 訂單列已經鎖住，狀態不會再變；count = 0 只會是程式寫錯，照樣回 409，不會改到資料
    const cancelled = await cancelOrderTx(tx, locked.id, [locked.status], reason, new Date(), method);
    if (!cancelled) throw new BizError(409, CANCEL_NOT_ALLOWED[method]);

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
  const { page, status, method, q } = query;
  const where: Prisma.OrderWhereInput = {
    ...(status !== undefined && { status }),
    ...(method !== undefined && { fulfillmentMethod: method }),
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
      select: { id: true, orderNo: true, createdAt: true, receiverName: true, totalAmount: true, status: true, fulfillmentMethod: true },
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
      // 自取的 SHIPPED／COMPLETED 是「可取貨」「已取貨」（規格 v3.0 R10、AC-46）
      statusLabel: statusLabel(r.status, r.fulfillmentMethod),
      needsManualHandling: flagged.has(r.id),
      fulfillmentMethod: r.fulfillmentMethod,
    })),
    page,
    size: ADMIN_PAGE_SIZE,
    totalElements,
    totalPages: Math.ceil(totalElements / ADMIN_PAGE_SIZE),
  };
}

// ───────────── 向綠界查詢、照查詢結果更新（R9；006 T11；plan §3.4.5） ─────────────
// 呼叫綠界、驗檢查碼、核對金額、只處理一次（條件式更新）都在 005 的 queryTrade／applyQueryResult（lib/services/payment.ts），
// 這裡只負責：找付款（找不到 → 404）、把 005 回傳的結果種類換成畫面要的資料與 R9 的訊息。
// queryTrade、applyQueryResult 本身不檢查權限：呼叫這兩個函式的 action 第一行是 runAdminAction（005 tasks T15-Q1）。
// 查詢失敗（驗證失敗、綠界拒絕、網路錯誤、看不懂）是綠界那邊的問題：丟 BizError(502, R9 的訊息)，
// 不帶狀態和金額（規格 v2.1 錯誤訊息表、AC-26、AC-29）。

/** 綠界的付款狀態 → 畫面上的中文（R9） */
const QUERY_STATUS_LABELS = { UNPAID: '未付款', PAID: '已付款', NOT_ESTABLISHED: '交易未成立' } as const;

/** 我們這裡可以「照查詢結果更新」的付款狀態（R9：PENDING 或 FAILED，例如漏接通知） */
const APPLICABLE: readonly PaymentStatus[] = ['PENDING', 'FAILED'];

async function findPaymentForQuery(paymentId: number) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { id: true, merchantTradeNo: true, status: true },
  });
  if (!payment) throw new BizError(404, M.paymentNotFound);
  return payment;
}

/** 005 queryTrade 的結果 + 這筆付款在我們這裡的狀態 → 畫面要的資料（R9） */
function toPaymentQuery(paymentId: number, ours: PaymentStatus, result: QueryTradeResult): AdminPaymentQuery {
  // 規格 v2.1：綠界那邊失敗（檢查碼不對、拒絕、網路錯誤、看不懂）是上游錯誤 → 502 加 R9 的訊息，不回任何查詢內容
  if (result.kind !== 'ok') throw new BizError(502, QUERY_MESSAGES[result.kind]);
  return {
    kind: 'result',
    paymentId,
    tradeStatus: result.tradeStatus,
    tradeStatusLabel: QUERY_STATUS_LABELS[result.tradeStatus],
    amount: result.amount,
    tradeNo: result.tradeNo,
    paymentDate: toTaipeiLocalIsoOrNull(result.paymentDate),
    // 綠界說已付款、我們是 PENDING／FAILED → 顯示「照查詢結果更新」（金額在按下時才核對，AC-10）
    canApply: result.tradeStatus === 'PAID' && APPLICABLE.includes(ours),
    // AC-30：我們是 PAID、綠界說未付款或交易未成立 → 紅字，不改任何資料
    mismatch: ours === 'PAID' && result.tradeStatus !== 'PAID' ? M.queryNotFoundAtEcpay : null,
  };
}

/**
 * 向綠界查詢一筆付款（R9、AC-26、AC-27、AC-29、AC-30）：**只讀，不改任何資料**。
 * 找不到 → 404 找不到這筆付款（不呼叫綠界）。deps 只給測試注入 fetch；action 不傳，用全域的 fetch。
 */
export async function queryPayment(input: PaymentQueryInput, now: Date = new Date(), deps: QueryDeps = {}): Promise<AdminPaymentQuery> {
  const payment = await findPaymentForQuery(input.paymentId);
  const result = await queryTrade(payment.merchantTradeNo, now, deps);
  return toPaymentQuery(payment.id, payment.status, result);
}

/**
 * 照查詢結果更新（R9、AC-09、AC-10、AC-28、AC-30）：效果跟付款通知晚到一樣。
 * - 找不到 → 404；已經是 PAID → 409 這筆付款已經是已付款，不用更新（**不呼叫綠界**）。
 * - 否則 005 applyQueryResult：重新查一次 → 驗檢查碼 → 已付款 → 核對金額 → applyPaymentResult（條件式更新，只處理一次；訂單照 005 R4、R5）。
 *   applied → 成功；already（同時有另一個請求或付款通知先改了）→ 同一句 409；amount_mismatch → 409；
 *   not_paid → 不改，回這次重新查詢的付款狀態；查詢失敗 → 不改，502 加 R9 的訊息（跟「向綠界查詢」同一句，規格 v2.1）。
 */
export async function applyPaymentQuery(input: PaymentQueryInput, now: Date = new Date(), deps: QueryDeps = {}): Promise<AdminPaymentApply> {
  const payment = await findPaymentForQuery(input.paymentId);
  if (payment.status === 'PAID') throw new BizError(409, M.queryAlreadyPaid);

  const outcome = await applyQueryResult(payment.id, now, deps);
  switch (outcome.kind) {
    case 'applied':
      return { kind: 'applied', paymentId: payment.id };
    case 'already':
      throw new BizError(409, M.queryAlreadyPaid);
    case 'amount_mismatch':
      throw new BizError(409, M.queryAmountMismatch);
    case 'not_paid':
      // 重新查詢的結果不是「已付款」：不改，回這次的付款狀態（我們這裡不是 PAID，所以沒有按鈕、沒有紅字）
      return {
        kind: 'not_paid',
        paymentId: payment.id,
        tradeStatus: outcome.tradeStatus,
        tradeStatusLabel: QUERY_STATUS_LABELS[outcome.tradeStatus],
      };
    default:
      throw new BizError(502, QUERY_MESSAGES[outcome.kind]);
  }
}

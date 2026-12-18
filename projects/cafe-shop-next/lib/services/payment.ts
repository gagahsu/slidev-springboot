// 005 付款（綠界）的商業規則（plan §2、§3.3）。route.ts 只呼叫這裡，不直接用 Prisma（constitution §2）。
// 金額一律用資料庫的訂單總額（constitution §3）；會改兩張以上的表的動作包在一個交易裡。
import { prisma } from '@/lib/db';
import { computeCheckMacValue, type EcpayParams, verifyCheckMacValue } from '@/lib/ecpay/checkmac';
import { getEcpayConfig } from '@/lib/ecpay/config';
import { buildCheckoutFields } from '@/lib/ecpay/form';
import { PAYMENT_MESSAGES, QUERY_MESSAGES } from '@/lib/ecpay/messages';
import {
  NOTIFY_AMOUNT_ERROR,
  NOTIFY_FORMAT_ERROR,
  NOTIFY_MAC_ERROR,
  NOTIFY_NOT_FOUND,
  NOTIFY_OK,
  type NotifyFields,
  notifyFields,
  parseFormBody,
  parsePaymentDate,
} from '@/lib/ecpay/notify';
import { newMerchantTradeNo } from '@/lib/ecpay/trade-no';
import { type Payment, Prisma } from '@/lib/generated/prisma/client';
import type { OrderStatus } from '@/lib/generated/prisma/enums';
import { BizError } from '@/lib/http';
import { CANCEL_REASONS, canChangeTo, isOverdue } from '@/lib/orders/status';
import { cancelOrderTx } from '@/lib/services/orders';
import type { CreatePaymentResult } from '@/lib/types';

/** 撞號時整個 createPayment 最多跑幾次（plan §3.3，跟 004 createOrder 一樣） */
const TRADE_NO_ATTEMPTS = 3;

export type CreatePaymentDeps = {
  /** 付款編號產生器；測試用來重現撞號 */
  newMerchantTradeNo?: (now: Date) => string;
};

/** 撞到 payments.merchant_trade_no 的 unique（R1）。driver adapter 的 meta 格式不固定，整個找一遍。 */
function isTradeNoConflict(e: unknown): boolean {
  if (!(e instanceof Prisma.PrismaClientKnownRequestError) || e.code !== 'P2002') return false;
  const meta = JSON.stringify(e.meta ?? {});
  return meta.includes('merchant_trade_no') || meta.includes('merchantTradeNo');
}

/** 不是待付款的訂單 → 409 的訊息（規格「錯誤訊息」表、AC-10） */
function notPayableMessage(status: OrderStatus): string {
  return status === 'CANCELLED' ? PAYMENT_MESSAGES.orderCancelled : PAYMENT_MESSAGES.alreadyPaid;
}

type TxOutcome =
  | { kind: 'notPayable'; status: OrderStatus }
  | { kind: 'expired' }
  | {
      kind: 'ok';
      merchantTradeNo: string;
      amount: number;
      createdAt: Date;
      items: { productName: string; variantName: string; quantity: number }[];
    };

/**
 * 產生付款表單（R1、R6、R7、R10；AC-09～AC-11、AC-16；plan §3.3）。
 * 交易裡：找自己的訂單（沒有 → 404）→ FOR UPDATE 鎖住（跟逾時取消、付款通知排隊，T-Q14）→ 重新讀狀態
 * → 不是待付款 / 超過 30 分鐘（當場取消、加回庫存）只回傳結果 → 新增一筆 PENDING 的付款。
 * 409 一律在交易外丟：在交易裡丟會 rollback，當場取消和加回庫存也會一起消失（AC-11）。
 * 撞號時整個交易已經 rollback，在交易外重跑，最多 3 次；第三次還撞就丟出去（500）。
 */
export async function createPayment(
  userId: number,
  orderNo: string,
  now: Date,
  deps: CreatePaymentDeps = {},
): Promise<CreatePaymentResult> {
  // 缺設定 → 一般 Error（500），在碰資料庫之前就停（R8）
  const config = getEcpayConfig();
  const makeTradeNo = deps.newMerchantTradeNo ?? newMerchantTradeNo;

  let outcome: TxOutcome;
  for (let attempt = 1; ; attempt++) {
    try {
      outcome = await createPaymentTx(userId, orderNo, now, makeTradeNo);
      break;
    } catch (e) {
      if (attempt >= TRADE_NO_ATTEMPTS || !isTradeNoConflict(e)) throw e;
    }
  }

  if (outcome.kind === 'notPayable') throw new BizError(409, notPayableMessage(outcome.status));
  if (outcome.kind === 'expired') throw new BizError(409, PAYMENT_MESSAGES.expired);

  return {
    action: config.cashierUrl,
    fields: buildCheckoutFields(config, {
      merchantTradeNo: outcome.merchantTradeNo,
      totalAmount: outcome.amount,
      tradeDate: outcome.createdAt,
      items: outcome.items,
    }),
  };
}

/** 一次付款結果（notify 收到的、或 006 照查詢結果組出來的）：檢查過的欄位 + 整包原文（存 raw_notify） */
export type PaymentResultInput = { fields: NotifyFields; raw: EcpayParams };

/** 第 ⑧ 步要用到的付款紀錄欄位 */
export type NotifyPayment = Pick<Payment, 'id' | 'orderId' | 'merchantTradeNo' | 'amount' | 'status'>;

/** RtnCode = 1 才是成功（R3）；模擬通知的 RtnCode 也是 1，所以先看 SimulatePaid */
const RTN_SUCCESS = 1;
/** 付款結果待確認（R3a）：不算失敗，維持 PENDING */
const RTN_PENDING_CONFIRM = 10300066;

/** applyPaymentResult 的結果：applied = 這次有改到付款紀錄；already = 別人先處理了（條件式更新 count = 0） */
export type ApplyPaymentOutcome = 'applied' | 'already';

/**
 * 第 ⑧ 步：記錄結果（R3、R3a、R4、R5、R9；plan §4.2、§4.3；notify 和 006 的「照查詢結果更新」共用）。
 * 必須在呼叫端的交易裡執行：付款和訂單在同一個交易裡改（R4、constitution §3）。
 * 每一種都是條件式更新：「狀態還能被改才改」，同一筆通知送幾次、同時到都只處理一次（AC-04）。
 *   模擬（SimulatePaid=1）：PENDING → 記 simulatePaid = true，維持 PENDING（R9、AC-06）
 *   成功（RtnCode=1）：PENDING／FAILED → PAID（AC-02、AC-12）；訂單 PENDING_PAYMENT 才改 PAID，否則 console.warn（R5、AC-08）
 *   待確認（10300066）：PENDING → 記代碼，維持 PENDING（R3a、AC-13）
 *   其他：PENDING → FAILED（AC-07）
 */
export async function applyPaymentResult(
  tx: Prisma.TransactionClient,
  payment: NotifyPayment,
  result: PaymentResultInput,
  now: Date,
): Promise<ApplyPaymentOutcome> {
  const { fields, raw } = result;
  const paymentDate = parsePaymentDate(fields.PaymentDate);
  // 每一種都記下這次通知的內容；raw_notify 只在通過檢查之後才寫（plan §4.3）
  const record = {
    ecpayTradeNo: fields.TradeNo || null,
    rtnCode: fields.RtnCode,
    rtnMsg: fields.RtnMsg,
    paymentType: fields.PaymentType || null,
    paymentDate,
    rawNotify: raw,
    notifiedAt: now,
  };

  if (fields.SimulatePaid === 1) {
    const { count } = await tx.payment.updateMany({
      where: { id: payment.id, status: 'PENDING' },
      data: { ...record, simulatePaid: true },
    });
    return count === 0 ? 'already' : 'applied';
  }

  if (fields.RtnCode === RTN_SUCCESS) {
    // R4：付款時間用 PaymentDate（台灣時間），解析失敗才用收到通知的時間
    const paidAt = paymentDate ?? now;
    const { count } = await tx.payment.updateMany({
      where: { id: payment.id, status: { in: ['PENDING', 'FAILED'] } },
      data: { ...record, paymentDate: paidAt, status: 'PAID' },
    });
    if (count === 0) return 'already';

    // 訂單照狀態圖走（constitution §3）：只有待付款 → 已付款；已出貨、已完成不會被改回 PAID（AC-04）
    if (!canChangeTo('PENDING_PAYMENT', 'PAID')) throw new Error('狀態圖不允許 PENDING_PAYMENT → PAID');
    const order = await tx.order.updateMany({
      where: { id: payment.orderId, status: 'PENDING_PAYMENT' },
      data: { status: 'PAID', paidAt },
    });
    if (order.count === 0) {
      // R5、AC-08：訂單已經不是待付款（逾時取消、客人取消、另一筆已付）卻收到付款 → 不自動復原，人工處理（006 R6）
      console.warn(`[ecpay notify] 訂單不是待付款卻收到付款，請人工處理：MerchantTradeNo=${payment.merchantTradeNo}`);
    }
    return 'applied';
  }

  // R3a：待確認維持 PENDING；其他代碼是失敗
  const { count } = await tx.payment.updateMany({
    where: { id: payment.id, status: 'PENDING' },
    data: fields.RtnCode === RTN_PENDING_CONFIRM ? record : { ...record, status: 'FAILED' },
  });
  return count === 0 ? 'already' : 'applied';
}

/** 「已處理過」（R3、T-Q1）：PAID；或 FAILED 而這次不是真實的成功通知（FAILED 收到真實成功要改 PAID，AC-12） */
function isAlreadyProcessed(status: Payment['status'], fields: NotifyFields): boolean {
  if (status === 'PAID') return true;
  if (status === 'FAILED') return !(fields.RtnCode === 1 && fields.SimulatePaid === 0);
  return false;
}

/** 拒絕時 log 一行（plan §4.1）：只寫步驟、驗證過的付款編號；不印 body、HashKey、CheckMacValue（S5、S12） */
function reject(reply: string, step: string, merchantTradeNo?: string): string {
  console.warn(`[ecpay notify] 拒絕：${step}${merchantTradeNo ? ` MerchantTradeNo=${merchantTradeNo}` : ''}`);
  return reply;
}

/**
 * 綠界的付款結果通知（R3；plan §4.1）。回傳要回給綠界的純文字（規格「通知的回應」表）。
 * 每一步失敗就停；第 ① ～ ④ 步不碰資料庫（constitution §4：先驗檢查碼，再做任何事）。
 * 未預期的錯誤（缺設定、資料庫斷線）直接丟出去，由 route 回 500 `0|Error`，綠界會重送。
 */
export async function handleNotify(bodyText: string, now: Date): Promise<string> {
  const config = getEcpayConfig();

  // ① body 是表單、同一個欄位名稱沒有出現兩次
  const params = parseFormBody(bodyText);
  if (!params) return reject(NOTIFY_MAC_ERROR, '重複的欄位名稱');

  // ② 檢查碼（timing-safe）；沒有 CheckMacValue、不是表單的 body 也在這裡擋下
  if (!verifyCheckMacValue(params, config.hashKey, config.hashIV)) return reject(NOTIFY_MAC_ERROR, '檢查碼不符');

  // ③ 本店的通知（不透露原因，回同一句）
  if (params.MerchantID !== config.merchantId) return reject(NOTIFY_MAC_ERROR, 'MerchantID 不是本店');

  // ④ 欄位格式
  const parsed = notifyFields.safeParse(params);
  if (!parsed.success) return reject(NOTIFY_FORMAT_ERROR, '欄位格式不對');
  const fields = parsed.data;

  // ⑤ 找付款紀錄
  const payment = await prisma.payment.findUnique({
    where: { merchantTradeNo: fields.MerchantTradeNo },
    select: { id: true, orderId: true, merchantTradeNo: true, amount: true, status: true },
  });
  if (!payment) return reject(NOTIFY_NOT_FOUND, '找不到付款紀錄', fields.MerchantTradeNo);

  // ⑥ 已處理過 → 1|OK（重送不會因為任何原因回 0|…；真正保證只處理一次的是 ⑧ 的條件式更新）
  if (isAlreadyProcessed(payment.status, fields)) return NOTIFY_OK;

  // ⑦ 金額
  if (fields.TradeAmt !== payment.amount) {
    console.error(
      `[ecpay notify] 金額不符：MerchantTradeNo=${payment.merchantTradeNo} 付款紀錄=${payment.amount} 通知=${fields.TradeAmt}`,
    );
    return NOTIFY_AMOUNT_ERROR;
  }

  // ⑧ 記錄結果；commit 之後才回 1|OK
  await prisma.$transaction((tx) => applyPaymentResult(tx, payment, { fields, raw: params }, now));
  return NOTIFY_OK;
}

/** 瀏覽器回來時，任何一步不符都轉到這裡（T-Q5） */
const RESULT_FALLBACK = '/orders';

/**
 * 付款後客人的瀏覽器回來（OrderResultURL；規格 §3 第 4 步、AC-17；plan §3.4）。回傳要 302 轉去的站內路徑。
 * 只讀不寫：付款結果只認 notify。表單（重複欄位當不符）→ 檢查碼 → MerchantID 是本店 → 用 MerchantTradeNo 找付款紀錄 → 它的訂單編號。
 * 目的地只用資料庫查出來的 orderNo 組，body 裡的任何值都不會進到網址（不會變成任意轉址）。
 * 缺設定 → 轉 /orders、log 一行；資料庫錯誤丟出去，由 route 轉 /orders。
 */
export async function resolveResultRedirect(bodyText: string): Promise<string> {
  let config: ReturnType<typeof getEcpayConfig>;
  try {
    config = getEcpayConfig();
  } catch (e) {
    console.error('[ecpay result] 綠界設定不完整', e instanceof Error ? e.message : '');
    return RESULT_FALLBACK;
  }

  const params = parseFormBody(bodyText);
  if (!params) return RESULT_FALLBACK;
  // 先驗檢查碼，再碰資料庫（constitution §4）；沒有 CheckMacValue、不是表單的 body 也在這裡擋下
  if (!verifyCheckMacValue(params, config.hashKey, config.hashIV)) return RESULT_FALLBACK;
  // MerchantID 也要是本店（規格 v1.4 §3 第 4 步、T21）：共用公開測試金鑰的別家商店也簽得出正確的檢查碼
  if (params.MerchantID !== config.merchantId) return RESULT_FALLBACK;

  const merchantTradeNo = params.MerchantTradeNo;
  if (!merchantTradeNo) return RESULT_FALLBACK;
  const payment = await prisma.payment.findUnique({
    where: { merchantTradeNo },
    select: { order: { select: { orderNo: true } } },
  });
  if (!payment) return RESULT_FALLBACK;
  return `/orders/${encodeURIComponent(payment.order.orderNo)}/result`;
}

function createPaymentTx(userId: number, orderNo: string, now: Date, makeTradeNo: (now: Date) => string): Promise<TxOutcome> {
  return prisma.$transaction(async (tx): Promise<TxOutcome> => {
    // 只找自己的：不是自己的、不存在都是 404（R10、constitution §4）
    const found = await tx.order.findFirst({ where: { orderNo, userId }, select: { id: true } });
    if (!found) throw new BizError(404, PAYMENT_MESSAGES.notFound);

    // 鎖住這張訂單（標籤樣板，參數化；security-checklist S8），鎖到交易結束
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${found.id} FOR UPDATE`;

    // 拿到鎖之後重新讀：等鎖的期間可能被排程取消、被付款通知改成已付款
    const order = await tx.order.findUniqueOrThrow({
      where: { id: found.id },
      select: {
        id: true,
        status: true,
        totalAmount: true,
        createdAt: true,
        items: { orderBy: { id: 'asc' }, select: { productName: true, variantName: true, quantity: true } },
      },
    });
    if (order.status !== 'PENDING_PAYMENT') return { kind: 'notPayable', status: order.status };

    // R7：超過 30 分鐘、排程還沒取消 → 當場取消（原因、加回庫存跟排程一樣），交易照常 commit
    if (isOverdue(order.createdAt, now)) {
      await cancelOrderTx(tx, order.id, ['PENDING_PAYMENT'], CANCEL_REASONS.timeout, now);
      return { kind: 'expired' };
    }

    // AC-09：每次都新增一筆、新的編號；金額 = 訂單總額（constitution §3）
    const payment = await tx.payment.create({
      data: { orderId: order.id, merchantTradeNo: makeTradeNo(now), amount: order.totalAmount, status: 'PENDING' },
      select: { merchantTradeNo: true, amount: true, createdAt: true },
    });
    return { kind: 'ok', ...payment, items: order.items };
  });
}

// ── 向綠界查詢、照查詢結果更新（006 R9；plan §3.5；結果種類照 006 plan §3.4.5） ──

export type QueryDeps = {
  /** 呼叫綠界用的 fetch；測試注入假的，不連綠界（plan §3.5） */
  fetch?: typeof fetch;
};

/** 綠界查詢的付款狀態：TradeStatus 0 / 1 / 10200095 */
export type QueryTradeStatus = 'UNPAID' | 'PAID' | 'NOT_ESTABLISHED';

/** 查詢失敗的種類；message 是 006 R9 的訊息 */
export type QueryFailure =
  | { kind: 'mac_error'; message: string }
  | { kind: 'rejected'; message: string }
  | { kind: 'network_error'; message: string }
  | { kind: 'unrecognized'; message: string };

export type QueryTradeResult =
  | {
      kind: 'ok';
      tradeStatus: QueryTradeStatus;
      /** TradeAmt；沒有或不是整數 → null */
      amount: number | null;
      tradeNo: string;
      /** PaymentDate 換成 UTC（台灣時間，R4）；沒有或格式不對 → null */
      paymentDate: Date | null;
      /** 驗過檢查碼的整包回應 */
      raw: EcpayParams;
    }
  | QueryFailure;

export type ApplyQueryResult =
  | { kind: 'applied' }
  | { kind: 'already' }
  | { kind: 'amount_mismatch'; message: string }
  | { kind: 'not_paid'; tradeStatus: Exclude<QueryTradeStatus, 'PAID'> }
  | QueryFailure;

/** 呼叫綠界的逾時（006 plan §3.4.5） */
const QUERY_TIMEOUT_MS = 10_000;

/** TradeStatus（/2890/）→ 付款狀態；不是這三種 → 看不懂 */
const TRADE_STATUS: Record<string, QueryTradeStatus> = { '0': 'UNPAID', '1': 'PAID', '10200095': 'NOT_ESTABLISHED' };

function queryFailure(kind: QueryFailure['kind']): QueryFailure {
  return { kind, message: QUERY_MESSAGES[kind] };
}

/**
 * 回應格式還沒確認（plan §3.5，T17 依 T16 的原文只留一種）：先試表單，有 TradeStatus 就用；否則試 JSON。
 * 表單裡同一個欄位出現兩次 → 'duplicate'（跟通知一樣不收，plan §4.1）；兩種都不是 → null。
 */
function parseQueryBody(text: string): EcpayParams | 'duplicate' | null {
  const form = parseFormBody(text);
  if (form === null) return 'duplicate';
  if (Object.hasOwn(form, 'TradeStatus')) return form;
  try {
    const json: unknown = JSON.parse(text);
    if (typeof json !== 'object' || json === null || Array.isArray(json) || !Object.hasOwn(json, 'TradeStatus')) {
      return null;
    }
    const params: EcpayParams = {};
    for (const [k, v] of Object.entries(json)) params[k] = v === null || v === undefined ? '' : String(v);
    return params;
  } catch {
    return null;
  }
}

/**
 * 向綠界查詢一筆付款（/2890/；006 R9；plan §3.5）。**只讀，不改資料**。
 * 送 MerchantID、MerchantTradeNo、TimeStamp（Unix 秒，3 分鐘內有效）、CheckMacValue；
 * 回應先驗檢查碼（constitution §4），再看 MerchantTradeNo 是不是這筆、TradeStatus 是不是三種之一。
 * log 只寫付款編號和結果種類，不印回應內容、HashKey、CheckMacValue（S5、S12）。
 */
export async function queryTrade(merchantTradeNo: string, now: Date, deps: QueryDeps = {}): Promise<QueryTradeResult> {
  const config = getEcpayConfig();
  const doFetch = deps.fetch ?? fetch;

  const request: EcpayParams = {
    MerchantID: config.merchantId,
    MerchantTradeNo: merchantTradeNo,
    TimeStamp: String(Math.floor(now.getTime() / 1000)),
  };
  request.CheckMacValue = computeCheckMacValue(request, config.hashKey, config.hashIV);

  let text: string;
  try {
    const res = await doFetch(config.queryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(request).toString(),
      signal: AbortSignal.timeout(QUERY_TIMEOUT_MS),
      cache: 'no-store',
    });
    // 付款後太早查會回 403（plan §3.5）
    if (res.status === 403) return logQuery(merchantTradeNo, queryFailure('rejected'));
    if (!res.ok) return logQuery(merchantTradeNo, queryFailure('network_error'));
    text = await res.text();
  } catch {
    return logQuery(merchantTradeNo, queryFailure('network_error'));
  }

  const params = parseQueryBody(text);
  if (params === 'duplicate') return logQuery(merchantTradeNo, queryFailure('mac_error'));
  if (params === null) return logQuery(merchantTradeNo, queryFailure('unrecognized'));
  if (!verifyCheckMacValue(params, config.hashKey, config.hashIV)) {
    return logQuery(merchantTradeNo, queryFailure('mac_error'));
  }

  const tradeStatus = TRADE_STATUS[params.TradeStatus];
  // 檢查碼對、但不是本店或不是這一筆 → 不能拿來用
  if (!tradeStatus || params.MerchantID !== config.merchantId || params.MerchantTradeNo !== merchantTradeNo) {
    return logQuery(merchantTradeNo, queryFailure('unrecognized'));
  }
  const amount = /^\d+$/.test(params.TradeAmt ?? '') ? Number(params.TradeAmt) : null;
  if (tradeStatus === 'PAID' && (amount === null || !Number.isSafeInteger(amount))) {
    return logQuery(merchantTradeNo, queryFailure('unrecognized'));
  }

  return {
    kind: 'ok',
    tradeStatus,
    amount,
    tradeNo: params.TradeNo ?? '',
    paymentDate: parsePaymentDate(params.PaymentDate ?? ''),
    raw: params,
  };
}

function logQuery<T extends QueryFailure>(merchantTradeNo: string, failure: T): T {
  console.warn(`[ecpay query] ${failure.kind}：MerchantTradeNo=${merchantTradeNo}`);
  return failure;
}

/**
 * 照查詢結果更新（006 R9、AC-09、AC-10；plan §3.5）：效果跟付款通知晚到一樣。
 * 不相信畫面送來的結果，**重新查一次** → 驗檢查碼（queryTrade）→ TradeStatus 是已付款 → 核對金額
 * → 組成跟通知一樣的「真實成功」結果 → applyPaymentResult（同一套條件式更新，只處理一次；訂單照 R4、R5）。
 * 找不到付款 → 404；其他結果用 kind 回傳，由 006 決定怎麼顯示。
 */
export async function applyQueryResult(paymentId: number, now: Date, deps: QueryDeps = {}): Promise<ApplyQueryResult> {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { id: true, orderId: true, merchantTradeNo: true, amount: true, status: true },
  });
  if (!payment) throw new BizError(404, PAYMENT_MESSAGES.paymentNotFound);

  const result = await queryTrade(payment.merchantTradeNo, now, deps);
  if (result.kind !== 'ok') return result;
  if (result.tradeStatus !== 'PAID') return { kind: 'not_paid', tradeStatus: result.tradeStatus };

  if (result.amount !== payment.amount) {
    console.error(
      `[ecpay query] 金額不符：MerchantTradeNo=${payment.merchantTradeNo} 付款紀錄=${payment.amount} 查詢=${result.amount}`,
    );
    return { kind: 'amount_mismatch', message: QUERY_MESSAGES.amount_mismatch };
  }

  const { raw } = result;
  const fields: NotifyFields = {
    MerchantID: raw.MerchantID,
    MerchantTradeNo: payment.merchantTradeNo,
    RtnCode: RTN_SUCCESS,
    RtnMsg: raw.RtnMsg ?? '',
    TradeNo: result.tradeNo,
    TradeAmt: payment.amount,
    PaymentDate: raw.PaymentDate ?? '',
    PaymentType: raw.PaymentType ?? '',
    SimulatePaid: 0,
  };
  const outcome = await prisma.$transaction((tx) => applyPaymentResult(tx, payment, { fields, raw }, now));
  return { kind: outcome };
}

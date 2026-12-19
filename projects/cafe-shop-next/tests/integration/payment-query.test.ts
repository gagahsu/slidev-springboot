// 向綠界查詢、照查詢結果更新（006-admin R9、AC-09、AC-10；005 plan §3.5；結果種類照 006 plan §3.4.5）。
// 不連綠界：queryTrade 的 fetch 用注入的假函式，回應用 tests/helpers/ecpay.ts 的綠界公開測試金鑰簽（T-Q8）。
// 回應格式還沒確認（plan §3.5）：先表單、再 JSON 兩種都測；T17 依 T16 的原文改成 fixture。
// 預期的訊息、時間直接寫規格的值，不引用常數。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type EcpayParams, verifyCheckMacValue } from '@/lib/ecpay/checkmac';
import { applyQueryResult, queryTrade } from '@/lib/services/payment';
import { TEST_ECPAY, signedQueryResponse, toFormBody } from '../helpers/ecpay';
import { prisma, resetDb } from './helpers/db';
import { createCartProduct, createCartUser } from './helpers/cart-fixtures';
import { createTestOrder, findOrder } from './helpers/order-fixtures';

const TRADE_NO = 'CS2612151430001234';
/** 2026-12-15 14:40:00 台灣時間 */
const NOW = new Date('2026-12-15T06:40:00Z');

type FetchCall = { url: string; init: RequestInit };

/** 假的 fetch：記下每次呼叫，回傳 respond() 給的 Response */
function fakeFetch(respond: () => Response | Promise<Response>) {
  const calls: FetchCall[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    return respond();
  });
  return { fetch: fn as unknown as typeof fetch, calls };
}

/** 綠界用表單格式回應 */
function formReply(params: EcpayParams, status = 200) {
  return () => new Response(toFormBody(params), { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

let orderNo: string;
let amount: number;
let paymentId: number;

/** 付款和訂單的整筆資料：不該改的情況前後要一模一樣（含 updatedAt、raw_notify） */
async function snapshot() {
  return {
    payments: await prisma.payment.findMany({ orderBy: { id: 'asc' } }),
    order: await findOrder(orderNo),
  };
}

/** 這筆付款的查詢回應（金額對得上），已簽好 */
function paidReply(overrides: Partial<Record<string, string | undefined>> = {}) {
  return signedQueryResponse({ MerchantTradeNo: TRADE_NO, TradeAmt: String(amount), ...overrides });
}

beforeEach(async () => {
  await resetDb();
  const user = await createCartUser();
  const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 10 }] });
  const order = await createTestOrder({ userId: user.id, items: [{ variantId: variants[0].id, quantity: 1 }] });
  orderNo = order.orderNo;
  amount = order.totalAmount;
  const payment = await prisma.payment.create({
    data: { orderId: order.id, merchantTradeNo: TRADE_NO, amount, status: 'PENDING' },
  });
  paymentId = payment.id;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('queryTrade 向綠界查詢（只讀）', () => {
  it('006 R9 送出去的請求：POST 表單到 ECPAY_QUERY_URL，只有 MerchantID、MerchantTradeNo、TimeStamp（Unix 秒）、CheckMacValue，檢查碼驗得過', async () => {
    const fake = fakeFetch(formReply(paidReply()));

    await queryTrade(TRADE_NO, NOW, { fetch: fake.fetch });

    expect(fake.calls).toHaveLength(1);
    const { url, init } = fake.calls[0];
    expect(url).toBe(TEST_ECPAY.queryUrl);
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('content-type')).toMatch(/^application\/x-www-form-urlencoded/);
    const sent = Object.fromEntries(new URLSearchParams(String(init.body)));
    expect(Object.keys(sent).sort()).toEqual(['CheckMacValue', 'MerchantID', 'MerchantTradeNo', 'TimeStamp']);
    expect(sent.MerchantID).toBe('3002607');
    expect(sent.MerchantTradeNo).toBe(TRADE_NO);
    expect(sent.TimeStamp).toBe('1797316800');
    expect(verifyCheckMacValue(sent, TEST_ECPAY.hashKey, TEST_ECPAY.hashIV)).toBe(true);
  });

  it('006 R9 已付款（表單格式）→ 狀態、金額、綠界交易編號、付款時間（台灣時間換成 UTC）；資料不變', async () => {
    const before = await snapshot();
    const fake = fakeFetch(formReply(paidReply()));

    const r = await queryTrade(TRADE_NO, NOW, { fetch: fake.fetch });

    expect(r).toMatchObject({
      kind: 'ok',
      tradeStatus: 'PAID',
      amount,
      tradeNo: '2412151430123456',
      paymentDate: new Date('2026-12-15T06:31:05Z'),
    });
    expect(await snapshot()).toEqual(before);
  });

  it('006 R9 回應是 JSON 格式也看得懂（格式未確認，plan §3.5）', async () => {
    const fake = fakeFetch(() => new Response(JSON.stringify(paidReply()), { status: 200 }));

    const r = await queryTrade(TRADE_NO, NOW, { fetch: fake.fetch });

    expect(r).toMatchObject({ kind: 'ok', tradeStatus: 'PAID', amount });
  });

  it('006 R9 TradeStatus=0 → 未付款；10200095 → 交易未成立', async () => {
    const unpaid = await queryTrade(TRADE_NO, NOW, {
      fetch: fakeFetch(formReply(paidReply({ TradeStatus: '0', PaymentDate: '' }))).fetch,
    });
    expect(unpaid).toMatchObject({ kind: 'ok', tradeStatus: 'UNPAID' });

    const notEstablished = await queryTrade(TRADE_NO, NOW, {
      fetch: fakeFetch(formReply(paidReply({ TradeStatus: '10200095', PaymentDate: '' }))).fetch,
    });
    expect(notEstablished).toMatchObject({ kind: 'ok', tradeStatus: 'NOT_ESTABLISHED' });
  });

  it('006 AC-26 回應的檢查碼不對 → 查詢結果驗證失敗，不帶狀態和金額', async () => {
    const tampered = { ...paidReply(), TradeAmt: '1' };

    const r = await queryTrade(TRADE_NO, NOW, { fetch: fakeFetch(formReply(tampered)).fetch });

    expect(r).toEqual({ kind: 'mac_error', message: '查詢結果驗證失敗' });
  });

  it('006 AC-26 回應沒有 CheckMacValue、同一個欄位出現兩次 → 查詢結果驗證失敗', async () => {
    const { CheckMacValue: _drop, ...unsigned } = paidReply();
    const r1 = await queryTrade(TRADE_NO, NOW, { fetch: fakeFetch(formReply(unsigned)).fetch });
    expect(r1).toEqual({ kind: 'mac_error', message: '查詢結果驗證失敗' });

    const dup = () => new Response(toFormBody(paidReply(), { duplicate: { TradeAmt: '1' } }), { status: 200 });
    const r2 = await queryTrade(TRADE_NO, NOW, { fetch: fakeFetch(dup).fetch });
    expect(r2).toEqual({ kind: 'mac_error', message: '查詢結果驗證失敗' });
  });

  it('006 AC-29 綠界回 403 → 綠界目前不能查詢；連線失敗、500 → 查詢失敗；看不懂、狀態不是三種、編號不是這筆 → 查詢結果無法辨識', async () => {
    const rejected = await queryTrade(TRADE_NO, NOW, { fetch: fakeFetch(() => new Response('Forbidden', { status: 403 })).fetch });
    expect(rejected).toEqual({ kind: 'rejected', message: '綠界目前不能查詢，請 30 分鐘後再試' });

    const throwing = vi.fn(async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    expect(await queryTrade(TRADE_NO, NOW, { fetch: throwing })).toEqual({
      kind: 'network_error',
      message: '查詢失敗，請稍後再試',
    });
    const server = await queryTrade(TRADE_NO, NOW, { fetch: fakeFetch(() => new Response('', { status: 500 })).fetch });
    expect(server).toEqual({ kind: 'network_error', message: '查詢失敗，請稍後再試' });

    const unrecognized = { kind: 'unrecognized', message: '查詢結果無法辨識，請到綠界後台查看' };
    const html = await queryTrade(TRADE_NO, NOW, { fetch: fakeFetch(() => new Response('<html>error</html>')).fetch });
    expect(html).toEqual(unrecognized);
    const weird = await queryTrade(TRADE_NO, NOW, { fetch: fakeFetch(formReply(paidReply({ TradeStatus: '7' }))).fetch });
    expect(weird).toEqual(unrecognized);
    const other = await queryTrade(TRADE_NO, NOW, {
      fetch: fakeFetch(formReply(paidReply({ MerchantTradeNo: 'CS2612151430009999' }))).fetch,
    });
    expect(other).toEqual(unrecognized);
  });

  it('006 R9 fetch 帶逾時的 signal（plan 006 §3.4.5：10 秒）', async () => {
    const fake = fakeFetch(formReply(paidReply()));
    await queryTrade(TRADE_NO, NOW, { fetch: fake.fetch });
    expect(fake.calls[0].init.signal).toBeInstanceOf(AbortSignal);
  });
});

describe('applyQueryResult 照查詢結果更新', () => {
  it('006 AC-09 PENDING + 已付款、金額相同 → 付款 PAID、訂單 PAID（付款時間用查詢結果）；再呼叫一次 → already，不重複處理', async () => {
    const fake = fakeFetch(formReply(paidReply()));

    expect(await applyQueryResult(paymentId, NOW, { fetch: fake.fetch })).toEqual({ kind: 'applied' });

    const after = await snapshot();
    const p = after.payments[0];
    expect(p.status).toBe('PAID');
    expect(p.ecpayTradeNo).toBe('2412151430123456');
    expect(p.rtnCode).toBe(1);
    expect(p.simulatePaid).toBe(false);
    expect(p.paymentDate).toEqual(new Date('2026-12-15T06:31:05Z'));
    expect(after.order!.status).toBe('PAID');
    expect(after.order!.paidAt).toEqual(new Date('2026-12-15T06:31:05Z'));

    // 重新查詢一次（不用上一次的結果），條件式更新 count = 0 → already，資料不變
    expect(await applyQueryResult(paymentId, NOW, { fetch: fake.fetch })).toEqual({ kind: 'already' });
    expect(fake.calls).toHaveLength(2);
    expect(await snapshot()).toEqual(after);
  });

  it('006 AC-09 FAILED + 已付款、金額相同 → 付款 PAID、訂單 PAID', async () => {
    await prisma.payment.update({ where: { id: paymentId }, data: { status: 'FAILED', rtnCode: 10100248 } });

    const r = await applyQueryResult(paymentId, NOW, { fetch: fakeFetch(formReply(paidReply())).fetch });

    expect(r).toEqual({ kind: 'applied' });
    const after = await snapshot();
    expect(after.payments[0].status).toBe('PAID');
    expect(after.payments[0].rtnCode).toBe(1);
    expect(after.order!.status).toBe('PAID');
  });

  it('006 AC-10 已付款但金額跟付款紀錄不同 → 查詢結果的金額跟付款紀錄不同，不能更新；付款和訂單都沒變', async () => {
    const before = await snapshot();

    const r = await applyQueryResult(paymentId, NOW, {
      fetch: fakeFetch(formReply(paidReply({ TradeAmt: String(amount + 1) }))).fetch,
    });

    expect(r).toEqual({ kind: 'amount_mismatch', message: '查詢結果的金額跟付款紀錄不同，不能更新' });
    expect(await snapshot()).toEqual(before);
  });

  it('006 AC-26 檢查碼不對 → 查詢結果驗證失敗；付款和訂單都沒變', async () => {
    const before = await snapshot();

    const r = await applyQueryResult(paymentId, NOW, {
      fetch: fakeFetch(formReply({ ...paidReply(), TradeNo: '9999999999999999' })).fetch,
    });

    expect(r).toEqual({ kind: 'mac_error', message: '查詢結果驗證失敗' });
    expect(await snapshot()).toEqual(before);
  });

  it('006 AC-27 未付款（TradeStatus=0）、交易未成立（10200095）→ not_paid；付款和訂單都沒變', async () => {
    const before = await snapshot();

    const r0 = await applyQueryResult(paymentId, NOW, {
      fetch: fakeFetch(formReply(paidReply({ TradeStatus: '0', PaymentDate: '' }))).fetch,
    });
    expect(r0).toEqual({ kind: 'not_paid', tradeStatus: 'UNPAID' });

    const r1 = await applyQueryResult(paymentId, NOW, {
      fetch: fakeFetch(formReply(paidReply({ TradeStatus: '10200095', PaymentDate: '' }))).fetch,
    });
    expect(r1).toEqual({ kind: 'not_paid', tradeStatus: 'NOT_ESTABLISHED' });

    expect(await snapshot()).toEqual(before);
  });

  it('006 AC-29 綠界拒絕、連線失敗 → 對應的訊息；付款和訂單都沒變', async () => {
    const before = await snapshot();

    const rejected = await applyQueryResult(paymentId, NOW, {
      fetch: fakeFetch(() => new Response('', { status: 403 })).fetch,
    });
    expect(rejected).toEqual({ kind: 'rejected', message: '綠界目前不能查詢，請 30 分鐘後再試' });

    const throwing = vi.fn(async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    expect(await applyQueryResult(paymentId, NOW, { fetch: throwing })).toEqual({
      kind: 'network_error',
      message: '查詢失敗，請稍後再試',
    });

    expect(await snapshot()).toEqual(before);
  });
});

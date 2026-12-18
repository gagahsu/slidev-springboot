// 006 T11 向綠界查詢、照查詢結果更新（規格 R9；AC-07、AC-09、AC-10、AC-21、AC-26～AC-30；plan §3.4.5）。
// 一律呼叫真的 action（權限 → zod → service），cookies() 照 001 的做法模擬（plan §3.7.6）；next/cache 用 vi.mock 換掉。
// **不連綠界**：action 用的是全域的 fetch，這裡整個換成假的（vi.stubGlobal），回應用 tests/helpers/ecpay.ts 的
// 綠界公開測試金鑰簽（005 T-Q8）。沒設定回應的測試一呼叫就丟錯，所以「沒有呼叫綠界」看 calls 的數量。
// 005 T17 還沒做（回應格式還沒用真實資料確認），先用 signedQueryResponse 的表單格式；T17 之後改用它的 fixture。
// 訂單：耶加雪菲 半磅 450 × 2 + 運費 80 = 980；付款紀錄的金額 980（AC-28 的數字）。
// 預期訊息直接寫規格的字串，不引用常數。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signToken } from '@/lib/auth/token';
import type { EcpayParams } from '@/lib/ecpay/checkmac';
import type { OrderStatus, PaymentStatus } from '@/lib/generated/prisma/enums';
import { signedNotify, signedQueryResponse, toFormBody } from '../helpers/ecpay';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import { createCartProduct } from './helpers/cart-fixtures';
import { createTestOrder } from './helpers/order-fixtures';

let sessionCookie: string | undefined;

const nextCache = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'session' && sessionCookie ? { name, value: sessionCookie } : undefined),
  }),
}));
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: async () => {},
}));
vi.mock('next/cache', () => ({ refresh: nextCache.refresh, updateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));

import { cancelOrderAction } from '@/app/admin/_actions/orders';
import { applyPaymentQueryAction, queryPaymentAction } from '@/app/admin/_actions/payments';
import { getAdminOrder } from '@/lib/services/admin-orders';
import { handleNotify } from '@/lib/services/payment';

const TRADE_NO = 'CS2612151430001234';
const FORBIDDEN = { code: 403, message: '沒有權限', data: null };
const ok = (data: unknown) => ({ code: 200, message: 'OK', data });
const err = (code: number, message: string) => ({ code, message, data: null });

const CANCELLED_BUT_PAID = '訂單已取消但收到付款，請人工處理（退款）';

// ── 假的綠界 ──
type Respond = () => Response | Promise<Response>;
let respond: Respond;
let calls: { url: string; body: string }[];

/** 綠界用表單格式回應這筆付款（預設已付款、980 元），已簽好 */
function reply(overrides: Partial<Record<string, string | undefined>> = {}, status = 200): Respond {
  const params: EcpayParams = signedQueryResponse({ MerchantTradeNo: TRADE_NO, TradeAmt: '980', ...overrides });
  return () => new Response(toFormBody(params), { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

/** 檢查碼不對：簽好之後改金額 */
function tamperedReply(): Respond {
  const params = signedQueryResponse({ MerchantTradeNo: TRADE_NO, TradeAmt: '980' });
  return () => new Response(toFormBody({ ...params, TradeAmt: '9800' }), { status: 200 });
}

const UNPAID = { TradeStatus: '0', PaymentDate: '' };
const NOT_ESTABLISHED = { TradeStatus: '10200095', PaymentDate: '' };

function form(f: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(f)) fd.append(k, v);
  return fd;
}

/** 一張 980 元的訂單和一筆付款紀錄 */
async function seed(paymentStatus: PaymentStatus, orderStatus: OrderStatus) {
  const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 10 }] });
  const customer = await createUser();
  const order = await createTestOrder({
    userId: customer.id,
    items: [{ variantId: variants[0].id, quantity: 2 }],
    status: orderStatus,
    ...(orderStatus === 'CANCELLED' && { cancelReason: '超過付款期限，系統自動取消' }),
  });
  expect(order.totalAmount).toBe(980);
  const payment = await prisma.payment.create({
    data: {
      orderId: order.id,
      merchantTradeNo: TRADE_NO,
      amount: 980,
      status: paymentStatus,
      ...(paymentStatus === 'FAILED' && { rtnCode: 10100248, rtnMsg: '拒絕交易' }),
      ...(paymentStatus === 'PAID' && { rtnCode: 1, rtnMsg: '交易成功', paymentDate: new Date('2026-12-15T06:31:05Z') }),
    },
  });
  return { orderNo: order.orderNo, paymentId: payment.id };
}

/** 付款和訂單的整筆資料：不該改的情況前後要一模一樣（含 updatedAt、raw_notify） */
async function snapshot() {
  return {
    payments: await prisma.payment.findMany({ orderBy: { id: 'asc' } }),
    orders: await prisma.order.findMany({ orderBy: { id: 'asc' } }),
  };
}

const readPayment = (id: number) => prisma.payment.findUniqueOrThrow({ where: { id } });
const readOrder = (orderNo: string) => prisma.order.findUniqueOrThrow({ where: { orderNo } });
const query = (paymentId: number | string) => queryPaymentAction(null, form({ paymentId: String(paymentId) }));
const apply = (paymentId: number | string) => applyPaymentQueryAction(null, form({ paymentId: String(paymentId) }));

beforeEach(async () => {
  await resetDb();
  nextCache.refresh.mockClear();
  sessionCookie = await signToken(await createUser({ role: 'ADMIN' }));
  calls = [];
  respond = () => {
    throw new Error('這個測試沒有設定綠界的回應');
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), body: String(init?.body ?? '') });
      return respond();
    }),
  );
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('向綠界查詢（R9：只讀，不改任何資料）', () => {
  it('R9 PENDING + 綠界說已付款 → 狀態、金額、綠界交易編號、付款時間（台灣時間），顯示「照查詢結果更新」；資料不變', async () => {
    const { paymentId } = await seed('PENDING', 'PENDING_PAYMENT');
    const before = await snapshot();
    respond = reply();

    expect(await query(paymentId)).toEqual(
      ok({
        kind: 'result',
        paymentId,
        tradeStatus: 'PAID',
        tradeStatusLabel: '已付款',
        amount: 980,
        tradeNo: '2412151430123456',
        paymentDate: '2026-12-15T14:31:05',
        canApply: true,
        mismatch: null,
      }),
    );
    expect(calls).toHaveLength(1);
    expect(Object.fromEntries(new URLSearchParams(calls[0].body)).MerchantTradeNo).toBe(TRADE_NO);
    expect(await snapshot()).toEqual(before);
  });

  it('R9 FAILED + 綠界說已付款（例如漏接通知）→ 也顯示「照查詢結果更新」；資料不變', async () => {
    const { paymentId } = await seed('FAILED', 'PENDING_PAYMENT');
    const before = await snapshot();
    respond = reply();

    expect(await query(paymentId)).toMatchObject(ok({ kind: 'result', tradeStatus: 'PAID', canApply: true, mismatch: null }));
    expect(await snapshot()).toEqual(before);
  });

  it('R9 PAID + 綠界說已付款 → 不顯示按鈕、沒有紅字', async () => {
    const { paymentId } = await seed('PAID', 'PAID');
    respond = reply();

    expect(await query(paymentId)).toMatchObject(ok({ kind: 'result', tradeStatus: 'PAID', canApply: false, mismatch: null }));
  });

  it('AC-27 PENDING／FAILED + 未付款或交易未成立 → 不顯示「照查詢結果更新」；付款和訂單都不變', async () => {
    for (const status of ['PENDING', 'FAILED'] as const) {
      await resetDb();
      sessionCookie = await signToken(await createUser({ role: 'ADMIN' }));
      const { paymentId } = await seed(status, 'PENDING_PAYMENT');
      const before = await snapshot();

      respond = reply(UNPAID);
      expect(await query(paymentId), status).toEqual(
        ok({
          kind: 'result',
          paymentId,
          tradeStatus: 'UNPAID',
          tradeStatusLabel: '未付款',
          amount: 980,
          tradeNo: '2412151430123456',
          paymentDate: null,
          canApply: false,
          mismatch: null,
        }),
      );
      respond = reply(NOT_ESTABLISHED);
      expect(await query(paymentId), status).toMatchObject(
        ok({ kind: 'result', tradeStatus: 'NOT_ESTABLISHED', tradeStatusLabel: '交易未成立', canApply: false, mismatch: null }),
      );
      expect(await snapshot(), status).toEqual(before);
    }
  });

  it('AC-30 我們是 PAID、綠界說未付款 → 紅字 綠界查無這筆付款，請到綠界後台確認；交易未成立也一樣；資料不變', async () => {
    const { paymentId } = await seed('PAID', 'PAID');
    const before = await snapshot();

    respond = reply(UNPAID);
    expect(await query(paymentId)).toMatchObject(
      ok({ kind: 'result', tradeStatus: 'UNPAID', canApply: false, mismatch: '綠界查無這筆付款，請到綠界後台確認' }),
    );
    respond = reply(NOT_ESTABLISHED);
    expect(await query(paymentId)).toMatchObject(
      ok({ kind: 'result', tradeStatus: 'NOT_ESTABLISHED', canApply: false, mismatch: '綠界查無這筆付款，請到綠界後台確認' }),
    );
    expect(await snapshot()).toEqual(before);
  });

  it('AC-26 查詢結果的檢查碼不對 → 查詢結果驗證失敗；回傳的資料沒有狀態和金額；資料不變', async () => {
    const { paymentId } = await seed('PENDING', 'PENDING_PAYMENT');
    const before = await snapshot();
    respond = tamperedReply();

    const res = await query(paymentId);

    expect(res).toEqual(ok({ kind: 'error', paymentId, message: '查詢結果驗證失敗' }));
    expect(Object.keys(res?.data ?? {})).not.toContain('tradeStatus');
    expect(Object.keys(res?.data ?? {})).not.toContain('amount');
    expect(JSON.stringify(res)).not.toContain('980');
    expect(await snapshot()).toEqual(before);
  });

  it('AC-29 綠界拒絕（403）、連線逾時、回應看不懂 → 三句訊息；資料不變', async () => {
    const { paymentId } = await seed('PENDING', 'PENDING_PAYMENT');
    const before = await snapshot();

    respond = () => new Response('Forbidden', { status: 403 });
    expect(await query(paymentId)).toEqual(ok({ kind: 'error', paymentId, message: '綠界目前不能查詢，請 30 分鐘後再試' }));

    respond = () => {
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    };
    expect(await query(paymentId)).toEqual(ok({ kind: 'error', paymentId, message: '查詢失敗，請稍後再試' }));

    respond = () => new Response('<html>系統維護中</html>', { status: 200 });
    expect(await query(paymentId)).toEqual(ok({ kind: 'error', paymentId, message: '查詢結果無法辨識，請到綠界後台查看' }));

    respond = reply({ TradeStatus: '7' });
    expect(await query(paymentId)).toEqual(ok({ kind: 'error', paymentId, message: '查詢結果無法辨識，請到綠界後台查看' }));

    expect(await snapshot()).toEqual(before);
  });

  it('R9 action 只收 paymentId：表單另外帶的狀態、金額不影響結果', async () => {
    const { paymentId } = await seed('PENDING', 'PENDING_PAYMENT');
    respond = reply(UNPAID);

    const res = await queryPaymentAction(null, form({ paymentId: String(paymentId), tradeStatus: 'PAID', amount: '1', canApply: 'true' }));

    expect(res).toMatchObject(ok({ kind: 'result', tradeStatus: 'UNPAID', amount: 980, canApply: false }));
  });

  it('R9 不存在的付款 → 404 找不到這筆付款；paymentId 不是正整數 → 400 資料格式不正確；都沒有呼叫綠界', async () => {
    expect(await query(999999)).toEqual(err(404, '找不到這筆付款'));
    expect(await query('abc')).toEqual(err(400, '資料格式不正確'));
    expect(await queryPaymentAction(null, new FormData())).toEqual(err(400, '資料格式不正確'));
    expect(calls).toHaveLength(0);
  });
});

describe('照查詢結果更新（R9：重新查一次，效果跟付款通知晚到一樣）', () => {
  it('AC-09 PENDING + 已付款、金額相同 → 付款 PAID（付款時間用查詢結果的）、待付款的訂單 PAID；再按一次 → 409 這筆付款已經是已付款，不用更新，資料沒變、沒有呼叫綠界', async () => {
    const { orderNo, paymentId } = await seed('PENDING', 'PENDING_PAYMENT');
    respond = reply();

    expect(await apply(paymentId)).toEqual(ok({ kind: 'applied', paymentId }));
    expect(calls).toHaveLength(1); // 伺服器自己重新查一次
    const p = await readPayment(paymentId);
    expect([p.status, p.ecpayTradeNo, p.paymentDate]).toEqual(['PAID', '2412151430123456', new Date('2026-12-15T06:31:05Z')]);
    const o = await readOrder(orderNo);
    expect([o.status, o.paidAt]).toEqual(['PAID', new Date('2026-12-15T06:31:05Z')]);
    expect(nextCache.refresh).toHaveBeenCalledTimes(1);

    const before = await snapshot();
    expect(await apply(paymentId)).toEqual(err(409, '這筆付款已經是已付款，不用更新'));
    expect(await snapshot()).toEqual(before);
    expect(calls).toHaveLength(1);
  });

  it('R9 FAILED + 已付款、金額相同 → 付款 PAID、待付款的訂單 PAID', async () => {
    const { orderNo, paymentId } = await seed('FAILED', 'PENDING_PAYMENT');
    respond = reply();

    expect(await apply(paymentId)).toEqual(ok({ kind: 'applied', paymentId }));
    expect((await readPayment(paymentId)).status).toBe('PAID');
    expect((await readOrder(orderNo)).status).toBe('PAID');
  });

  it('AC-10 已付款但金額跟付款紀錄不同 → 409 查詢結果的金額跟付款紀錄不同，不能更新；付款和訂單都沒變', async () => {
    const { paymentId } = await seed('PENDING', 'PENDING_PAYMENT');
    const before = await snapshot();
    respond = reply({ TradeAmt: '900' });

    expect(await apply(paymentId)).toEqual(err(409, '查詢結果的金額跟付款紀錄不同，不能更新'));
    expect(await snapshot()).toEqual(before);
  });

  it('AC-28 付款 FAILED、查詢已付款 980 相同、訂單已逾時取消 → 付款 PAID、訂單仍是 CANCELLED；明細顯示 訂單已取消但收到付款，請人工處理（退款）', async () => {
    const { orderNo, paymentId } = await seed('FAILED', 'CANCELLED');
    const orderBefore = await readOrder(orderNo);
    respond = reply();

    expect(await apply(paymentId)).toEqual(ok({ kind: 'applied', paymentId }));
    expect((await readPayment(paymentId)).status).toBe('PAID');
    expect(await readOrder(orderNo)).toEqual(orderBefore);
    expect((await getAdminOrder(orderNo)).warnings).toEqual([CANCELLED_BUT_PAID]);
  });

  it('AC-30 按「更新」時重新查詢變成未付款或交易未成立 → 不改，回傳這次的查詢結果', async () => {
    const { paymentId } = await seed('PENDING', 'PENDING_PAYMENT');
    const before = await snapshot();

    respond = reply(UNPAID);
    expect(await apply(paymentId)).toEqual(ok({ kind: 'not_paid', paymentId, tradeStatus: 'UNPAID', tradeStatusLabel: '未付款' }));
    respond = reply(NOT_ESTABLISHED);
    expect(await apply(paymentId)).toEqual(
      ok({ kind: 'not_paid', paymentId, tradeStatus: 'NOT_ESTABLISHED', tradeStatusLabel: '交易未成立' }),
    );
    expect(await snapshot()).toEqual(before);
  });

  it('AC-26、AC-29 按「更新」時重新查詢失敗 → 不改，顯示對應的訊息', async () => {
    const { paymentId } = await seed('PENDING', 'PENDING_PAYMENT');
    const before = await snapshot();
    const cases: [Respond, string][] = [
      [tamperedReply(), '查詢結果驗證失敗'],
      [() => new Response('Forbidden', { status: 403 }), '綠界目前不能查詢，請 30 分鐘後再試'],
      [() => Promise.reject(new TypeError('fetch failed')), '查詢失敗，請稍後再試'],
      [() => new Response('{"oops":true}', { status: 200 }), '查詢結果無法辨識，請到綠界後台查看'],
    ];

    for (const [r, message] of cases) {
      respond = r;
      expect(await apply(paymentId), message).toEqual(ok({ kind: 'error', paymentId, message }));
    }
    expect(await snapshot()).toEqual(before);
  });

  it('R9 兩個請求同時按「照查詢結果更新」→ 只處理一次：一個成功、一個 409 這筆付款已經是已付款，不用更新', async () => {
    for (let round = 1; round <= 10; round++) {
      await resetDb();
      sessionCookie = await signToken(await createUser({ role: 'ADMIN' }));
      const { orderNo, paymentId } = await seed('PENDING', 'PENDING_PAYMENT');
      calls = [];
      // 兩個請求都過了「已經是 PAID」的檢查、都在等綠界之後，才一起拿到回應：處理一次要靠條件式更新
      let release!: () => void;
      const bothAsked = new Promise<void>((r) => (release = r));
      const paid = reply();
      respond = async () => {
        if (calls.length >= 2) release();
        await Promise.race([bothAsked, new Promise((r) => setTimeout(r, 2000))]);
        return paid();
      };

      const results = await Promise.all([apply(paymentId), apply(paymentId)]);

      expect(calls, `第 ${round} 輪`).toHaveLength(2);
      const codes = results.map((r) => r?.code).sort();
      expect(codes, `第 ${round} 輪`).toEqual([200, 409]);
      expect(results.find((r) => r?.code === 409), `第 ${round} 輪`).toEqual(err(409, '這筆付款已經是已付款，不用更新'));
      expect((await readPayment(paymentId)).status).toBe('PAID');
      expect((await readOrder(orderNo)).status).toBe('PAID');
    }
  });

  it('R9 不存在的付款 → 404 找不到這筆付款；paymentId 不是正整數 → 400 資料格式不正確；都沒有呼叫綠界', async () => {
    expect(await apply(999999)).toEqual(err(404, '找不到這筆付款'));
    expect(await apply('-1')).toEqual(err(400, '資料格式不正確'));
    expect(calls).toHaveLength(0);
  });
});

describe('AC-21 管理員取消待付款訂單後才收到付款', () => {
  it('AC-21 管理員取消待付款訂單後，用 handleNotify 送 980 元的真實成功通知 → 付款 PAID、訂單仍是 CANCELLED；明細是 訂單已取消但收到付款，請人工處理（退款）', async () => {
    const { orderNo, paymentId } = await seed('PENDING', 'PENDING_PAYMENT');
    expect(await cancelOrderAction(null, form({ orderNo, reason: '客人來電' }))).toMatchObject({ code: 200 });

    const body = toFormBody(signedNotify({ MerchantTradeNo: TRADE_NO, TradeAmt: '980' }));
    expect(await handleNotify(body, new Date('2026-12-15T06:40:00Z'))).toBe('1|OK');

    expect((await readPayment(paymentId)).status).toBe('PAID');
    const o = await readOrder(orderNo);
    expect([o.status, o.cancelReason, o.paidAt]).toEqual(['CANCELLED', '客人來電', null]);
    expect((await getAdminOrder(orderNo)).warnings).toEqual([CANCELLED_BUT_PAID]);
  });
});

describe('AC-07 不是 ADMIN 呼叫查詢的 action → 403 沒有權限，沒有呼叫綠界、資料不變', () => {
  it.each([
    ['沒登入', null],
    ['USER', 'USER'],
  ] as const)('AC-07 %s 呼叫向綠界查詢、照查詢結果更新 → 403', async (_label, role) => {
    sessionCookie = role === null ? undefined : await signToken(await createUser({ role }));
    const { paymentId } = await seed('PENDING', 'PENDING_PAYMENT');
    const before = await snapshot();
    respond = reply();

    expect(await query(paymentId)).toEqual(FORBIDDEN);
    expect(await apply(paymentId)).toEqual(FORBIDDEN);

    expect(calls).toHaveLength(0);
    expect(await snapshot()).toEqual(before);
    expect(nextCache.refresh).not.toHaveBeenCalled();
  });
});

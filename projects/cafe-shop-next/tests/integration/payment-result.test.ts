// POST /api/payments/ecpay/result：付款後客人的瀏覽器回來（OrderResultURL；005 §3 第 4 步、AC-17；plan §3.4）。
// 只轉址、不改任何資料；目的地只用資料庫查出來的 orderNo。
// 直接呼叫 route 的 POST，不開伺服器。body 用 tests/helpers/ecpay.ts 以綠界公開的測試金鑰簽（T-Q8）。
// 預期的網址直接寫規格的值，不引用常數。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/payments/ecpay/result/route';
import type { EcpayParams } from '@/lib/ecpay/checkmac';
import { signedNotify, toFormBody } from '../helpers/ecpay';
import { prisma, resetDb } from './helpers/db';
import { createCartProduct, createCartUser } from './helpers/cart-fixtures';
import { createTestOrder, findOrder } from './helpers/order-fixtures';

const SITE = 'http://localhost:3000';
const TRADE_NO = 'CS2612151430001234';

function result(body: string, contentType = 'application/x-www-form-urlencoded') {
  return POST(
    new Request(`${SITE}/api/payments/ecpay/result`, {
      method: 'POST',
      headers: { 'content-type': contentType },
      body,
    }),
  );
}

/** 302，Location 是站內的路徑（不是 307：307 會讓瀏覽器繼續用 POST） */
function expectRedirect(res: Response, path: string) {
  expect(res.status).toBe(302);
  expect(res.headers.get('location')).toBe(path);
}

/** 監看所有可能查資料庫的入口；檢查碼錯的一個都不能碰（constitution §4） */
function spyDb() {
  return [
    vi.spyOn(prisma.payment, 'findUnique'),
    vi.spyOn(prisma.payment, 'findFirst'),
    vi.spyOn(prisma.payment, 'findMany'),
    vi.spyOn(prisma.order, 'findUnique'),
    vi.spyOn(prisma.order, 'findFirst'),
    vi.spyOn(prisma, '$transaction'),
    vi.spyOn(prisma, '$queryRaw'),
  ];
}

let orderNo: string;
let amount: number;

/** 付款和訂單的整筆資料：前後要一模一樣（含 raw_notify、updatedAt） */
async function snapshot() {
  return {
    payments: await prisma.payment.findMany({ orderBy: { id: 'asc' } }),
    order: await findOrder(orderNo),
  };
}

beforeEach(async () => {
  await resetDb();
  const user = await createCartUser();
  const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 10 }] });
  const order = await createTestOrder({ userId: user.id, items: [{ variantId: variants[0].id, quantity: 1 }] });
  orderNo = order.orderNo;
  amount = order.totalAmount;
  await prisma.payment.create({ data: { orderId: order.id, merchantTradeNo: TRADE_NO, amount, status: 'PENDING' } });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** 綠界帶回來的欄位（跟付款結果通知同一組），已簽好 */
function goodResult(overrides: Partial<Record<string, string | undefined>> = {}): EcpayParams {
  return signedNotify({ MerchantTradeNo: TRADE_NO, TradeAmt: String(amount), ...overrides });
}

describe('POST /api/payments/ecpay/result', () => {
  it('AC-17 檢查碼正確 → 302 /orders/{orderNo}/result；付款和訂單都沒變', async () => {
    const before = await snapshot();

    expectRedirect(await result(toFormBody(goodResult())), `/orders/${orderNo}/result`);

    const after = await snapshot();
    expect(after).toEqual(before);
    expect(after.payments[0].status).toBe('PENDING');
    expect(after.payments[0].rawNotify).toBeNull();
    expect(after.order!.status).toBe('PENDING_PAYMENT');
  });

  it('AC-17 付款失敗的結果也只轉址，不改資料', async () => {
    const before = await snapshot();

    expectRedirect(
      await result(toFormBody(goodResult({ RtnCode: '10100248', RtnMsg: '拒絕交易' }))),
      `/orders/${orderNo}/result`,
    );

    expect(await snapshot()).toEqual(before);
  });

  it('AC-17 檢查碼不對 → 302 /orders；付款和訂單都沒變，沒有查資料庫', async () => {
    const before = await snapshot();
    const tampered = { ...goodResult(), RtnCode: '0' };
    const spies = spyDb();

    expectRedirect(await result(toFormBody(tampered)), '/orders');

    for (const s of spies) expect(s).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    expect(await snapshot()).toEqual(before);
  });

  it('AC-17 沒有 CheckMacValue → 302 /orders', async () => {
    const { CheckMacValue: _drop, ...unsigned } = goodResult();

    expectRedirect(await result(toFormBody(unsigned)), '/orders');
  });

  it('AC-17 檢查碼正確但找不到付款紀錄 → 302 /orders', async () => {
    const before = await snapshot();

    expectRedirect(await result(toFormBody(goodResult({ MerchantTradeNo: 'CS2612151430009999' }))), '/orders');

    expect(await snapshot()).toEqual(before);
  });

  it('AC-17 同一個欄位名稱出現兩次 → 302 /orders；沒有查資料庫', async () => {
    const before = await snapshot();
    const spies = spyDb();

    expectRedirect(
      await result(toFormBody(goodResult(), { duplicate: { MerchantTradeNo: 'CS2612151430009999' } })),
      '/orders',
    );

    for (const s of spies) expect(s).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    expect(await snapshot()).toEqual(before);
  });

  it('AC-17 body 不是表單（JSON、空的）→ 302 /orders', async () => {
    expectRedirect(await result(JSON.stringify(goodResult()), 'application/json'), '/orders');
    expectRedirect(await result(''), '/orders');
  });

  it('AC-17 綠界設定沒填 → 302 /orders，log 記錄', async () => {
    const saved = process.env.ECPAY_HASH_KEY;
    delete process.env.ECPAY_HASH_KEY;
    try {
      expectRedirect(await result(toFormBody(goodResult())), '/orders');
      expect(console.error).toHaveBeenCalled();
    } finally {
      process.env.ECPAY_HASH_KEY = saved;
    }
  });
});

// POST /api/orders/{orderNo}/payments/ecpay：產生綠界付款表單（005 R7、R10、R15；AC-09～AC-11、AC-16、AC-20；plan §3.3）
// 直接呼叫 route 的 POST，不開伺服器；每個回應都用 expectContract 檢查符合 openapi.yaml。
// 預期訊息、原因直接寫規格的值，不引用常數。綠界設定是 setup.ts 設的公開測試商店（3002607）。
// 剛好 30 分鐘、撞號這兩個要控制時間或編號，直接呼叫 service 的 createPayment。
// 測試訂單由 createTestOrder 直接寫入（不扣庫存），所以「加回庫存」用建單前的庫存 + 數量來比。
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/orders/[orderNo]/payments/ecpay/route';
import { signToken } from '@/lib/auth/token';
import { verifyCheckMacValue } from '@/lib/ecpay/checkmac';
import { createPayment } from '@/lib/services/payment';
import { expectContract } from '../helpers/contract';
import { TEST_ECPAY } from '../helpers/ecpay';
import { prisma, resetDb } from './helpers/db';
import { bearer } from './helpers/auth-fixtures';
import { createCartProduct, createCartUser } from './helpers/cart-fixtures';
import { createTestOrder, findOrder, minutesAgo, stockOf } from './helpers/order-fixtures';
import type { AppResponse, CreatePaymentResult } from '@/lib/types';

const SITE = 'http://localhost:3000';
const PATH = '/api/orders/{orderNo}/payments/ecpay';

type User = Awaited<ReturnType<typeof createCartUser>>;
type Opts = { authorization?: string; cookie?: string; origin?: string };

function pay(orderNo: string, { authorization, cookie, origin }: Opts = {}) {
  const headers = new Headers();
  if (authorization) headers.set('authorization', authorization);
  if (cookie) headers.set('cookie', `session=${cookie}`);
  if (origin) headers.set('origin', origin);
  return POST(new NextRequest(`${SITE}/api/orders/${encodeURIComponent(orderNo)}/payments/ecpay`, { method: 'POST', headers }), {
    params: Promise.resolve({ orderNo }),
  });
}

async function payOk(u: User, orderNo: string): Promise<CreatePaymentResult> {
  const json = await expectContract<AppResponse<CreatePaymentResult>>(await pay(orderNo, { authorization: await bearer(u) }), 'post', PATH, 200);
  return json.data!;
}

async function expectError(orderNo: string, status: number, message: string, opts: Opts) {
  const json = await expectContract(await pay(orderNo, opts), 'post', PATH, status);
  expect(json).toEqual({ code: status, message, data: null });
}

function paymentsOf(orderId: number) {
  return prisma.payment.findMany({ where: { orderId }, orderBy: { id: 'asc' } });
}

let user: User;
let variantA: number;
let variantB: number;

beforeEach(async () => {
  await resetDb();
  user = await createCartUser();
  const { variants } = await createCartProduct({
    name: '耶加雪菲',
    variants: [
      { name: '半磅', price: 450, stock: 10 },
      { name: '一磅', price: 800, stock: 5 },
    ],
  });
  variantA = variants[0].id;
  variantB = variants[1].id;
});

describe('POST /api/orders/{orderNo}/payments/ecpay 產生付款表單', () => {
  it('AC-09 同一張訂單付兩次 → 兩筆 payments、MerchantTradeNo 不同；欄位簽好、金額是訂單總額', async () => {
    const o = await createTestOrder({
      userId: user.id,
      items: [
        { variantId: variantA, quantity: 1 },
        { variantId: variantB, quantity: 1 },
      ],
    });

    const first = await payOk(user, o.orderNo);
    const second = await payOk(user, o.orderNo);

    for (const data of [first, second]) {
      expect(data.action).toBe(process.env.ECPAY_CASHIER_URL);
      expect(data.action).toBe(TEST_ECPAY.cashierUrl);
      expect(verifyCheckMacValue(data.fields, TEST_ECPAY.hashKey, TEST_ECPAY.hashIV)).toBe(true);
      expect(data.fields.TotalAmount).toBe(String(o.totalAmount));
      expect(data.fields.MerchantID).toBe(TEST_ECPAY.merchantId);
      expect(data.fields.MerchantTradeNo).toMatch(/^CS\d{16}$/);
      expect(data.fields.ItemName).toBe('耶加雪菲 半磅 x 1#耶加雪菲 一磅 x 1');
    }
    expect(first.fields.MerchantTradeNo).not.toBe(second.fields.MerchantTradeNo);

    const payments = await paymentsOf(o.id);
    expect(payments).toHaveLength(2);
    expect(payments.map((p) => p.merchantTradeNo)).toEqual([first.fields.MerchantTradeNo, second.fields.MerchantTradeNo]);
    for (const p of payments) {
      expect(p.status).toBe('PENDING');
      expect(p.amount).toBe(o.totalAmount);
      expect(p.simulatePaid).toBe(false);
    }
    // 訂單沒被改
    expect((await findOrder(o.orderNo))!.status).toBe('PENDING_PAYMENT');
  });

  it('AC-10 已付款、已出貨、已完成 → 409 這張訂單已經付款，沒有新增付款', async () => {
    for (const status of ['PAID', 'SHIPPED', 'COMPLETED'] as const) {
      const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }], status });
      await expectError(o.orderNo, 409, '這張訂單已經付款', { authorization: await bearer(user) });
      expect(await paymentsOf(o.id)).toEqual([]);
      expect((await findOrder(o.orderNo))!.status).toBe(status);
    }
  });

  it('AC-10 已取消 → 409 這張訂單已取消，請重新下單，沒有新增付款', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }], status: 'CANCELLED' });
    await expectError(o.orderNo, 409, '這張訂單已取消，請重新下單', { authorization: await bearer(user) });
    expect(await paymentsOf(o.id)).toEqual([]);
    expect(await stockOf(variantA)).toBe(10);
  });

  it('AC-11 下單 31 分鐘、還是待付款 → 409 已超過付款期限，訂單當場取消、庫存真的加回、沒有新增付款', async () => {
    const o = await createTestOrder({
      userId: user.id,
      items: [
        { variantId: variantB, quantity: 2 },
        { variantId: variantA, quantity: 3 },
      ],
      createdAt: minutesAgo(31),
    });

    await expectError(o.orderNo, 409, '已超過付款期限，訂單已取消，請重新下單', { authorization: await bearer(user) });

    expect(await paymentsOf(o.id)).toEqual([]);
    const saved = await findOrder(o.orderNo);
    expect(saved!.status).toBe('CANCELLED');
    expect(saved!.cancelReason).toBe('付款逾時，系統自動取消');
    expect(saved!.cancelledAt).not.toBeNull();
    expect(await stockOf(variantA)).toBe(13);
    expect(await stockOf(variantB)).toBe(7);
  });

  it('AC-11 已經當場取消的再按一次 → 409 這張訂單已取消，請重新下單，庫存不會再加一次', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 2 }], createdAt: minutesAgo(31) });
    const auth = { authorization: await bearer(user) };

    await expectError(o.orderNo, 409, '已超過付款期限，訂單已取消，請重新下單', auth);
    await expectError(o.orderNo, 409, '這張訂單已取消，請重新下單', auth);
    expect(await stockOf(variantA)).toBe(12);
  });

  it('AC-11 剛好 30 分鐘 → 可以付款（超過才算逾時）', async () => {
    const now = new Date();
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }], createdAt: minutesAgo(30, now) });

    const data = await createPayment(user.id, o.orderNo, now);
    expect(verifyCheckMacValue(data.fields, TEST_ECPAY.hashKey, TEST_ECPAY.hashIV)).toBe(true);
    expect(await paymentsOf(o.id)).toHaveLength(1);
    expect((await findOrder(o.orderNo))!.status).toBe('PENDING_PAYMENT');
  });

  it('AC-11 29 分鐘 → 200（API）', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }], createdAt: minutesAgo(29) });
    await payOk(user, o.orderNo);
    expect(await paymentsOf(o.id)).toHaveLength(1);
  });

  it('AC-16 別人的訂單 → 404 找不到這張訂單，沒有新增付款', async () => {
    const other = await createCartUser();
    const o = await createTestOrder({ userId: other.id, items: [{ variantId: variantA, quantity: 1 }] });

    await expectError(o.orderNo, 404, '找不到這張訂單', { authorization: await bearer(user) });
    expect(await paymentsOf(o.id)).toEqual([]);
  });

  it('AC-16 別人逾時的訂單 → 404，不會被當場取消', async () => {
    const other = await createCartUser();
    const o = await createTestOrder({ userId: other.id, items: [{ variantId: variantA, quantity: 1 }], createdAt: minutesAgo(31) });

    await expectError(o.orderNo, 404, '找不到這張訂單', { authorization: await bearer(user) });
    expect((await findOrder(o.orderNo))!.status).toBe('PENDING_PAYMENT');
    expect(await stockOf(variantA)).toBe(10);
  });

  it('AC-16 不存在的、格式不對的 → 404 找不到這張訂單', async () => {
    const auth = { authorization: await bearer(user) };
    await expectError('CS261214999999', 404, '找不到這張訂單', auth);
    await expectError('abc', 404, '找不到這張訂單', auth);
    await expectError('CS2612141234567', 404, '找不到這張訂單', auth);
    expect(await prisma.payment.count()).toBe(0);
  });
});

describe('接綠界測試環境的正式網站不開放結帳（R15）', () => {
  const saved = process.env.VERCEL_ENV;
  afterEach(() => {
    if (saved === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = saved;
  });

  it('AC-20 VERCEL_ENV=production + 綠界測試網址 → 503 線上購物即將開放，沒有新增付款', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    process.env.VERCEL_ENV = 'production';

    await expectError(o.orderNo, 503, '線上購物即將開放', { authorization: await bearer(user) });
    expect(await paymentsOf(o.id)).toEqual([]);
    expect((await findOrder(o.orderNo))!.status).toBe('PENDING_PAYMENT');
  });

  it('R15 VERCEL_ENV=preview → 照常 200', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    process.env.VERCEL_ENV = 'preview';

    await payOk(user, o.orderNo);
    expect(await paymentsOf(o.id)).toHaveLength(1);
  });
});

describe('付款編號撞號（R1、plan §3.3）', () => {
  async function takenPaymentNo(): Promise<string> {
    const other = await createCartUser();
    const taken = await createTestOrder({ userId: other.id, items: [{ variantId: variantA, quantity: 1 }] });
    const p = await prisma.payment.create({ data: { orderId: taken.id, merchantTradeNo: 'CS2612150000000001', amount: taken.totalAmount } });
    return p.merchantTradeNo;
  }

  it('R1 撞號兩次後成功：第三個編號成立，只新增一筆', async () => {
    const takenNo = await takenPaymentNo();
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });

    const numbers = [takenNo, takenNo, 'CS2612150000000002'];
    let calls = 0;
    const data = await createPayment(user.id, o.orderNo, new Date(), { newMerchantTradeNo: () => numbers[calls++] });

    expect(calls).toBe(3);
    expect(data.fields.MerchantTradeNo).toBe('CS2612150000000002');
    expect(verifyCheckMacValue(data.fields, TEST_ECPAY.hashKey, TEST_ECPAY.hashIV)).toBe(true);
    expect((await paymentsOf(o.id)).map((p) => p.merchantTradeNo)).toEqual(['CS2612150000000002']);
  });

  it('R1 撞號三次 → 失敗，沒有新增付款', async () => {
    const takenNo = await takenPaymentNo();
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });

    let calls = 0;
    await expect(
      createPayment(user.id, o.orderNo, new Date(), {
        newMerchantTradeNo: () => {
          calls++;
          return takenNo;
        },
      }),
    ).rejects.toThrow();
    expect(calls).toBe(3);
    expect(await paymentsOf(o.id)).toEqual([]);
  });
});

describe('登入與 CSRF', () => {
  it('不帶 token → 401 請先登入，沒有新增付款', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    await expectError(o.orderNo, 401, '請先登入', {});
    expect(await paymentsOf(o.id)).toEqual([]);
  });

  it('cookie 登入沒帶本站 Origin → 403 沒有權限，沒有新增付款', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    const cookie = await signToken(user);

    await expectError(o.orderNo, 403, '沒有權限', { cookie });
    await expectError(o.orderNo, 403, '沒有權限', { cookie, origin: 'https://evil.example' });
    expect(await paymentsOf(o.id)).toEqual([]);
  });

  it('cookie 登入、帶本站 Origin → 200', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    const res = await pay(o.orderNo, { cookie: await signToken(user), origin: SITE });
    await expectContract(res, 'post', PATH, 200);
    expect(await paymentsOf(o.id)).toHaveLength(1);
  });
});

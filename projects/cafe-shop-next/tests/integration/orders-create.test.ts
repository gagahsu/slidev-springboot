// POST /api/orders：下單（004 R1～R6、R10、R14；AC-01～AC-04、AC-06、AC-12～AC-15、AC-20；plan §3.1、§3.2、§3.6；005 plan §3.6）
// 直接呼叫 route 的 POST，不開伺服器；每個回應都用 expectContract 檢查符合 openapi.yaml。
// 預期訊息與金額直接寫規格的值，不引用常數。
// AC-03 的「讀明細」：GET /api/orders/{orderNo} 在 T6 才做，這裡直接讀資料庫裡的訂單明細。
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/orders/route';
import { signToken } from '@/lib/auth/token';
import { createOrder } from '@/lib/services/orders';
import { createPayment } from '@/lib/services/payment';
import { expectContract } from '../helpers/contract';
import { prisma, resetDb } from './helpers/db';
import { bearer } from './helpers/auth-fixtures';
import { cartRows, createCartItem, createCartProduct, createCartUser } from './helpers/cart-fixtures';
import { createTestOrder, findOrder, orderCount, stockOf } from './helpers/order-fixtures';
import type { AppResponse, OrderDetail } from '@/lib/types';

const SITE = 'http://localhost:3000';
const PATH = '/api/orders';

type User = Awaited<ReturnType<typeof createCartUser>>;
type Opts = { authorization?: string; cookie?: string; origin?: string; rawBody?: string };

const RECEIVER = {
  receiverName: '王小明',
  receiverPhone: '0912345678',
  receiverAddress: '台北市中正區忠孝西路一段 1 號',
  note: '請放管理室',
};

function post(body: unknown, { authorization, cookie, origin, rawBody }: Opts = {}) {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (authorization) headers.set('authorization', authorization);
  if (cookie) headers.set('cookie', `session=${cookie}`);
  if (origin) headers.set('origin', origin);
  return POST(new NextRequest(`${SITE}${PATH}`, { method: 'POST', headers, body: rawBody ?? JSON.stringify(body) }));
}

let user: User;

async function order(body: unknown = RECEIVER): Promise<OrderDetail> {
  const json = await expectContract<AppResponse<OrderDetail>>(await post(body, { authorization: await bearer(user) }), 'post', PATH, 200);
  return json.data!;
}

async function expectError(body: unknown, status: number, message: string, opts?: Opts) {
  const res = await post(body, opts ?? { authorization: await bearer(user) });
  const json = await expectContract(res, 'post', PATH, status);
  expect(json).toEqual({ code: status, message, data: null });
}

/** 台北時間的 yyMMdd */
function taipeiYyMmDd(d: Date): string {
  const [y, m, day] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(d)
    .split('-');
  return `${y.slice(2)}${m}${day}`;
}

beforeEach(async () => {
  await resetDb();
  user = await createCartUser();
});

describe('AC-01 購物車是空的', () => {
  it('AC-01 購物車是空的就下單 → 400 購物車是空的，不建立訂單', async () => {
    await expectError(RECEIVER, 400, '購物車是空的');
    expect(await orderCount()).toBe(0);
  });

  it('AC-01 別人的購物車有東西也不算：自己的是空的 → 400', async () => {
    const other = await createCartUser();
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: other.id, variantId: variants[0].id, quantity: 1 });

    await expectError(RECEIVER, 400, '購物車是空的');
    expect(await orderCount()).toBe(0);
    expect(await cartRows(other.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
    expect(await stockOf(variants[0].id)).toBe(10);
  });
});

describe('AC-02 金額、狀態、訂單編號', () => {
  it('AC-02 規格 450 元 × 2 → 小計 900、運費 80、總額 980，狀態 PENDING_PAYMENT', async () => {
    const { product, variants } = await createCartProduct({ name: '衣索比亞 耶加雪菲', variants: [{ name: '半磅 / 淺焙', price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });

    const before = new Date();
    const detail = await order();
    const after = new Date();

    expect(detail).toMatchObject({
      status: 'PENDING_PAYMENT',
      statusLabel: '待付款',
      itemsAmount: 900,
      shippingFee: 80,
      totalAmount: 980,
      receiverName: '王小明',
      receiverPhone: '0912345678',
      receiverAddress: '台北市中正區忠孝西路一段 1 號',
      note: '請放管理室',
      paidAt: null,
      cancelledAt: null,
      cancelReason: null,
      payments: null,
      warning: null,
    });
    // 005 R11：剛下單還沒有付款紀錄（toMatchObject 不會發現少欄位，所以另外斷言）
    expect(detail).toHaveProperty('lastPaymentStatus', null);
    expect(detail.items).toEqual([
      { productId: product.id, variantId: variants[0].id, productName: '衣索比亞 耶加雪菲', variantName: '半磅 / 淺焙', unitPrice: 450, quantity: 2, subtotal: 900 },
    ]);
    // 庫存扣掉 2
    expect(await stockOf(variants[0].id)).toBe(8);

    // 資料庫也是同樣的金額與狀態
    const saved = await findOrder(detail.orderNo);
    expect(saved).toMatchObject({ userId: user.id, status: 'PENDING_PAYMENT', itemsAmount: 900, shippingFee: 80, totalAmount: 980 });
    expect(await orderCount(user.id)).toBe(1);

    // createdAt 是台北本地時間（不帶時區）
    expect(detail.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
    expect([taipeiYyMmDd(before), taipeiYyMmDd(after)]).toContain(
      `${detail.createdAt.slice(2, 4)}${detail.createdAt.slice(5, 7)}${detail.createdAt.slice(8, 10)}`,
    );
  });

  it('AC-02 訂單編號：CS + 台北日期 yyMMdd + 6 碼', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });

    const before = new Date();
    const detail = await order();
    const after = new Date();

    expect(detail.orderNo).toMatch(/^CS\d{12}$/);
    expect([taipeiYyMmDd(before), taipeiYyMmDd(after)]).toContain(detail.orderNo.slice(2, 8));
  });

  it('AC-02 滿 1000 免運：500 × 2 → 運費 0、總額 1000', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 500, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });

    const detail = await order();
    expect(detail).toMatchObject({ itemsAmount: 1000, shippingFee: 0, totalAmount: 1000 });
  });

  it('AC-02 body 多送的金額、商品不採信（R1）：金額用資料庫的價格', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });

    const detail = await order({ ...RECEIVER, totalAmount: 1, items: [{ variantId: variants[0].id, quantity: 99, price: 1 }] });
    expect(detail).toMatchObject({ itemsAmount: 900, shippingFee: 80, totalAmount: 980 });
    expect(detail.items).toHaveLength(1);
    expect(detail.items[0]).toMatchObject({ unitPrice: 450, quantity: 2, subtotal: 900 });
  });

  it('AC-02 收件資料去掉前後空白後儲存；備註空白 → null', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });

    const detail = await order({ receiverName: '  王小明 ', receiverPhone: ' 0912345678 ', receiverAddress: ' 台北市 ', note: '   ' });
    expect(detail).toMatchObject({ receiverName: '王小明', receiverPhone: '0912345678', receiverAddress: '台北市', note: null });
    expect(await findOrder(detail.orderNo)).toMatchObject({ receiverName: '王小明', receiverAddress: '台北市', note: null });
  });

  it('AC-02 多項：明細照購物車的順序，金額是各項加總', async () => {
    const a = await createCartProduct({ name: '甲', variants: [{ name: '半磅', price: 300, stock: 10 }] });
    const b = await createCartProduct({ name: '乙', variants: [{ name: '一磅', price: 200, stock: 10 }] });
    // 先加乙再加甲
    await createCartItem({ userId: user.id, variantId: b.variants[0].id, quantity: 1, createdAt: new Date('2026-12-14T00:00:00Z') });
    await createCartItem({ userId: user.id, variantId: a.variants[0].id, quantity: 2, createdAt: new Date('2026-12-14T00:01:00Z') });

    const detail = await order();
    expect(detail.items.map((i) => [i.productName, i.variantName, i.unitPrice, i.quantity, i.subtotal])).toEqual([
      ['乙', '一磅', 200, 1, 200],
      ['甲', '半磅', 300, 2, 600],
    ]);
    expect(detail).toMatchObject({ itemsAmount: 800, shippingFee: 80, totalAmount: 880 });
    expect(await stockOf(a.variants[0].id)).toBe(8);
    expect(await stockOf(b.variants[0].id)).toBe(9);
  });
});

describe('AC-03 快照', () => {
  it('AC-03 下單後商品改名、規格改名、改價 → 訂單明細還是下單時的名稱與單價', async () => {
    const { product, variants } = await createCartProduct({ name: '衣索比亞 耶加雪菲', variants: [{ name: '半磅 / 淺焙', price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });
    const detail = await order();

    await prisma.product.update({ where: { id: product.id }, data: { name: '新名字' } });
    await prisma.productVariant.update({ where: { id: variants[0].id }, data: { name: '一磅', price: 999 } });

    const saved = await findOrder(detail.orderNo);
    expect(saved!.items.map((i) => ({ productName: i.productName, variantName: i.variantName, unitPrice: i.unitPrice, quantity: i.quantity, subtotal: i.subtotal }))).toEqual([
      { productName: '衣索比亞 耶加雪菲', variantName: '半磅 / 淺焙', unitPrice: 450, quantity: 2, subtotal: 900 },
    ]);
    expect(saved).toMatchObject({ itemsAmount: 900, shippingFee: 80, totalAmount: 980 });
  });
});

describe('AC-04 某一項庫存不足', () => {
  it('AC-04 購物車兩項，第二項庫存不夠 → 409；第一項庫存沒被扣；沒有訂單；購物車不變', async () => {
    const a = await createCartProduct({ name: '甲', variants: [{ name: '半磅', price: 300, stock: 10 }] });
    const b = await createCartProduct({ name: '乙', variants: [{ name: '一磅', price: 200, stock: 1 }] });
    await createCartItem({ userId: user.id, variantId: a.variants[0].id, quantity: 2 });
    await createCartItem({ userId: user.id, variantId: b.variants[0].id, quantity: 3 });
    const cartBefore = await cartRows(user.id);

    await expectError(RECEIVER, 409, '乙 一磅 庫存不足');
    expect(await stockOf(a.variants[0].id)).toBe(10);
    expect(await stockOf(b.variants[0].id)).toBe(1);
    expect(await orderCount()).toBe(0);
    expect(await cartRows(user.id)).toEqual(cartBefore);
  });
});

describe('接綠界測試環境的正式網站不開放結帳（004 R14、005 R15）', () => {
  // setup.ts 的 ECPAY_CASHIER_URL 是綠界測試環境（payment-stage），這裡只切 VERCEL_ENV；測完還原
  const saved = process.env.VERCEL_ENV;
  afterEach(() => {
    if (saved === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = saved;
  });

  it('004 AC-20 VERCEL_ENV=production + 綠界測試網址 → 503 線上購物即將開放；沒有訂單、庫存不變、購物車不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });
    const cartBefore = await cartRows(user.id);
    process.env.VERCEL_ENV = 'production';

    await expectError(RECEIVER, 503, '線上購物即將開放');
    expect(await orderCount()).toBe(0);
    expect(await stockOf(variants[0].id)).toBe(10);
    expect(await cartRows(user.id)).toEqual(cartBefore);
  });

  it('004 AC-20 關閉時在讀 body 之前就擋：body 不是 JSON 也回 503（不是 400）', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    process.env.VERCEL_ENV = 'production';

    await expectError(null, 503, '線上購物即將開放', { authorization: await bearer(user), rawBody: '{not json' });
    expect(await orderCount()).toBe(0);
  });

  it('004 R14 VERCEL_ENV=preview → 照常下單 200', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    process.env.VERCEL_ENV = 'preview';

    await order();
    expect(await orderCount()).toBe(1);
  });
});

describe('AC-06 下單成功清空購物車', () => {
  it('AC-06 下單成功 → 這位會員的購物車清空，別人的不動', async () => {
    const other = await createCartUser();
    const a = await createCartProduct({ variants: [{ price: 300, stock: 10 }] });
    const b = await createCartProduct({ variants: [{ price: 200, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: a.variants[0].id, quantity: 1 });
    await createCartItem({ userId: user.id, variantId: b.variants[0].id, quantity: 2 });
    await createCartItem({ userId: other.id, variantId: a.variants[0].id, quantity: 4 });

    await order();
    expect(await cartRows(user.id)).toEqual([]);
    expect(await cartRows(other.id)).toEqual([{ variantId: a.variants[0].id, quantity: 4 }]);
  });
});

describe('AC-12、AC-15 收件資料', () => {
  async function withCart() {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    return variants[0].id;
  }

  async function expectRejected(body: unknown, message: string) {
    const variantId = await withCart();
    await expectError(body, 400, message);
    expect(await orderCount()).toBe(0);
    expect(await stockOf(variantId)).toBe(10);
    expect(await cartRows(user.id)).toEqual([{ variantId, quantity: 1 }]);
  }

  it('AC-12 收件手機 0212345678 → 400 手機格式不正確，不建立訂單', async () => {
    await expectRejected({ ...RECEIVER, receiverPhone: '0212345678' }, '手機格式不正確');
  });

  it('AC-15 姓名只有空格 → 400 請填寫收件人姓名，不建立訂單', async () => {
    await expectRejected({ ...RECEIVER, receiverName: '   ' }, '請填寫收件人姓名');
  });

  it('AC-15 地址 201 字 → 400 收件地址最多 200 字，不建立訂單', async () => {
    await expectRejected({ ...RECEIVER, receiverAddress: '路'.repeat(201) }, '收件地址最多 200 字');
  });

  it('AC-15 姓名 21 字 → 400 收件人姓名最多 20 字', async () => {
    await expectRejected({ ...RECEIVER, receiverName: '王'.repeat(21) }, '收件人姓名最多 20 字');
  });

  it('AC-15 地址空白 → 400 請填寫收件地址', async () => {
    await expectRejected({ ...RECEIVER, receiverAddress: '  ' }, '請填寫收件地址');
  });

  it('AC-15 備註 201 字 → 400 備註最多 200 字', async () => {
    await expectRejected({ ...RECEIVER, note: '備'.repeat(201) }, '備註最多 200 字');
  });

  it('AC-15 body 不是 JSON → 400 資料格式不正確', async () => {
    const variantId = await withCart();
    await expectError(undefined, 400, '資料格式不正確', { authorization: await bearer(user), rawBody: '{not json' });
    expect(await orderCount()).toBe(0);
    expect(await stockOf(variantId)).toBe(10);
  });

  it.each([
    ['姓名', { receiverName: '王\u0000小明' }],
    ['地址', { receiverAddress: '台北市\u0000中正區' }],
    ['備註', { note: '放管理室\u0000' }],
  ])('AC-15 %s含 NUL 字元 → 400 資料格式不正確（不是 500），不建立訂單、庫存與購物車不變', async (_, patch) => {
    await expectRejected({ ...RECEIVER, ...patch }, '資料格式不正確');
  });

  it('AC-15 姓名、地址各 20、200 個 emoji → 通過（emoji 算 1 字）', async () => {
    await withCart();
    const detail = await order({ ...RECEIVER, receiverName: '😀'.repeat(20), receiverAddress: '🏠'.repeat(200) });
    expect(detail.receiverName).toBe('😀'.repeat(20));
    expect(await orderCount()).toBe(1);
  });
});

describe('AC-13 下架、規格已刪除', () => {
  it('AC-13 購物車裡某項商品已下架 → 400 <商品名稱> 已下架，請從購物車移除；沒有訂單、沒扣庫存、購物車不變', async () => {
    const a = await createCartProduct({ name: '甲', variants: [{ price: 300, stock: 10 }] });
    const b = await createCartProduct({ name: '乙', status: 'OFF_SHELF', variants: [{ price: 200, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: a.variants[0].id, quantity: 1 });
    await createCartItem({ userId: user.id, variantId: b.variants[0].id, quantity: 1 });
    const cartBefore = await cartRows(user.id);

    await expectError(RECEIVER, 400, '乙 已下架，請從購物車移除');
    expect(await orderCount()).toBe(0);
    expect(await stockOf(a.variants[0].id)).toBe(10);
    expect(await stockOf(b.variants[0].id)).toBe(10);
    expect(await cartRows(user.id)).toEqual(cartBefore);
  });

  it('AC-13 購物車裡某個規格已被刪除 → 400 <商品名稱> 已下架，請從購物車移除；沒有訂單、沒扣庫存、購物車不變', async () => {
    const a = await createCartProduct({ name: '甲', variants: [{ price: 300, stock: 10 }] });
    const b = await createCartProduct({ name: '乙', variants: [{ name: '半磅', price: 200, stock: 10 }, { name: '一磅', price: 380, stock: 10, deleted: true }] });
    await createCartItem({ userId: user.id, variantId: a.variants[0].id, quantity: 1 });
    await createCartItem({ userId: user.id, variantId: b.variants[1].id, quantity: 1 });
    const cartBefore = await cartRows(user.id);

    await expectError(RECEIVER, 400, '乙 已下架，請從購物車移除');
    expect(await orderCount()).toBe(0);
    expect(await stockOf(a.variants[0].id)).toBe(10);
    expect(await stockOf(b.variants[1].id)).toBe(10);
    expect(await cartRows(user.id)).toEqual(cartBefore);
  });

  it('AC-13 下架和庫存不足同時有 → 先報下架', async () => {
    const a = await createCartProduct({ name: '甲', variants: [{ name: '半磅', price: 300, stock: 1 }] });
    const b = await createCartProduct({ name: '乙', status: 'OFF_SHELF', variants: [{ price: 200, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: a.variants[0].id, quantity: 5 });
    await createCartItem({ userId: user.id, variantId: b.variants[0].id, quantity: 1 });

    await expectError(RECEIVER, 400, '乙 已下架，請從購物車移除');
    expect(await stockOf(a.variants[0].id)).toBe(1);
  });

  it('AC-13 有兩項下架 → 只報購物車順序的第一項', async () => {
    const a = await createCartProduct({ name: '甲', status: 'OFF_SHELF', variants: [{ price: 300, stock: 10 }] });
    const b = await createCartProduct({ name: '乙', status: 'OFF_SHELF', variants: [{ price: 200, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: b.variants[0].id, quantity: 1, createdAt: new Date('2026-12-14T00:00:00Z') });
    await createCartItem({ userId: user.id, variantId: a.variants[0].id, quantity: 1, createdAt: new Date('2026-12-14T00:01:00Z') });

    await expectError(RECEIVER, 400, '乙 已下架，請從購物車移除');
  });
});

describe('AC-14 兩項都不足', () => {
  it('AC-14 購物車有兩項庫存都不足 → 409，訊息只有其中一項（依 variantId 第一個）', async () => {
    const a = await createCartProduct({ name: '甲', variants: [{ name: '半磅', price: 300, stock: 1 }] });
    const b = await createCartProduct({ name: '乙', variants: [{ name: '一磅', price: 200, stock: 1 }] });
    // 購物車順序：乙在前，但甲的 variantId 比較小
    await createCartItem({ userId: user.id, variantId: b.variants[0].id, quantity: 2, createdAt: new Date('2026-12-14T00:00:00Z') });
    await createCartItem({ userId: user.id, variantId: a.variants[0].id, quantity: 2, createdAt: new Date('2026-12-14T00:01:00Z') });
    expect(a.variants[0].id).toBeLessThan(b.variants[0].id);

    await expectError(RECEIVER, 409, '甲 半磅 庫存不足');
    expect(await stockOf(a.variants[0].id)).toBe(1);
    expect(await stockOf(b.variants[0].id)).toBe(1);
    expect(await orderCount()).toBe(0);
  });
});

describe('訂單編號撞號（R10、plan §3.2）', () => {
  it('撞號兩次後成功：第三個編號成立，庫存只扣一次，購物車清空', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    const other = await createCartUser();
    const taken = await createTestOrder({ userId: other.id, items: [{ variantId: variants[0].id, quantity: 1 }], orderNo: 'CS261215000001' });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });

    const numbers = [taken.orderNo, taken.orderNo, 'CS261215000002'];
    let calls = 0;
    const detail = await createOrder(
      user.id,
      { receiverName: '王小明', receiverPhone: '0912345678', receiverAddress: '台北市', note: null },
      { newOrderNo: () => numbers[calls++] },
    );

    expect(calls).toBe(3);
    expect(detail.orderNo).toBe('CS261215000002');
    expect(await stockOf(variants[0].id)).toBe(8);
    expect(await orderCount(user.id)).toBe(1);
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('撞號三次 → 失敗（500），庫存不變、購物車不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    const other = await createCartUser();
    const taken = await createTestOrder({ userId: other.id, items: [{ variantId: variants[0].id, quantity: 1 }], orderNo: 'CS261215000001' });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });

    let calls = 0;
    await expect(
      createOrder(
        user.id,
        { receiverName: '王小明', receiverPhone: '0912345678', receiverAddress: '台北市', note: null },
        {
          newOrderNo: () => {
            calls++;
            return taken.orderNo;
          },
        },
      ),
    ).rejects.toThrow();
    expect(calls).toBe(3);
    expect(await stockOf(variants[0].id)).toBe(10);
    expect(await orderCount(user.id)).toBe(0);
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 2 }]);
  });
});

describe('登入與 CSRF', () => {
  it('不帶 token → 401 請先登入', async () => {
    await expectError(RECEIVER, 401, '請先登入', {});
  });

  it('cookie 登入沒帶本站 Origin → 403 沒有權限，沒有訂單、購物車不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    const cookie = await signToken(user);

    await expectError(RECEIVER, 403, '沒有權限', { cookie });
    await expectError(RECEIVER, 403, '沒有權限', { cookie, origin: 'https://evil.example' });
    expect(await orderCount()).toBe(0);
    expect(await stockOf(variants[0].id)).toBe(10);
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
  });

  it('cookie 登入、帶本站 Origin → 200', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });

    const res = await post(RECEIVER, { cookie: await signToken(user), origin: SITE });
    await expectContract(res, 'post', PATH, 200);
    expect(await orderCount(user.id)).toBe(1);
  });
});

// ── v2.0 到店自取（004 v2.2 R2、R15、收件資料；AC-21～AC-25、AC-32；plan §8.5；tasks T15）──
// 預期值直接寫規格的值。宅配的舊測試照舊不帶 fulfillmentMethod（上面的 describe 都不動）。
describe('到店自取：下單（v2.0）', () => {
  const PICKUP = { receiverName: '王小明', receiverPhone: '0912345678', note: '請先磨好', fulfillmentMethod: 'PICKUP' };

  async function withCart(price = 450, quantity = 2) {
    const { variants } = await createCartProduct({ variants: [{ price, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity });
    return variants[0].id;
  }

  async function expectRejected(body: unknown, message: string) {
    const variantId = await withCart();
    await expectError(body, 400, message);
    expect(await orderCount()).toBe(0);
    expect(await stockOf(variantId)).toBe(10);
    expect(await cartRows(user.id)).toEqual([{ variantId, quantity: 2 }]);
  }

  it('AC-21 自取 450 × 2 → 小計 900、運費 0、總額 900，PENDING_PAYMENT，fulfillmentMethod PICKUP、receiverAddress ""', async () => {
    const variantId = await withCart();

    const detail = await order(PICKUP);

    expect(detail).toMatchObject({
      status: 'PENDING_PAYMENT',
      itemsAmount: 900,
      shippingFee: 0,
      totalAmount: 900,
      fulfillmentMethod: 'PICKUP',
      receiverAddress: '',
      receiverName: '王小明',
      receiverPhone: '0912345678',
      note: '請先磨好',
    });
    const saved = await findOrder(detail.orderNo);
    expect(saved).toMatchObject({ fulfillmentMethod: 'PICKUP', receiverAddress: '', itemsAmount: 900, shippingFee: 0, totalAmount: 900 });
    // 庫存照樣扣、購物車照樣清空（R4、R6 跟宅配一樣）
    expect(await stockOf(variantId)).toBe(8);
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('AC-21 自取小計 999 → 運費 0、總額 999（宅配這個金額要 80）', async () => {
    await withCart(999, 1);
    const detail = await order(PICKUP);
    expect(detail).toMatchObject({ itemsAmount: 999, shippingFee: 0, totalAmount: 999, fulfillmentMethod: 'PICKUP' });
  });

  it.each([
    ['不帶 fulfillmentMethod', RECEIVER],
    ['帶 DELIVERY', { ...RECEIVER, fulfillmentMethod: 'DELIVERY' }],
  ])('AC-22 %s，450 × 2 → 小計 900、運費 80、總額 980，fulfillmentMethod DELIVERY', async (_, body) => {
    await withCart();
    const detail = await order(body);
    expect(detail).toMatchObject({
      itemsAmount: 900,
      shippingFee: 80,
      totalAmount: 980,
      fulfillmentMethod: 'DELIVERY',
      receiverAddress: '台北市中正區忠孝西路一段 1 號',
    });
    expect(await findOrder(detail.orderNo)).toMatchObject({ fulfillmentMethod: 'DELIVERY', receiverAddress: '台北市中正區忠孝西路一段 1 號' });
  });

  it.each([
    ['不帶地址', {}],
    ['地址空字串', { receiverAddress: '' }],
    ['一般地址', { receiverAddress: '台北市中正區某路 1 號' }],
    ['地址 201 字', { receiverAddress: '路'.repeat(201) }],
  ])('AC-23 自取、%s → 成功，明細和資料庫的地址都是 ""', async (_, patch) => {
    await withCart();
    const detail = await order({ ...PICKUP, ...patch });
    expect(detail.receiverAddress).toBe('');
    expect(await findOrder(detail.orderNo)).toMatchObject({ fulfillmentMethod: 'PICKUP', receiverAddress: '' });
  });

  it('AC-32 自取、地址 "a\\u0000b" → 成功，地址存 ""（不是 500）', async () => {
    await withCart();
    const detail = await order({ ...PICKUP, receiverAddress: 'a\u0000b' });
    expect(detail.receiverAddress).toBe('');
    expect(await findOrder(detail.orderNo)).toMatchObject({ fulfillmentMethod: 'PICKUP', receiverAddress: '' });
  });

  it.each([
    ['地址沒帶', { receiverName: '王小明', receiverPhone: '0912345678', fulfillmentMethod: 'DELIVERY' }],
    ['地址只有空白', { ...RECEIVER, receiverAddress: '   ', fulfillmentMethod: 'DELIVERY' }],
  ])('AC-24 DELIVERY、%s → 400 請填寫收件地址；沒有訂單、庫存與購物車不變', async (_, body) => {
    await expectRejected(body, '請填寫收件地址');
  });

  it.each([['STORE'], ['pickup'], [null], [1]])(
    'AC-25 fulfillmentMethod %j → 400 資料格式不正確；沒有訂單、庫存與購物車不變',
    async (method) => {
      await expectRejected({ ...RECEIVER, fulfillmentMethod: method }, '資料格式不正確');
    },
  );

  it.each([
    ['123', 123],
    ['null', null],
    ['{}', {}],
  ])('AC-32 自取、地址是 %s → 400 資料格式不正確；沒有訂單、庫存與購物車不變', async (_, address) => {
    await expectRejected({ ...PICKUP, receiverAddress: address }, '資料格式不正確');
  });

  it('AC-32 自取、姓名沒填、地址 123 → 400 請填寫收件人姓名（姓名在地址前面檢查）', async () => {
    await expectRejected({ receiverPhone: '0912345678', receiverAddress: 123, fulfillmentMethod: 'PICKUP' }, '請填寫收件人姓名');
  });

  it('AC-21 自取下單後用 005 的 createPayment 建付款 → 付款金額 900（ADR-003：005 不用改）', async () => {
    await withCart();
    const detail = await order(PICKUP);

    const data = await createPayment(user.id, detail.orderNo, new Date());

    expect(data.fields.TotalAmount).toBe('900');
    const saved = await findOrder(detail.orderNo);
    const payments = await prisma.payment.findMany({ where: { orderId: saved!.id } });
    expect(payments.map((p) => p.amount)).toEqual([900]);
  });
});

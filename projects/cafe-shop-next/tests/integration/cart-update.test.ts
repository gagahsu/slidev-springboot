// PUT、DELETE /api/cart/items/{variantId}（003 R2～R4、R11；AC-12、AC-13、AC-16、AC-19；plan §3.1、§3.4、§3.6）
// 直接呼叫 route 的 PUT／DELETE，不開伺服器；每個回應都用 expectContract 檢查符合 openapi.yaml。
// 預期訊息與金額直接寫規格的值，不引用常數。
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { DELETE, PUT } from '@/app/api/cart/items/[variantId]/route';
import { signToken } from '@/lib/auth/token';
import { expectContract } from '../helpers/contract';
import { prisma, resetDb } from './helpers/db';
import { bearer } from './helpers/auth-fixtures';
import { cartRows, createCartItem, createCartProduct, createCartUser } from './helpers/cart-fixtures';
import type { AppResponse, Cart } from '@/lib/types';

const SITE = 'http://localhost:3000';
const PATH = '/api/cart/items/{variantId}';

type User = Awaited<ReturnType<typeof createCartUser>>;
type Opts = { authorization?: string; cookie?: string; origin?: string; rawBody?: string };

function request(method: 'PUT' | 'DELETE', variantId: string | number, body: unknown, { authorization, cookie, origin, rawBody }: Opts) {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (authorization) headers.set('authorization', authorization);
  if (cookie) headers.set('cookie', `session=${cookie}`);
  if (origin) headers.set('origin', origin);
  const init: ConstructorParameters<typeof NextRequest>[1] = { method, headers };
  if (method === 'PUT') init.body = rawBody ?? JSON.stringify(body);
  const req = new NextRequest(`${SITE}/api/cart/items/${variantId}`, init);
  const ctx = { params: Promise.resolve({ variantId: String(variantId) }) };
  return method === 'PUT' ? PUT(req, ctx) : DELETE(req, ctx);
}

let user: User;

async function auth(): Promise<Opts> {
  return { authorization: await bearer(user) };
}

async function put(variantId: string | number, body: unknown): Promise<Cart> {
  const json = await expectContract<AppResponse<Cart>>(await request('PUT', variantId, body, await auth()), 'put', PATH, 200);
  return json.data!;
}

async function del(variantId: string | number): Promise<Cart> {
  const json = await expectContract<AppResponse<Cart>>(await request('DELETE', variantId, undefined, await auth()), 'delete', PATH, 200);
  return json.data!;
}

async function expectPutError(variantId: string | number, body: unknown, status: number, message: string, opts?: Opts) {
  const res = await request('PUT', variantId, body, opts ?? (await auth()));
  const json = await expectContract(res, 'put', PATH, status);
  expect(json).toEqual({ code: status, message, data: null });
}

async function expectDeleteError(variantId: string | number, status: number, message: string, opts?: Opts) {
  const res = await request('DELETE', variantId, undefined, opts ?? (await auth()));
  const json = await expectContract(res, 'delete', PATH, status);
  expect(json).toEqual({ code: status, message, data: null });
}

beforeEach(async () => {
  await resetDb();
  user = await createCartUser();
});

describe('AC-13 改數量（R2、R3）', () => {
  it('AC-13 改成 3 → 200，數量 3、金額跟著變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 20 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });

    const cart = await put(variants[0].id, { quantity: 3 });
    expect(cart.items[0]).toMatchObject({ variantId: variants[0].id, quantity: 3, subtotal: 1350, available: true });
    expect(cart).toMatchObject({ itemsAmount: 1350, shippingFee: 0, totalAmount: 1350 });
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 3 }]);
  });

  it('AC-13 PUT 數量 11 → 400 每個規格最多 10 件，數量不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 50 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });

    await expectPutError(variants[0].id, { quantity: 11 }, 400, '每個規格最多 10 件');
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 2 }]);
  });

  it('AC-13 PUT 數量 0 → 400 數量至少 1', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 50 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });
    await expectPutError(variants[0].id, { quantity: 0 }, 400, '數量至少 1');
  });

  it('AC-13 PUT 超過庫存（庫存 3 改 4）→ 409 庫存不足，剩 3 件，數量不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 3 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });

    await expectPutError(variants[0].id, { quantity: 4 }, 409, '庫存不足，剩 3 件');
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
  });

  it('AC-13 PUT 售完的規格（庫存 0）→ 409 這個規格已售完，數量不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 0 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });

    await expectPutError(variants[0].id, { quantity: 1 }, 409, '這個規格已售完');
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
  });

  it('AC-13 PUT 不在購物車的規格 → 404 購物車裡沒有這個商品，購物車沒有多一行', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await expectPutError(variants[0].id, { quantity: 1 }, 404, '購物車裡沒有這個商品');
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('AC-13 PUT 別的會員購物車裡的規格 → 404 購物車裡沒有這個商品，別人的不變', async () => {
    const other = await createCartUser();
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: other.id, variantId: variants[0].id, quantity: 4 });

    await expectPutError(variants[0].id, { quantity: 1 }, 404, '購物車裡沒有這個商品');
    expect(await cartRows(other.id)).toEqual([{ variantId: variants[0].id, quantity: 4 }]);
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('AC-13 PUT 規格已刪除 → 404 找不到這個規格，數量不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    await prisma.productVariant.update({ where: { id: variants[0].id }, data: { deletedAt: new Date() } });

    await expectPutError(variants[0].id, { quantity: 2 }, 404, '找不到這個規格');
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
  });
});

describe('AC-16 已下架商品不能改數量（R4）', () => {
  it('AC-16 購物車有 × 1，商品之後下架；PUT 數量 2 → 400 這個商品已下架，數量還是 1', async () => {
    const { product, variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    await prisma.product.update({ where: { id: product.id }, data: { status: 'OFF_SHELF' } });

    await expectPutError(variants[0].id, { quantity: 2 }, 400, '這個商品已下架');
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
  });

  it('AC-16 已下架的行可以刪除 → 200，購物車沒有這一行', async () => {
    const { product, variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    await prisma.product.update({ where: { id: product.id }, data: { status: 'OFF_SHELF' } });

    const cart = await del(variants[0].id);
    expect(cart.items).toEqual([]);
    expect(await cartRows(user.id)).toEqual([]);
  });
});

describe('AC-19 庫存不足的行改到庫存以內（R11）', () => {
  it('AC-19 數量 3、庫存剩 2 → 改成 2 → 200，變回 available: true 且算進金額', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 300, stock: 2 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 3 });

    const cart = await put(variants[0].id, { quantity: 2 });
    expect(cart.items[0]).toMatchObject({ quantity: 2, stock: 2, subtotal: 600, available: true });
    expect(cart).toMatchObject({ itemsAmount: 600, shippingFee: 80, totalAmount: 680, freeShippingGap: 400 });
  });
});

describe('刪除', () => {
  it('AC-13 DELETE 在購物車的行 → 200，只刪這一行，回傳剩下的購物車', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }, { price: 300, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    await createCartItem({ userId: user.id, variantId: variants[1].id, quantity: 2 });

    const cart = await del(variants[0].id);
    expect(cart.items.map((i) => i.variantId)).toEqual([variants[1].id]);
    expect(cart).toMatchObject({ itemsAmount: 600, shippingFee: 80, totalAmount: 680 });
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[1].id, quantity: 2 }]);
  });

  it('AC-13 DELETE 不在購物車也 200', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    expect((await del(variants[0].id)).items).toEqual([]);
    expect((await del(999999)).items).toEqual([]);
  });

  it('AC-13 DELETE 不會刪到別的會員的行', async () => {
    const other = await createCartUser();
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: other.id, variantId: variants[0].id, quantity: 4 });

    await del(variants[0].id);
    expect(await cartRows(other.id)).toEqual([{ variantId: variants[0].id, quantity: 4 }]);
  });
});

describe('AC-13 請求格式（plan §3.6）', () => {
  for (const bad of ['abc', '0', '-1', '1.5', '2147483648']) {
    it(`AC-13 PUT／DELETE variantId=${bad} → 404 找不到這個規格`, async () => {
      await expectPutError(bad, { quantity: 1 }, 404, '找不到這個規格');
      await expectDeleteError(bad, 404, '找不到這個規格');
    });
  }

  it('AC-13 quantity 2.5 → 400 資料格式不正確，數量不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });

    await expectPutError(variants[0].id, { quantity: 2.5 }, 400, '資料格式不正確');
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
  });

  it('AC-13 沒給 quantity → 400 資料格式不正確', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    await expectPutError(variants[0].id, {}, 400, '資料格式不正確');
  });

  it('AC-13 body 不是 JSON → 400 資料格式不正確', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    await expectPutError(variants[0].id, undefined, 400, '資料格式不正確', { ...(await auth()), rawBody: '{not json' });
  });
});

describe('AC-12 沒登入、CSRF', () => {
  it('AC-12 不帶 token → PUT／DELETE 401 請先登入，購物車不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });

    await expectPutError(variants[0].id, { quantity: 2 }, 401, '請先登入', {});
    await expectDeleteError(variants[0].id, 401, '請先登入', {});
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
  });

  it('AC-12 cookie 登入沒帶本站 Origin → PUT／DELETE 403 沒有權限，購物車不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    const cookie = await signToken(user);

    await expectPutError(variants[0].id, { quantity: 2 }, 403, '沒有權限', { cookie });
    await expectPutError(variants[0].id, { quantity: 2 }, 403, '沒有權限', { cookie, origin: 'https://evil.example' });
    await expectDeleteError(variants[0].id, 403, '沒有權限', { cookie });
    await expectDeleteError(variants[0].id, 403, '沒有權限', { cookie, origin: 'https://evil.example' });
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
  });

  it('AC-12 cookie 登入、帶本站 Origin → PUT／DELETE 200', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });
    const cookie = await signToken(user);

    await expectContract(await request('PUT', variants[0].id, { quantity: 2 }, { cookie, origin: SITE }), 'put', PATH, 200);
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 2 }]);
    await expectContract(await request('DELETE', variants[0].id, undefined, { cookie, origin: SITE }), 'delete', PATH, 200);
    expect(await cartRows(user.id)).toEqual([]);
  });
});

// POST /api/cart/merge（003 R7；AC-09～AC-12、AC-18、AC-20；plan §3.3、§3.4、§3.6）
// 直接呼叫 route 的 POST，不開伺服器；每個回應都用 expectContract 檢查符合 openapi.yaml。
// 預期訊息與數量直接寫規格的值，不引用常數。
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/cart/merge/route';
import { signToken } from '@/lib/auth/token';
import { expectContract } from '../helpers/contract';
import { prisma, resetDb } from './helpers/db';
import { bearer } from './helpers/auth-fixtures';
import { cartRows, createCartItem, createCartProduct, createCartUser } from './helpers/cart-fixtures';
import type { AppResponse, Cart } from '@/lib/types';

const SITE = 'http://localhost:3000';
const PATH = '/api/cart/merge';

type User = Awaited<ReturnType<typeof createCartUser>>;
type Opts = { authorization?: string; cookie?: string; origin?: string; rawBody?: string };

function post(body: unknown, { authorization, cookie, origin, rawBody }: Opts = {}) {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (authorization) headers.set('authorization', authorization);
  if (cookie) headers.set('cookie', `session=${cookie}`);
  if (origin) headers.set('origin', origin);
  return POST(new NextRequest(`${SITE}${PATH}`, { method: 'POST', headers, body: rawBody ?? JSON.stringify(body) }));
}

let user: User;

async function merge(items: unknown[]): Promise<Cart> {
  const json = await expectContract<AppResponse<Cart>>(await post({ items }, { authorization: await bearer(user) }), 'post', PATH, 200);
  return json.data!;
}

async function expectError(body: unknown, status: number, message: string, opts?: Opts) {
  const res = await post(body, opts ?? { authorization: await bearer(user) });
  const json = await expectContract(res, 'post', PATH, status);
  expect(json).toEqual({ code: status, message, data: null });
}

/** 一個規格；回傳它的 id */
async function variant(input: { price?: number; stock: number; status?: 'ON_SALE' | 'OFF_SHELF' }): Promise<number> {
  const { variants } = await createCartProduct({ status: input.status, variants: [{ price: input.price ?? 300, stock: input.stock }] });
  return variants[0].id;
}

/** 一個已刪除的規格（同商品另有一個正常的規格）；回傳已刪除那個的 id */
async function deletedVariant(): Promise<number> {
  const { variants } = await createCartProduct({ variants: [{ price: 300, stock: 10 }, { price: 300, stock: 10, deleted: true }] });
  return variants.find((v) => v.deletedAt !== null)!.id;
}

beforeEach(async () => {
  await resetDb();
  user = await createCartUser();
});

describe('AC-09、AC-10、AC-18 相加與調整（R7）', () => {
  it('AC-09 瀏覽器 × 3，資料庫已有 × 2 → 數量 5', async () => {
    const v = await variant({ price: 450, stock: 50 });
    await createCartItem({ userId: user.id, variantId: v, quantity: 2 });

    const cart = await merge([{ variantId: v, quantity: 3 }]);
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({ variantId: v, quantity: 5, price: 450, subtotal: 2250, available: true });
    expect(await cartRows(user.id)).toEqual([{ variantId: v, quantity: 5 }]);
  });

  it('AC-09 資料庫沒有的規格 → 新增一行；body 多帶的價格不採信', async () => {
    const v = await variant({ price: 450, stock: 50 });
    const cart = await merge([{ variantId: v, quantity: 2, price: 1 }]);
    expect(cart.items[0]).toMatchObject({ variantId: v, quantity: 2, price: 450, subtotal: 900 });
    expect(cart.itemsAmount).toBe(900);
    expect(await cartRows(user.id)).toEqual([{ variantId: v, quantity: 2 }]);
  });

  it('AC-10 資料庫 × 7 + 瀏覽器 × 6（庫存 50）→ 10；另一規格瀏覽器 × 6（庫存 4）→ 4，不報錯', async () => {
    const a = await variant({ stock: 50 });
    const b = await variant({ stock: 4 });
    await createCartItem({ userId: user.id, variantId: a, quantity: 7 });

    const cart = await merge([
      { variantId: a, quantity: 6 },
      { variantId: b, quantity: 6 },
    ]);
    expect(cart.items.map((i) => [i.variantId, i.quantity])).toEqual([
      [a, 10],
      [b, 4],
    ]);
    expect(await cartRows(user.id)).toEqual([
      { variantId: a, quantity: 10 },
      { variantId: b, quantity: 4 },
    ]);
  });

  it('AC-18 資料庫 × 7，之後庫存變成 4；瀏覽器 × 1 → 4，不報錯', async () => {
    const v = await variant({ stock: 50 });
    await createCartItem({ userId: user.id, variantId: v, quantity: 7 });
    await prisma.productVariant.update({ where: { id: v }, data: { stock: 4 } });

    const cart = await merge([{ variantId: v, quantity: 1 }]);
    expect(cart.items[0]).toMatchObject({ variantId: v, quantity: 4, available: true });
    expect(await cartRows(user.id)).toEqual([{ variantId: v, quantity: 4 }]);
  });

  it('AC-10 同一個 variantId 出現兩次先相加：資料庫 × 1 + 瀏覽器 3、4 → 8', async () => {
    const v = await variant({ stock: 50 });
    await createCartItem({ userId: user.id, variantId: v, quantity: 1 });

    await merge([
      { variantId: v, quantity: 3 },
      { variantId: v, quantity: 4 },
    ]);
    expect(await cartRows(user.id)).toEqual([{ variantId: v, quantity: 8 }]);
  });

  it('AC-10 數量 15 當 10（庫存 50、資料庫沒有）→ 10', async () => {
    const v = await variant({ stock: 50 });
    await merge([{ variantId: v, quantity: 15 }]);
    expect(await cartRows(user.id)).toEqual([{ variantId: v, quantity: 10 }]);
  });
});

describe('AC-11 略過不能賣的（R7）', () => {
  it('AC-11 瀏覽器裡有下架、售完、不存在、已刪除的規格 → 都略過，購物車沒有多任何一行', async () => {
    const offShelf = await variant({ stock: 10, status: 'OFF_SHELF' });
    const soldOut = await variant({ stock: 0 });
    const deleted = await deletedVariant();
    const ok = await variant({ stock: 10 });

    const cart = await merge([
      { variantId: offShelf, quantity: 1 },
      { variantId: soldOut, quantity: 1 },
      { variantId: 999999, quantity: 1 },
      { variantId: deleted, quantity: 1 },
      { variantId: ok, quantity: 2 },
    ]);
    expect(cart.items.map((i) => i.variantId)).toEqual([ok]);
    expect(await cartRows(user.id)).toEqual([{ variantId: ok, quantity: 2 }]);
  });

  it('AC-11 不能賣的規格資料庫原本已經有一行 → 那一行不動', async () => {
    const offShelf = await variant({ stock: 10, status: 'OFF_SHELF' });
    const soldOut = await variant({ stock: 0 });
    const deleted = await deletedVariant();
    await createCartItem({ userId: user.id, variantId: offShelf, quantity: 2 });
    await createCartItem({ userId: user.id, variantId: soldOut, quantity: 3 });
    await createCartItem({ userId: user.id, variantId: deleted, quantity: 4 });

    const cart = await merge([
      { variantId: offShelf, quantity: 1 },
      { variantId: soldOut, quantity: 1 },
      { variantId: deleted, quantity: 1 },
    ]);
    expect(cart.items.map((i) => [i.variantId, i.quantity, i.available])).toEqual([
      [offShelf, 2, false],
      [soldOut, 3, false],
      [deleted, 4, false],
    ]);
    expect(await cartRows(user.id)).toEqual([
      { variantId: offShelf, quantity: 2 },
      { variantId: soldOut, quantity: 3 },
      { variantId: deleted, quantity: 4 },
    ]);
  });

  it('AC-11 個別格式不對的行略過，其他照常合併', async () => {
    const v = await variant({ stock: 50 });
    const w = await variant({ stock: 50 });
    await createCartItem({ userId: user.id, variantId: w, quantity: 1 });

    const cart = await merge([
      null,
      'abc',
      {},
      { variantId: 'abc', quantity: 1 },
      { variantId: v, quantity: 2.5 },
      { variantId: v, quantity: 0 },
      { variantId: v, quantity: -1 },
      { variantId: v },
      { variantId: w, quantity: '3' },
      { variantId: 0, quantity: 1 },
      { variantId: 2147483648, quantity: 1 },
      { variantId: v, quantity: 2 },
    ]);
    expect(cart.items.map((i) => [i.variantId, i.quantity])).toEqual([
      [w, 1],
      [v, 2],
    ]);
    expect(await cartRows(user.id)).toEqual([
      { variantId: w, quantity: 1 },
      { variantId: v, quantity: 2 },
    ]);
  });

  it('AC-09 空的 items → 回原本的購物車', async () => {
    const v = await variant({ price: 450, stock: 50 });
    await createCartItem({ userId: user.id, variantId: v, quantity: 2 });

    const cart = await merge([]);
    expect(cart.items.map((i) => [i.variantId, i.quantity])).toEqual([[v, 2]]);
    expect(cart.itemsAmount).toBe(900);
    expect(await cartRows(user.id)).toEqual([{ variantId: v, quantity: 2 }]);
  });

  it('AC-09 只改到自己的購物車：別的會員同一個規格不受影響', async () => {
    const other = await createCartUser();
    const v = await variant({ stock: 50 });
    await createCartItem({ userId: other.id, variantId: v, quantity: 4 });

    await merge([{ variantId: v, quantity: 2 }]);
    expect(await cartRows(user.id)).toEqual([{ variantId: v, quantity: 2 }]);
    expect(await cartRows(other.id)).toEqual([{ variantId: v, quantity: 4 }]);
  });
});

describe('AC-20 整包格式不對（R7、plan §3.6）', () => {
  it('AC-20 items 不是陣列 → 400 資料格式不正確，購物車不變', async () => {
    const v = await variant({ stock: 50 });
    await createCartItem({ userId: user.id, variantId: v, quantity: 2 });

    await expectError({ items: { variantId: v, quantity: 1 } }, 400, '資料格式不正確');
    await expectError({ items: 'abc' }, 400, '資料格式不正確');
    expect(await cartRows(user.id)).toEqual([{ variantId: v, quantity: 2 }]);
  });

  it('AC-20 沒給 items → 400 資料格式不正確', async () => {
    await expectError({}, 400, '資料格式不正確');
  });

  it('AC-20 51 行 → 400 資料格式不正確，購物車不變', async () => {
    const v = await variant({ stock: 50 });
    await createCartItem({ userId: user.id, variantId: v, quantity: 2 });

    const items = Array.from({ length: 51 }, () => ({ variantId: v, quantity: 1 }));
    await expectError({ items }, 400, '資料格式不正確');
    expect(await cartRows(user.id)).toEqual([{ variantId: v, quantity: 2 }]);
  });

  it('AC-20 50 行可以（上限內）', async () => {
    const v = await variant({ stock: 50 });
    const items = Array.from({ length: 50 }, () => ({ variantId: v, quantity: 1 }));
    await merge(items);
    expect(await cartRows(user.id)).toEqual([{ variantId: v, quantity: 10 }]);
  });

  it('AC-20 body 不是 JSON → 400 資料格式不正確', async () => {
    const res = await post(undefined, { authorization: await bearer(user), rawBody: '{not json' });
    const json = await expectContract(res, 'post', PATH, 400);
    expect(json).toEqual({ code: 400, message: '資料格式不正確', data: null });
  });
});

describe('AC-12 沒登入、CSRF', () => {
  it('AC-12 不帶 token → 401 請先登入', async () => {
    const v = await variant({ stock: 50 });
    await expectError({ items: [{ variantId: v, quantity: 1 }] }, 401, '請先登入', {});
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('AC-12 cookie 登入沒帶本站 Origin → 403 沒有權限，購物車不變', async () => {
    const v = await variant({ stock: 50 });
    const cookie = await signToken(user);
    await expectError({ items: [{ variantId: v, quantity: 1 }] }, 403, '沒有權限', { cookie });
    await expectError({ items: [{ variantId: v, quantity: 1 }] }, 403, '沒有權限', { cookie, origin: 'https://evil.example' });
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('AC-12 cookie 登入、帶本站 Origin → 200', async () => {
    const v = await variant({ stock: 50 });
    const res = await post({ items: [{ variantId: v, quantity: 1 }] }, { cookie: await signToken(user), origin: SITE });
    await expectContract(res, 'post', PATH, 200);
    expect(await cartRows(user.id)).toEqual([{ variantId: v, quantity: 1 }]);
  });
});

// POST /api/cart/items（003 R1～R4；AC-01～AC-05、AC-12、AC-17；plan §3.1、§3.4、§3.6）
// 直接呼叫 route 的 POST，不開伺服器；每個回應都用 expectContract 檢查符合 openapi.yaml。
// 預期訊息與金額直接寫規格的值，不引用常數。
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/cart/items/route';
import { signToken } from '@/lib/auth/token';
import { expectContract } from '../helpers/contract';
import { prisma, resetDb } from './helpers/db';
import { bearer } from './helpers/auth-fixtures';
import { cartRows, createCartItem, createCartProduct, createCartUser } from './helpers/cart-fixtures';
import type { AppResponse, Cart } from '@/lib/types';

const SITE = 'http://localhost:3000';

type User = Awaited<ReturnType<typeof createCartUser>>;
type Opts = { authorization?: string; cookie?: string; origin?: string; rawBody?: string };

function post(body: unknown, { authorization, cookie, origin, rawBody }: Opts = {}) {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (authorization) headers.set('authorization', authorization);
  if (cookie) headers.set('cookie', `session=${cookie}`);
  if (origin) headers.set('origin', origin);
  return POST(new NextRequest(`${SITE}/api/cart/items`, { method: 'POST', headers, body: rawBody ?? JSON.stringify(body) }));
}

let user: User;

async function add(body: unknown): Promise<Cart> {
  const json = await expectContract<AppResponse<Cart>>(await post(body, { authorization: await bearer(user) }), 'post', '/api/cart/items', 200);
  return json.data!;
}

async function expectError(body: unknown, status: number, message: string, opts?: Opts) {
  const res = await post(body, opts ?? { authorization: await bearer(user) });
  const json = await expectContract(res, 'post', '/api/cart/items', status);
  expect(json).toEqual({ code: status, message, data: null });
}

beforeEach(async () => {
  await resetDb();
  user = await createCartUser();
});

describe('AC-01、AC-02 加入（R1）', () => {
  it('AC-01 購物車空的，加規格 × 2（單價 450）→ 一行、數量 2、小計 900', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 20 }] });

    const cart = await add({ variantId: variants[0].id, quantity: 2 });
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({ variantId: variants[0].id, quantity: 2, price: 450, subtotal: 900, available: true });
    expect(cart.itemsAmount).toBe(900);
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 2 }]);
  });

  it('AC-02 已有 × 2，再加 × 3 → 還是一行、數量 5', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 20 }] });
    await add({ variantId: variants[0].id, quantity: 2 });

    const cart = await add({ variantId: variants[0].id, quantity: 3 });
    expect(cart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))).toEqual([{ variantId: variants[0].id, quantity: 5 }]);
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 5 }]);
  });

  it('AC-02 body 裡多帶的價格不採信，金額用資料庫的價格', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 20 }] });
    const cart = await add({ variantId: variants[0].id, quantity: 1, price: 1 });
    expect(cart.items[0]).toMatchObject({ price: 450, subtotal: 450 });
  });

  it('AC-01 只改到自己的購物車：別的會員同一個規格不受影響', async () => {
    const other = await createCartUser();
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 20 }] });
    await createCartItem({ userId: other.id, variantId: variants[0].id, quantity: 4 });

    await add({ variantId: variants[0].id, quantity: 2 });
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 2 }]);
    expect(await cartRows(other.id)).toEqual([{ variantId: variants[0].id, quantity: 4 }]);
  });
});

describe('AC-03、AC-04、AC-17 上限與庫存（R2、R3）', () => {
  it('AC-03 已有 × 8，再加 × 3 → 400 每個規格最多 10 件，購物車不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 50 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 8 });

    await expectError({ variantId: variants[0].id, quantity: 3 }, 400, '每個規格最多 10 件');
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 8 }]);
  });

  it('AC-03 一次加 11 → 400 每個規格最多 10 件', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 50 }] });
    await expectError({ variantId: variants[0].id, quantity: 11 }, 400, '每個規格最多 10 件');
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('AC-04 庫存 3，加 × 4 → 409 庫存不足，剩 3 件，購物車不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 3 }] });
    await expectError({ variantId: variants[0].id, quantity: 4 }, 409, '庫存不足，剩 3 件');
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('AC-04 已有 1、庫存 3、加 3 → 409 還是「剩 3 件」（N = 目前庫存），購物車不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 3 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1 });

    await expectError({ variantId: variants[0].id, quantity: 3 }, 409, '庫存不足，剩 3 件');
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
  });

  it('AC-17 庫存 0，加 × 1 → 409 這個規格已售完，購物車不變', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 0 }] });
    await expectError({ variantId: variants[0].id, quantity: 1 }, 409, '這個規格已售完');
    expect(await cartRows(user.id)).toEqual([]);
  });
});

describe('AC-05 下架、不存在的規格（R4）', () => {
  it('AC-05 加入下架商品的規格 → 400 這個商品已下架，購物車不變', async () => {
    const { variants } = await createCartProduct({ status: 'OFF_SHELF', variants: [{ price: 450, stock: 10 }] });
    await expectError({ variantId: variants[0].id, quantity: 1 }, 400, '這個商品已下架');
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('AC-05 規格已刪除 → 404 找不到這個規格', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }, { price: 600, stock: 10, deleted: true }] });
    const deleted = variants.find((v) => v.deletedAt !== null)!;
    await expectError({ variantId: deleted.id, quantity: 1 }, 404, '找不到這個規格');
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('AC-05 規格不存在 → 404 找不到這個規格', async () => {
    await expectError({ variantId: 999999, quantity: 1 }, 404, '找不到這個規格');
  });
});

describe('AC-03 請求格式（plan §3.6）', () => {
  it('AC-03 quantity 2.5 → 400 資料格式不正確', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await expectError({ variantId: variants[0].id, quantity: 2.5 }, 400, '資料格式不正確');
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('AC-03 quantity 0 → 400 數量至少 1', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    await expectError({ variantId: variants[0].id, quantity: 0 }, 400, '數量至少 1');
  });

  it('AC-03 body 不是 JSON → 400 資料格式不正確', async () => {
    const res = await post(undefined, { authorization: await bearer(user), rawBody: '{not json' });
    const json = await expectContract(res, 'post', '/api/cart/items', 400);
    expect(json).toEqual({ code: 400, message: '資料格式不正確', data: null });
  });

  it('AC-03 variantId 不是正整數 → 400 資料格式不正確', async () => {
    await expectError({ variantId: 'abc', quantity: 1 }, 400, '資料格式不正確');
  });
});

describe('AC-12 沒登入、CSRF', () => {
  it('AC-12 不帶 token → 401 請先登入', async () => {
    const { variants } = await createCartProduct();
    await expectError({ variantId: variants[0].id, quantity: 1 }, 401, '請先登入', {});
    expect(await prisma.cartItem.count()).toBe(0);
  });

  it('AC-12 cookie 登入沒帶本站 Origin → 403 沒有權限，購物車不變', async () => {
    const { variants } = await createCartProduct();
    const cookie = await signToken(user);
    await expectError({ variantId: variants[0].id, quantity: 1 }, 403, '沒有權限', { cookie });
    await expectError({ variantId: variants[0].id, quantity: 1 }, 403, '沒有權限', { cookie, origin: 'https://evil.example' });
    expect(await cartRows(user.id)).toEqual([]);
  });

  it('AC-12 cookie 登入、帶本站 Origin → 200', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    const res = await post({ variantId: variants[0].id, quantity: 1 }, { cookie: await signToken(user), origin: SITE });
    await expectContract(res, 'post', '/api/cart/items', 200);
    expect(await cartRows(user.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
  });
});

// GET /api/cart（003 R5、R6、R11；AC-06～AC-08、AC-12、AC-19；plan §3.5）
// 直接呼叫 route 的 GET，不開伺服器；200 與 401 都用 expectContract 檢查回應符合 openapi.yaml。
// 預期訊息與金額直接寫規格的值，不引用常數。
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/cart/route';
import { expectContract } from '../helpers/contract';
import { prisma, resetDb } from './helpers/db';
import { bearer } from './helpers/auth-fixtures';
import { createCartItem, createCartProduct, createCartUser } from './helpers/cart-fixtures';
import type { AppResponse, Cart } from '@/lib/types';

type User = Awaited<ReturnType<typeof createCartUser>>;

async function call(authorization?: string) {
  const headers = new Headers();
  if (authorization) headers.set('authorization', authorization);
  return GET(new NextRequest('http://localhost:3000/api/cart', { headers }));
}

async function getCart(user: User): Promise<Cart> {
  const body = await expectContract<AppResponse<Cart>>(await call(await bearer(user)), 'get', '/api/cart', 200);
  return body.data!;
}

const totals = (cart: Cart) => ({
  itemsAmount: cart.itemsAmount,
  shippingFee: cart.shippingFee,
  totalAmount: cart.totalAmount,
  freeShippingGap: cart.freeShippingGap,
});

let user: User;

beforeEach(async () => {
  await resetDb();
  user = await createCartUser();
});

describe('AC-12 沒登入', () => {
  it('AC-12 不帶 token 呼叫 GET /api/cart → 401 請先登入', async () => {
    const body = await expectContract(await call(), 'get', '/api/cart', 401);
    expect(body).toEqual({ code: 401, message: '請先登入', data: null });
  });
});

describe('AC-06～AC-08 金額（R5）', () => {
  it('AC-06 小計 999 → 運費 80、總額 1079、還差 1 元免運；每一行的欄位照契約', async () => {
    const { product, variants } = await createCartProduct({
      name: '衣索比亞 耶加雪菲',
      imageUrl: '/uploads/p.jpg',
      variants: [{ name: '半磅 / 淺焙', price: 333, stock: 20 }],
    });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 3 });

    const cart = await getCart(user);
    expect(cart.items).toEqual([
      {
        variantId: variants[0].id,
        productId: product.id,
        productName: '衣索比亞 耶加雪菲',
        variantName: '半磅 / 淺焙',
        imageUrl: '/uploads/p.jpg',
        price: 333,
        stock: 20,
        quantity: 3,
        subtotal: 999,
        available: true,
      },
    ]);
    expect(totals(cart)).toEqual({ itemsAmount: 999, shippingFee: 80, totalAmount: 1079, freeShippingGap: 1 });
  });

  it('AC-07 小計剛好 1000 → 運費 0、總額 1000、gap 0', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 500, stock: 10 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });

    expect(totals(await getCart(user))).toEqual({ itemsAmount: 1000, shippingFee: 0, totalAmount: 1000, freeShippingGap: 0 });
  });

  it('AC-08 空購物車 → items 是空的、運費 0、總額 0', async () => {
    const cart = await getCart(user);
    expect(cart).toEqual({ items: [], itemsAmount: 0, shippingFee: 0, totalAmount: 0, freeShippingGap: 0 });
  });

  it('AC-08 只看自己的購物車：別的會員的行不會出現', async () => {
    const other = await createCartUser();
    const { variants } = await createCartProduct({ variants: [{ price: 300, stock: 10 }] });
    await createCartItem({ userId: other.id, variantId: variants[0].id, quantity: 1 });

    expect((await getCart(user)).items).toEqual([]);
  });

  it('AC-06 改價後 GET 跟著變（R6：用目前售價，不存價格）', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 333, stock: 20 }] });
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 3 });
    expect((await getCart(user)).itemsAmount).toBe(999);

    await prisma.productVariant.update({ where: { id: variants[0].id }, data: { price: 400 } });

    const cart = await getCart(user);
    expect(cart.items[0]).toMatchObject({ price: 400, subtotal: 1200 });
    expect(totals(cart)).toEqual({ itemsAmount: 1200, shippingFee: 0, totalAmount: 1200, freeShippingGap: 0 });
  });

  it('AC-06 依加入順序排（先放的在上面）', async () => {
    const { variants } = await createCartProduct({
      variants: [
        { price: 100, stock: 10 },
        { price: 200, stock: 10 },
        { price: 300, stock: 10 },
      ],
    });
    const t = Date.now();
    await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 1, createdAt: new Date(t) });
    await createCartItem({ userId: user.id, variantId: variants[1].id, quantity: 1, createdAt: new Date(t - 2000) });
    await createCartItem({ userId: user.id, variantId: variants[2].id, quantity: 1, createdAt: new Date(t - 1000) });

    const ids = (await getCart(user)).items.map((i) => i.variantId);
    expect(ids).toEqual([variants[1].id, variants[2].id, variants[0].id]);
  });
});

describe('AC-19 不能買的行照樣列出、不算金額（R11）', () => {
  it('AC-19 A 450 × 2（可買）、B 600 × 1（已下架）、C 300 × 3（庫存剩 2）→ 三行都回，小計 900、運費 80、總額 980', async () => {
    const a = (await createCartProduct({ variants: [{ price: 450, stock: 10 }] })).variants[0];
    const b = (await createCartProduct({ status: 'OFF_SHELF', variants: [{ price: 600, stock: 10 }] })).variants[0];
    const c = (await createCartProduct({ variants: [{ price: 300, stock: 2 }] })).variants[0];
    const t = Date.now();
    await createCartItem({ userId: user.id, variantId: a.id, quantity: 2, createdAt: new Date(t - 3000) });
    await createCartItem({ userId: user.id, variantId: b.id, quantity: 1, createdAt: new Date(t - 2000) });
    await createCartItem({ userId: user.id, variantId: c.id, quantity: 3, createdAt: new Date(t - 1000) });

    const cart = await getCart(user);
    expect(cart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity, subtotal: i.subtotal, available: i.available, stock: i.stock }))).toEqual([
      { variantId: a.id, quantity: 2, subtotal: 900, available: true, stock: 10 },
      { variantId: b.id, quantity: 1, subtotal: 600, available: false, stock: 10 },
      { variantId: c.id, quantity: 3, subtotal: 900, available: false, stock: 2 },
    ]);
    expect(totals(cart)).toEqual({ itemsAmount: 900, shippingFee: 80, totalAmount: 980, freeShippingGap: 100 });
  });

  it('AC-19 規格已刪除、庫存 0 的行也照樣列出、available false、不算金額', async () => {
    const { variants } = await createCartProduct({
      variants: [
        { price: 450, stock: 10 },
        { price: 600, stock: 10, deleted: true },
        { price: 300, stock: 0 },
      ],
    });
    for (const v of variants) await createCartItem({ userId: user.id, variantId: v.id, quantity: 1 });

    const cart = await getCart(user);
    expect(cart.items.map((i) => i.available)).toEqual([true, false, false]);
    expect(totals(cart)).toEqual({ itemsAmount: 450, shippingFee: 80, totalAmount: 530, freeShippingGap: 550 });
  });

  it('AC-08 全部都不能買 → 小計 0、運費 0、總額 0、gap 0（R5「沒有可購買的行」）', async () => {
    const b = (await createCartProduct({ status: 'OFF_SHELF', variants: [{ price: 600, stock: 10 }] })).variants[0];
    const c = (await createCartProduct({ variants: [{ price: 300, stock: 0 }] })).variants[0];
    await createCartItem({ userId: user.id, variantId: b.id, quantity: 1 });
    await createCartItem({ userId: user.id, variantId: c.id, quantity: 1 });

    const cart = await getCart(user);
    expect(cart.items).toHaveLength(2);
    expect(totals(cart)).toEqual({ itemsAmount: 0, shippingFee: 0, totalAmount: 0, freeShippingGap: 0 });
  });
});

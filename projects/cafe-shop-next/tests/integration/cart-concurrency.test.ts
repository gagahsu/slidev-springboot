// 003 購物車的並行與資料庫最後一道防線（規格 R2、R3；plan §3.4）。
// T2：資料庫 CHECK (quantity BETWEEN 1 AND 10)。T4、T6 會在這裡加並行測試。
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma, resetDb } from './helpers/db';
import { createCartItem, createCartProduct, createCartUser } from './helpers/cart-fixtures';

beforeEach(async () => {
  await resetDb();
});

describe('資料庫 CHECK（cart_items_quantity_check）', () => {
  it('AC-13 直接用 Prisma 寫 quantity 11 會失敗', async () => {
    const user = await createCartUser();
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 50 }] });
    await expect(prisma.cartItem.create({ data: { userId: user.id, variantId: variants[0].id, quantity: 11 } })).rejects.toThrow();
    expect(await prisma.cartItem.count()).toBe(0);
  });

  it('AC-13 直接寫 quantity 0、把 10 改成 11 也會失敗；1、10 可以', async () => {
    const user = await createCartUser();
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 50 }, { price: 300, stock: 50 }] });
    await expect(prisma.cartItem.create({ data: { userId: user.id, variantId: variants[0].id, quantity: 0 } })).rejects.toThrow();

    const row = await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 10 });
    await expect(prisma.cartItem.update({ where: { id: row.id }, data: { quantity: 11 } })).rejects.toThrow();
    await createCartItem({ userId: user.id, variantId: variants[1].id, quantity: 1 });

    const rows = await prisma.cartItem.findMany({ orderBy: { id: 'asc' } });
    expect(rows.map((r) => r.quantity)).toEqual([10, 1]);
  });
});

// 003 購物車的並行與資料庫最後一道防線（規格 R2、R3；plan §3.4）。
// T2：資料庫 CHECK (quantity BETWEEN 1 AND 10)。T4、T6 會在這裡加並行測試。T13：CHECK 違反時的錯誤 name 與 log 內容（S12）。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { handle, ok } from '@/lib/http';
import { POST as addItemRoute } from '@/app/api/cart/items/route';
import { POST as mergeRoute } from '@/app/api/cart/merge/route';
import { prisma, resetDb } from './helpers/db';
import { bearer } from './helpers/auth-fixtures';
import { cartRows, createCartItem, createCartProduct, createCartUser } from './helpers/cart-fixtures';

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

  // T13（審查 F2，security-checklist S12）：2026-12-15 實測 Prisma 7 + adapter-pg，CHECK 違反時丟出
  // PrismaClientKnownRequestError（code P2039），meta.driverAdapterError.cause.detail 帶著 `Failing row contains (...)`。
  // name 是 PrismaClient 開頭，lib/http.ts 的 loggable() 會縮成 { name, code }，不用改成白名單。
  it('AC-13 S12 CHECK 違反時錯誤的 name 是 PrismaClientKnownRequestError（code P2039）', async () => {
    const user = await createCartUser();
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 50 }] });
    const err = await prisma.cartItem
      .create({ data: { userId: user.id, variantId: variants[0].id, quantity: 11 } })
      .then(() => undefined, (e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect({ name: (err as Error).name, code: (err as { code?: unknown }).code }).toEqual({
      name: 'PrismaClientKnownRequestError',
      code: 'P2039',
    });
  });

  it('AC-13 S12 CHECK 違反的錯誤經過 handle() → 500，console.error 只印 name 和 code、不含 Failing row', async () => {
    const user = await createCartUser();
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 50 }] });
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await handle(async () => {
      await prisma.cartItem.create({ data: { userId: user.id, variantId: variants[0].id, quantity: 11 } });
      return ok(null);
    });
    const calls = spy.mock.calls;
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(calls).toEqual([[{ name: 'PrismaClientKnownRequestError', code: 'P2039' }]]);
    expect(JSON.stringify(calls)).not.toContain('Failing row');
  });
});

describe('並行加入（plan §3.4：advisory lock + 交易裡重算）', () => {
  // 只跑一次時，兩個請求常常剛好錯開、沒有真的撞在一起；重複幾輪，拿掉鎖時才抓得到
  it('AC-03 同一位會員同時兩個「加 6」→ 一個 200、一個 400 每個規格最多 10 件，最後數量 6', async () => {
    const user = await createCartUser();
    const authorization = await bearer(user);
    for (let round = 0; round < 10; round++) {
      const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 50 }] });
      const send = () =>
        addItemRoute(
          new NextRequest('http://localhost:3000/api/cart/items', {
            method: 'POST',
            headers: { authorization, 'content-type': 'application/json' },
            body: JSON.stringify({ variantId: variants[0].id, quantity: 6 }),
          }),
        );

      const responses = await Promise.all([send(), send()]);
      const results = await Promise.all(
        responses.map(async (r) => ({ status: r.status, message: ((await r.json()) as { message: string }).message })),
      );
      expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
      expect(results.find((r) => r.status === 400)?.message).toBe('每個規格最多 10 件');
      expect((await cartRows(user.id)).find((r) => r.variantId === variants[0].id)).toEqual({ variantId: variants[0].id, quantity: 6 });
    }
  });
});

describe('並行合併（plan §3.4：advisory lock + 交易裡重算）', () => {
  it('AC-10 同一位會員同時兩次合併（各 6、庫存 50）→ 兩個都 200，最後數量 10', async () => {
    const user = await createCartUser();
    const authorization = await bearer(user);
    for (let round = 0; round < 10; round++) {
      const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 50 }] });
      const send = () =>
        mergeRoute(
          new NextRequest('http://localhost:3000/api/cart/merge', {
            method: 'POST',
            headers: { authorization, 'content-type': 'application/json' },
            body: JSON.stringify({ items: [{ variantId: variants[0].id, quantity: 6 }] }),
          }),
        );

      const responses = await Promise.all([send(), send()]);
      expect(responses.map((r) => r.status)).toEqual([200, 200]);
      expect((await cartRows(user.id)).find((r) => r.variantId === variants[0].id)).toEqual({ variantId: variants[0].id, quantity: 10 });
    }
  });
});

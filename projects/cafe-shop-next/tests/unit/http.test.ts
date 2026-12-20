// T1 lib/http.ts（沒有 AC）：BizError、zod 錯誤、未預期錯誤都轉成 AppResponse（constitution §2）。
import { notFound, redirect } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { BizError, handle, ok } from '@/lib/http';
import { Prisma } from '@/lib/generated/prisma/client';

// 在 handle() 裡呼叫 fn，記下 fn 自己丟出的錯誤，以及 handle() 最後丟出（或回傳）什麼。
async function runInHandle(fn: () => never) {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  let original: unknown;
  let thrown: unknown;
  let returned: Response | undefined;
  try {
    returned = await handle(async () => {
      try {
        fn();
      } catch (e) {
        original = e;
        throw e;
      }
    });
  } catch (e) {
    thrown = e;
  }
  const logged = spy.mock.calls.length;
  spy.mockRestore();
  return { original, thrown, returned, logged };
}

describe('lib/http', () => {
  it('http: ok(data) → 200 { code: 200, message, data }', async () => {
    const res = ok({ a: 1 });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/application\/json/);
    expect(await res.json()).toEqual({ code: 200, message: 'OK', data: { a: 1 } });
  });

  it('http: handle 正常回傳時原樣送出', async () => {
    const res = await handle(async () => ok([1, 2]));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ code: 200, message: 'OK', data: [1, 2] });
  });

  it('http: BizError → { code, message, data: null }，HTTP 狀態碼相同', async () => {
    const res = await handle(async () => {
      throw new BizError(404, '找不到這個商品');
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ code: 404, message: '找不到這個商品', data: null });
  });

  it('http: zod 錯誤 → 400，data: null', async () => {
    const res = await handle(async () => {
      z.object({ quantity: z.number({ error: '數量要是數字' }) }).parse({ quantity: 'x' });
      return ok(null);
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ code: 400, message: '數量要是數字', data: null });
  });

  it('http: 未預期的錯誤 → 500，不把錯誤內容送出去', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await handle(async () => {
      throw new Error('connection refused: postgres://secret');
    });
    spy.mockRestore();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toEqual({ code: 500, message: '系統發生錯誤，請稍後再試', data: null });
    expect(JSON.stringify(body)).not.toContain('secret');
  });

  // 001-auth T13（plan §3.7，security-checklist S12）：Prisma 的錯誤可能帶著查詢內容（Email 等），log 只印 name 和 code。
  it.each([
    [
      'PrismaClientKnownRequestError',
      () =>
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed: email=leak@cafe.test', {
          code: 'P2039',
          clientVersion: 'test',
          meta: { target: 'leak@cafe.test' },
        }),
      { name: 'PrismaClientKnownRequestError', code: 'P2039' },
    ],
    [
      'PrismaClientValidationError',
      () => new Prisma.PrismaClientValidationError('Argument email: "leak@cafe.test"', { clientVersion: 'test' }),
      { name: 'PrismaClientValidationError', code: undefined },
    ],
  ])('http: %s → 500，console.error 只印 name 和 code、不含查詢內容', async (_label, make, expected) => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await handle(async () => {
      throw make();
    });
    const calls = spy.mock.calls;
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(calls).toEqual([[expected]]);
    expect(JSON.stringify(calls)).not.toContain('leak@cafe.test');
  });

  it('http: Prisma 以外的未預期錯誤照舊印出整個錯誤物件', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = new Error('something broke');
    await handle(async () => {
      throw err;
    });
    const calls = spy.mock.calls;
    spy.mockRestore();
    expect(calls).toEqual([[err]]);
  });

  // 001-auth T0（plan §3.7）：Next 的內部錯誤要交還給 Next 處理。
  it('http: handle 裡呼叫 notFound() 會原樣丟出、不印 console.error', async () => {
    const r = await runInHandle(() => notFound());
    expect(r.original).toBeInstanceOf(Error);
    expect(r.returned).toBeUndefined();
    expect(r.thrown).toBe(r.original);
    expect(r.logged).toBe(0);
  });

  it('http: handle 裡呼叫 redirect() 會原樣丟出', async () => {
    const r = await runInHandle(() => redirect('/login'));
    expect(r.original).toBeInstanceOf(Error);
    expect(r.returned).toBeUndefined();
    expect(r.thrown).toBe(r.original);
    expect(r.logged).toBe(0);
  });
});

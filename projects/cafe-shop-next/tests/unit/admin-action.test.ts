// 006 T1 lib/admin/action.ts 的 runAdminAction：「權限 → zod → service → AppResponse」的共用流程（plan §3.1）。
// requireAdminAction（讀 cookie、查資料庫）和 next/cache 的 refresh（只能在 Next 的 Server Action 裡跑）都用 mock 換掉。
import { isRedirectError } from 'next/dist/client/components/redirect-error';
import { redirect } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const mocks = vi.hoisted(() => ({
  requireAdminAction: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  FORBIDDEN_MESSAGE: '沒有權限',
  requireAdminAction: mocks.requireAdminAction,
}));
vi.mock('next/cache', () => ({ refresh: mocks.refresh }));

import { runAdminAction } from '@/lib/admin/action';
import { BizError } from '@/lib/http';

const ADMIN = { id: 1, name: '林店長', role: 'ADMIN' as const };
const FORBIDDEN = { code: 403, message: '沒有權限', data: null };

const schema = z.object({ name: z.string({ error: '請填寫名稱' }).trim().min(1, { error: '請填寫名稱' }) });

function form(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

/** 任何存取（get、entries、iterator…）都記下來並丟錯：用來確認沒有讀 formData */
function untouchableFormData() {
  const touched: PropertyKey[] = [];
  const fd = new Proxy(
    {},
    {
      get(_t, prop) {
        touched.push(prop);
        throw new Error(`formData.${String(prop)} 不應該被讀`);
      },
    },
  ) as FormData;
  return { fd, touched };
}

beforeEach(() => {
  mocks.requireAdminAction.mockReset();
  mocks.refresh.mockReset();
  mocks.requireAdminAction.mockResolvedValue({ ok: true, user: ADMIN });
});

describe('runAdminAction', () => {
  it('AC-07 不是 ADMIN（USER 或沒登入）→ { code: 403, message: 沒有權限, data: null }；不讀 formData、不呼叫 service', async () => {
    mocks.requireAdminAction.mockResolvedValue({ ok: false, response: FORBIDDEN });
    const { fd, touched } = untouchableFormData();
    const service = vi.fn();
    const parse = vi.spyOn(schema, 'parse');

    const result = await runAdminAction(fd, schema, service);

    expect(result).toEqual(FORBIDDEN);
    expect(touched).toEqual([]);
    expect(service).not.toHaveBeenCalled();
    expect(parse).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
    parse.mockRestore();
  });

  it('AC-07 權限檢查在最前面：requireAdminAction 只呼叫一次', async () => {
    mocks.requireAdminAction.mockResolvedValue({ ok: false, response: FORBIDDEN });
    await runAdminAction(untouchableFormData().fd, schema, vi.fn());
    expect(mocks.requireAdminAction).toHaveBeenCalledTimes(1);
  });

  it('plan §3.1 成功 → { code: 200, message: OK, data }；service 拿到 zod 整理過的值和管理員；之後 refresh()', async () => {
    const service = vi.fn(async (input: { name: string }) => ({ saved: input.name }));
    const result = await runAdminAction(form({ name: '  器材  ' }), schema, service);

    expect(result).toEqual({ code: 200, message: 'OK', data: { saved: '器材' } });
    expect(service).toHaveBeenCalledWith({ name: '器材' }, ADMIN);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('plan §3.1 表單沒有這個欄位 → 當作沒填（undefined）交給 zod', async () => {
    const service = vi.fn();
    const result = await runAdminAction(form({}), schema, service);
    expect(result).toEqual({ code: 400, message: '請填寫名稱', data: null });
    expect(service).not.toHaveBeenCalled();
  });

  it('plan §3.1 zod 錯誤 → 400 第一個錯誤；不呼叫 service、不 refresh', async () => {
    const service = vi.fn();
    const result = await runAdminAction(form({ name: '   ' }), schema, service);
    expect(result).toEqual({ code: 400, message: '請填寫名稱', data: null });
    expect(service).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('plan §3.1 service 丟 BizError(409) → { code: 409, message, data: null }；不 refresh', async () => {
    const result = await runAdminAction(form({ name: '器材' }), schema, async () => {
      throw new BizError(409, '分類名稱已經存在');
    });
    expect(result).toEqual({ code: 409, message: '分類名稱已經存在', data: null });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('plan §3.1 未預期的錯誤 → 500，不把錯誤內容回給畫面', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = await runAdminAction(form({ name: '器材' }), schema, async () => {
      throw new Error('connection refused: postgres://secret');
    });
    spy.mockRestore();
    expect(result).toEqual({ code: 500, message: '系統發生錯誤，請稍後再試', data: null });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('T15 欄位名稱跟 Object.prototype 的屬性同名（constructor、toString）也收得到', async () => {
    const protoSchema = z.object({ constructor: z.string(), toString: z.string() });
    const service = vi.fn(async (input: z.output<typeof protoSchema>) => input);
    const result = await runAdminAction(form({ constructor: 'abc', toString: 'def' }), protoSchema, service);
    expect(result).toEqual({ code: 200, message: 'OK', data: { constructor: 'abc', toString: 'def' } });
  });

  it('plan §3.7.4 service 呼叫 redirect() → 錯誤交還給 Next（再丟出去，不變成 500）', async () => {
    const thrown = await runAdminAction(form({ name: '器材' }), schema, async () => {
      redirect('/admin/products/1');
    }).then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(isRedirectError(thrown)).toBe(true);
  });
});

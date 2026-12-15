// 006 AC-07：app/admin/_actions/*.ts 的**每一個** export 在「不是 ADMIN」時都回 403，而且沒碰資料庫（plan §3.1 第 3 點）。
// 新加的 action 忘了第一行 runAdminAction（或 requireAdminAction），這個測試會紅。
// - requireAdminAction 一律回 403；
// - @/lib/db 的 prisma 任何存取都丟錯（碰到資料庫 → 測試失敗）；
// - next/cache 換掉（refresh、updateTag 只能在 Next 的 Server Action 裡跑）。
// 圖片空間（@/lib/images/store）在 006 T6 才有，到時候在這裡加「任何呼叫都丟錯」的 mock。
import { beforeEach, describe, expect, it, vi } from 'vitest';

const FORBIDDEN = { code: 403, message: '沒有權限', data: null };

const mocks = vi.hoisted(() => ({
  requireAdminAction: vi.fn(),
  dbTouched: [] as string[],
  cacheCalls: [] as string[],
}));

vi.mock('@/lib/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/auth')>()),
  requireAdminAction: mocks.requireAdminAction,
}));

vi.mock('@/lib/db', () => {
  const trap = (path: string): unknown =>
    new Proxy(() => {}, {
      get(_t, prop) {
        if (prop === 'then') return undefined; // 讓 await 不把它當成 Promise
        return trap(`${path}.${String(prop)}`);
      },
      apply() {
        mocks.dbTouched.push(path);
        throw new Error(`不是 ADMIN 卻碰到資料庫：${path}()`);
      },
    });
  return { prisma: trap('prisma') };
});

vi.mock('next/cache', () => ({
  refresh: () => mocks.cacheCalls.push('refresh'),
  updateTag: (tag: string) => mocks.cacheCalls.push(`updateTag:${tag}`),
  revalidatePath: (p: string) => mocks.cacheCalls.push(`revalidatePath:${p}`),
  revalidateTag: (t: string) => mocks.cacheCalls.push(`revalidateTag:${t}`),
  cacheTag: () => {},
  cacheLife: () => {},
}));

// 路徑以專案根目錄為起點；eager 才能在 describe 時就知道有哪些 action
const modules = import.meta.glob<Record<string, unknown>>('/app/admin/_actions/*.ts', { eager: true });

const actions = Object.entries(modules).flatMap(([file, mod]) =>
  Object.entries(mod).map(([name, value]) => ({ id: `${file.replace(/^\/app\/admin\/_actions\//, '')} ${name}`, value })),
);

beforeEach(() => {
  mocks.requireAdminAction.mockReset();
  mocks.requireAdminAction.mockResolvedValue({ ok: false, response: FORBIDDEN });
  mocks.dbTouched.length = 0;
  mocks.cacheCalls.length = 0;
});

describe('AC-07 後台的每一個 Server Action 都先檢查權限', () => {
  it('AC-07 至少載入一個 action 檔、一個 action（glob 寫錯時不能變成什麼都沒測）', () => {
    expect(Object.keys(modules).length).toBeGreaterThan(0);
    expect(actions.length).toBeGreaterThan(0);
  });

  it.each(actions.map((a) => [a.id, a.value] as const))('AC-07 %s：不是 ADMIN → 403 沒有權限，沒碰資料庫', async (_id, value) => {
    expect(typeof value).toBe('function');
    const res = await (value as (prev: unknown, fd: FormData) => Promise<unknown>)(null, new FormData());

    expect(res).toEqual(FORBIDDEN);
    expect(mocks.requireAdminAction).toHaveBeenCalledTimes(1);
    expect(mocks.dbTouched).toEqual([]);
    expect(mocks.cacheCalls).toEqual([]);
  });
});

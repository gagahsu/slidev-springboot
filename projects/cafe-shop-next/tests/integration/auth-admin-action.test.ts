// requireAdminAction()：後台 Server Action 的權限（001 AC-12；R6、R8；plan §3.5）。
// 001 還沒有真的後台 action，這裡用一個測試專用的 action（改會員姓名）驗證：
// 第一行呼叫 requireAdminAction()，被擋就直接 return，不改資料。006 AC-07 會對真的 action 再測一次。
// cookies()、connection() 用 vi.mock 換掉（Server Action 讀的是 next/headers 的 cookies()）。
// 預期訊息直接寫規格 R8 的字串，不引用常數。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requireAdminAction } from '@/lib/auth';
import { signToken } from '@/lib/auth/token';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import type { AppResponse } from '@/lib/types';

let sessionCookie: string | undefined;

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'session' && sessionCookie ? { name, value: sessionCookie } : undefined),
  }),
}));

// getSession() 會先 await connection()（只能在請求裡呼叫）；測試不在請求裡，換成什麼都不做
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: async () => {},
}));

/** 測試專用的後台 action：把某個會員的姓名改掉 */
async function renameUserAction(userId: number, name: string): Promise<AppResponse<null>> {
  const auth = await requireAdminAction();
  if (!auth.ok) return auth.response;
  await prisma.user.update({ where: { id: userId }, data: { name } });
  return { code: 200, message: 'OK', data: null };
}

beforeEach(async () => {
  await resetDb();
  sessionCookie = undefined;
});

describe('AC-12 USER 呼叫後台的 Server Action', () => {
  it('AC-12 沒登入 → { code: 403, message: "沒有權限", data: null }，資料不變', async () => {
    const target = await createUser({ name: '原本的名字' });

    const res = await renameUserAction(target.id, '被改掉了');

    expect(res).toEqual({ code: 403, message: '沒有權限', data: null });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).name).toBe('原本的名字');
  });

  it('AC-12 cookie 的 token 無效 → 403 沒有權限，資料不變', async () => {
    const target = await createUser({ name: '原本的名字' });
    sessionCookie = 'not-a-token';

    expect(await renameUserAction(target.id, '被改掉了')).toEqual({ code: 403, message: '沒有權限', data: null });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).name).toBe('原本的名字');
  });

  it('AC-12 USER → { code: 403, message: "沒有權限", data: null }，資料不變', async () => {
    const user = await createUser({ role: 'USER' });
    const target = await createUser({ name: '原本的名字' });
    sessionCookie = await signToken(user);

    const res = await renameUserAction(target.id, '被改掉了');

    expect(res).toEqual({ code: 403, message: '沒有權限', data: null });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).name).toBe('原本的名字');
  });

  it('AC-12 token 裡寫 ADMIN、資料庫是 USER → 403 沒有權限（角色以資料庫為準），資料不變', async () => {
    const user = await createUser({ role: 'USER' });
    const target = await createUser({ name: '原本的名字' });
    sessionCookie = await signToken({ id: user.id, role: 'ADMIN' });

    expect(await renameUserAction(target.id, '被改掉了')).toEqual({ code: 403, message: '沒有權限', data: null });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).name).toBe('原本的名字');
  });

  it('AC-12 ADMIN → 通過，資料有改', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    const target = await createUser({ name: '原本的名字' });
    sessionCookie = await signToken(admin);

    const res = await renameUserAction(target.id, '店長改的');

    expect(res.code).toBe(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).name).toBe('店長改的');
  });

  it('AC-12 ADMIN 通過時回傳目前登入的人', async () => {
    const admin = await createUser({ role: 'ADMIN', name: '林店長' });
    sessionCookie = await signToken(admin);

    const auth = await requireAdminAction();

    expect(auth).toEqual({ ok: true, user: { id: admin.id, name: '林店長', role: 'ADMIN' } });
  });
});

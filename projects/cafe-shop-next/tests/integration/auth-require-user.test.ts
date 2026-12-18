// requireUser(req)：誰在登入（001 AC-05、AC-08；R7、R8；ADR-002；plan §3.4）
// 用 handle(() => requireUser(req)) 包起來打，確認回應的 body 跟 route.ts 用起來一樣。
// 401 用契約的 Unauthorized 驗（GET /api/cart 401）、403 用 Forbidden 驗（POST /api/cart/items 403）。
// 預期訊息直接寫規格 R8 的字串，不引用常數。
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { signToken } from '@/lib/auth/token';
import { handle, ok } from '@/lib/http';
import { expectContract } from '../helpers/contract';
import { prisma, resetDb } from './helpers/db';
import { bearer, createUser, expiredToken } from './helpers/auth-fixtures';
import type { AppResponse, SessionUser } from '@/lib/types';

const SITE = 'http://localhost:3000';
const EVIL = 'https://evil.example';

type Opts = { method?: string; authorization?: string; cookie?: string; origin?: string };

function request({ method = 'GET', authorization, cookie, origin }: Opts = {}) {
  const headers = new Headers();
  if (authorization) headers.set('authorization', authorization);
  if (cookie) headers.set('cookie', `session=${cookie}`);
  if (origin) headers.set('origin', origin);
  return new NextRequest(`${SITE}/api/cart`, { method, headers });
}

const call = (opts: Opts = {}) => handle(async () => ok(await requireUser(request(opts))));

async function expectUser(opts: Opts): Promise<SessionUser> {
  const res = await call(opts);
  expect(res.status).toBe(200);
  const json = (await res.json()) as AppResponse<SessionUser>;
  return json.data!;
}

async function expectUnauthorized(opts: Opts) {
  const json = await expectContract(await call(opts), 'get', '/api/cart', 401);
  expect(json).toEqual({ code: 401, message: '請先登入', data: null });
}

async function expectForbidden(opts: Opts) {
  const json = await expectContract(await call(opts), 'post', '/api/cart/items', 403);
  expect(json).toEqual({ code: 403, message: '沒有權限', data: null });
}

/**
 * 把 JWT 的簽章**中間**的一個字元換掉。
 * 不換最後一個字元：HS256 簽章 32 位元組 → base64url 43 個字元，最後一個字元有 2 個位元不算，
 * 每 4 個字元解出來一樣（A 跟 B 就可能一樣），大約 1/16 的機率改過還驗得過；
 * 同一秒、同一個 user id 簽出來的 token 一樣，所以同一個檔案裡用 tamper 的測試會一起偶發失敗（006 tasks「已決定」2026-12-18）。
 */
function tamper(token: string): string {
  const parts = token.split('.');
  const sig = parts[2];
  const i = Math.floor(sig.length / 2);
  parts[2] = sig.slice(0, i) + (sig[i] === 'A' ? 'B' : 'A') + sig.slice(i + 1);
  return parts.join('.');
}

beforeEach(async () => {
  await resetDb();
});

describe('AC-05 沒帶 token', () => {
  it('AC-05 沒有 Authorization 也沒有 cookie → 401 { code: 401, message: "請先登入", data: null }', async () => {
    await expectUnauthorized({});
  });

  it('AC-05 Authorization 是 Bearer 但沒有值 → 401 請先登入', async () => {
    await expectUnauthorized({ authorization: 'Bearer ' });
  });
});

describe('AC-08 token 被改、過期、帳號被刪', () => {
  it('AC-08 Bearer token 被改過一個字元 → 401 請先登入', async () => {
    const user = await createUser();
    const token = await signToken(user);
    await expectUnauthorized({ authorization: `Bearer ${tamper(token)}` });
  });

  it('AC-08 Bearer token 過期 → 401 請先登入', async () => {
    const user = await createUser();
    await expectUnauthorized({ authorization: `Bearer ${await expiredToken(user)}` });
  });

  it('AC-08 帳號被刪掉 → 401 請先登入', async () => {
    const user = await createUser();
    const auth = await bearer(user);
    await prisma.user.delete({ where: { id: user.id } });
    await expectUnauthorized({ authorization: auth });
  });

  it('AC-08 cookie 的 token 被改過、過期、帳號被刪 → 401 請先登入', async () => {
    const user = await createUser();
    await expectUnauthorized({ cookie: tamper(await signToken(user)) });
    await expectUnauthorized({ cookie: await expiredToken(user) });

    const gone = await createUser();
    const token = await signToken(gone);
    await prisma.user.delete({ where: { id: gone.id } });
    await expectUnauthorized({ cookie: token });
  });
});

describe('AC-05 有效的 token', () => {
  it('AC-05 Bearer token 有效 → 回傳 { id, name, role }，不含其他欄位', async () => {
    const user = await createUser({ name: '小明' });
    expect(await expectUser({ authorization: await bearer(user) })).toEqual({
      id: user.id,
      name: '小明',
      role: 'USER',
    });
  });

  it('AC-05 cookie token 有效（GET）→ 通過', async () => {
    const user = await createUser();
    expect(await expectUser({ cookie: await signToken(user) })).toMatchObject({ id: user.id });
  });

  it('AC-08 token 裡寫 ADMIN、資料庫是 USER → 角色是 USER（以資料庫為準）', async () => {
    const user = await createUser({ role: 'USER' });
    const forged = await signToken({ id: user.id, role: 'ADMIN' });
    expect(await expectUser({ authorization: `Bearer ${forged}` })).toMatchObject({ role: 'USER' });
  });
});

describe('AC-05 Bearer 與 cookie 的順序（ADR-002）', () => {
  it('AC-05 Bearer 優先於 cookie：兩個都帶時用 Bearer 的人', async () => {
    const a = await createUser();
    const b = await createUser();
    const me = await expectUser({ authorization: await bearer(a), cookie: await signToken(b) });
    expect(me.id).toBe(a.id);
  });

  it('AC-08 Bearer 錯了不退回 cookie：Bearer 被改過、cookie 有效 → 401 請先登入', async () => {
    const user = await createUser();
    const token = await signToken(user);
    await expectUnauthorized({ authorization: `Bearer ${tamper(token)}`, cookie: token });
  });
});

describe('cookie 認證的非 GET 要檢查 Origin（ADR-002、R8 的 403）', () => {
  it('cookie + POST + 別的 Origin → 403 沒有權限', async () => {
    const user = await createUser();
    await expectForbidden({ method: 'POST', cookie: await signToken(user), origin: EVIL });
  });

  it('cookie + POST + 沒有 Origin → 403 沒有權限', async () => {
    const user = await createUser();
    await expectForbidden({ method: 'POST', cookie: await signToken(user) });
  });

  it('cookie + POST + 自己網站的 Origin → 通過', async () => {
    const user = await createUser();
    expect(await expectUser({ method: 'POST', cookie: await signToken(user), origin: SITE })).toMatchObject({
      id: user.id,
    });
  });

  it('cookie + GET + 別的 Origin → 通過（只檢查非 GET）', async () => {
    const user = await createUser();
    expect(await expectUser({ cookie: await signToken(user), origin: EVIL })).toMatchObject({ id: user.id });
  });

  it('Bearer + POST + 別的 Origin → 通過（Bearer 不檢查 Origin）', async () => {
    const user = await createUser();
    expect(await expectUser({ method: 'POST', authorization: await bearer(user), origin: EVIL })).toMatchObject({
      id: user.id,
    });
  });

  it('cookie 無效 + POST + 別的 Origin → 401 請先登入（先確認有沒有登入）', async () => {
    await expectUnauthorized({ method: 'POST', cookie: 'not-a-token', origin: EVIL });
  });
});

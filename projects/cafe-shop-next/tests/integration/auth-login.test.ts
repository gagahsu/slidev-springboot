// POST /api/auth/login（001 AC-04、AC-13、AC-18、AC-24；R4、R4a、R5；plan §3.3）
// 直接呼叫 route 的 POST，不開伺服器；每個回應都用 expectContract 檢查符合 openapi.yaml。
// 預期訊息直接寫規格 R5、R8a 的字串，不引用常數。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/auth/login/route';
import { POST as REGISTER } from '@/app/api/auth/register/route';
import { verifyToken } from '@/lib/auth/token';
import { expectContract } from '../helpers/contract';
import { resetDb } from './helpers/db';
import { createUser, DEFAULT_PASSWORD } from './helpers/auth-fixtures';
import type { AppResponse, Login } from '@/lib/types';

const PATH = '/api/auth/login';
const WRONG = '帳號或密碼錯誤';
const REQUIRED = '請填寫 Email 和密碼';

function request(path: string, body: unknown) {
  return new NextRequest(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const post = (body: unknown) => POST(request(PATH, body));

async function loginOk(body: unknown) {
  const res = await post(body);
  const json = await expectContract<AppResponse<Login>>(res, 'post', PATH, 200);
  return { res, data: json.data! };
}

/** 400 / 401：訊息一字不差、data: null */
async function expectError(res: Response, status: number, message: string) {
  const json = await expectContract<AppResponse<null>>(res, 'post', PATH, status);
  expect(json).toEqual({ code: status, message, data: null });
}

beforeEach(async () => {
  await resetDb();
});

describe('登入成功', () => {
  it('AC-04 正確的帳號密碼 → 200，回傳 token、姓名、角色（角色以資料庫為準）', async () => {
    const user = await createUser({ email: 'boss@cafe.test', name: '林店長', role: 'ADMIN' });

    const { data } = await loginOk({ email: 'boss@cafe.test', password: DEFAULT_PASSWORD });

    expect(data).toEqual({ token: expect.any(String), name: '林店長', role: 'ADMIN' });
    expect(await verifyToken(data.token)).toMatchObject({ userId: user.id, role: 'ADMIN' });
  });

  it('AC-04 登入成功有 Set-Cookie：session、HttpOnly、SameSite=Lax、Path=/、Max-Age=7200，值就是 token', async () => {
    await createUser({ email: 'user@cafe.test' });

    const { res, data } = await loginOk({ email: 'user@cafe.test', password: DEFAULT_PASSWORD });

    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(new RegExp(`^session=${data.token.replace(/\./g, '\\.')};`));
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).toMatch(/;\s*Path=\/(;|$)/i);
    expect(cookie).toMatch(/;\s*Max-Age=7200/i);
  });
});

describe('AC-04 帳號不存在／密碼錯', () => {
  it('AC-04 帳號不存在 → 401 帳號或密碼錯誤，沒有 Set-Cookie', async () => {
    await createUser({ email: 'user@cafe.test' });

    const res = await post({ email: 'nobody@cafe.test', password: DEFAULT_PASSWORD });

    await expectError(res, 401, WRONG);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('AC-04 密碼錯 → 401 帳號或密碼錯誤，沒有 Set-Cookie', async () => {
    await createUser({ email: 'user@cafe.test' });

    const res = await post({ email: 'user@cafe.test', password: 'wrong-password' });

    await expectError(res, 401, WRONG);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('AC-04 帳號不存在也跑一次 bcrypt.compare（兩種失敗花的時間差不多，R5、plan §3.3）', async () => {
    const spy = vi.spyOn(bcrypt, 'compare');
    try {
      const res = await post({ email: 'nobody@cafe.test', password: DEFAULT_PASSWORD });
      await expectError(res, 401, WRONG);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('AC-13 Email 去空白、轉小寫', () => {
  it('AC-13 用 user@cafe.test 註冊後，Email 填「  User@Cafe.TEST  」→ 200', async () => {
    await createUser({ email: 'user@cafe.test', name: '王小明' });

    const { data } = await loginOk({ email: '  User@Cafe.TEST  ', password: DEFAULT_PASSWORD });

    expect(data.name).toBe('王小明');
  });
});

describe('AC-18 密碼剛好 8／50 個字元', () => {
  it.each([
    ['8', 'a'.repeat(8)],
    ['50', 'b'.repeat(50)],
  ])('AC-18 密碼 %s 個字元：註冊後用同一個密碼能登入', async (_n, password) => {
    const reg = await REGISTER(
      request('/api/auth/register', { name: '王小明', email: 'user@cafe.test', password }),
    );
    expect(reg.status).toBe(200);

    const { data } = await loginOk({ email: 'user@cafe.test', password });
    expect(data.name).toBe('王小明');
  });
});

describe('ADR-002 擋 login CSRF：Content-Type、Origin（tasks T11）', () => {
  function postWith(headers: Record<string, string>) {
    return POST(
      new NextRequest(`http://localhost${PATH}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ email: 'user@cafe.test', password: DEFAULT_PASSWORD }),
      }),
    );
  }

  beforeEach(async () => {
    await createUser({ email: 'user@cafe.test' });
  });

  it('ADR-002 Content-Type: text/plain 送合法 JSON → 400 資料格式不正確，沒有 Set-Cookie', async () => {
    const res = await postWith({ 'content-type': 'text/plain' });
    await expectError(res, 400, '資料格式不正確');
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('ADR-002 Content-Type: application/json; charset=utf-8 → 200', async () => {
    await expectContract(await postWith({ 'content-type': 'application/json; charset=utf-8' }), 'post', PATH, 200);
  });

  it('ADR-002 Origin: https://evil.example → 403 沒有權限，沒有 Set-Cookie', async () => {
    const res = await postWith({ 'content-type': 'application/json', origin: 'https://evil.example' });
    const json = await expectContract<AppResponse<null>>(res, 'post', PATH, 403);
    expect(json).toEqual({ code: 403, message: '沒有權限', data: null });
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('ADR-002 Origin 是本站 → 200，有 Set-Cookie', async () => {
    const res = await postWith({ 'content-type': 'application/json', origin: 'http://localhost' });
    await expectContract(res, 'post', PATH, 200);
    expect(res.headers.get('set-cookie')).toMatch(/^session=/);
  });

  it('ADR-002 沒帶 Origin → 200（給瀏覽器以外的程式）', async () => {
    await expectContract(await postWith({ 'content-type': 'application/json' }), 'post', PATH, 200);
  });
});

describe('AC-24 登入的欄位檢查', () => {
  it.each([
    ['Email 空字串', { email: '', password: DEFAULT_PASSWORD }],
    ['密碼空字串', { email: 'user@cafe.test', password: '' }],
    ['兩個都是空字串', { email: '', password: '' }],
  ])('AC-24 %s → 400 請填寫 Email 和密碼', async (_label, body) => {
    await createUser({ email: 'user@cafe.test' });

    await expectError(await post(body), 400, REQUIRED);
  });

  it('AC-24 Email 填 abc（格式不對）→ 不擋格式，照樣去查 → 401 帳號或密碼錯誤', async () => {
    await createUser({ email: 'user@cafe.test' });

    await expectError(await post({ email: 'abc', password: DEFAULT_PASSWORD }), 401, WRONG);
  });
});

describe('AC-25 登入的資料格式不正確', () => {
  // R8a v1.6（tasks T13，安全審查 F4）：查詢參數含 NUL 會被 PostgreSQL 拒絕 → 原本 500；改成 400，不是 401
  it('AC-25 Email 含 NUL 字元 → 400 資料格式不正確，沒有 Set-Cookie、沒有印錯誤', async () => {
    await createUser({ email: 'user@cafe.test' });
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const res = await post({ email: 'user\u0000@cafe.test', password: DEFAULT_PASSWORD });
      await expectError(res, 400, '資料格式不正確');
      expect(res.headers.get('set-cookie')).toBeNull();
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});

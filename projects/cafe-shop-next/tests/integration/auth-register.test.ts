// POST /api/auth/register（001 AC-01..AC-03、AC-10、AC-14..AC-21、AC-23、AC-25；plan §3.1、§3.2）
// 直接呼叫 route 的 POST，不開伺服器；每個回應都用 expectContract 檢查符合 openapi.yaml。
// 預期訊息直接寫規格 R5a、R8a 的字串，不引用 AUTH_MESSAGES。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/auth/register/route';
import { register } from '@/lib/services/auth';
import { verifyToken } from '@/lib/auth/token';
import { Prisma } from '@/lib/generated/prisma/client';
import { expectContract } from '../helpers/contract';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import type { AppResponse, Login } from '@/lib/types';

const PATH = '/api/auth/register';
const DUPLICATE = '這個 Email 已經註冊過了';

function post(body: unknown, raw = false) {
  return POST(
    new NextRequest(`http://localhost${PATH}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: raw ? (body as string) : JSON.stringify(body),
    }),
  );
}

const valid = (over: Record<string, unknown> = {}) => ({
  name: '王小明',
  email: 'user@cafe.test',
  password: 'password123',
  ...over,
});

async function registerOk(body: unknown) {
  const res = await post(body);
  const json = await expectContract<AppResponse<Login>>(res, 'post', PATH, 200);
  return { res, data: json.data! };
}

/** 400 / 409：訊息一字不差、data: null */
async function expectError(res: Response, status: number, message: string) {
  const json = await expectContract<AppResponse<null>>(res, 'post', PATH, status);
  expect(json).toEqual({ code: status, message, data: null });
}

const userCount = () => prisma.user.count();

beforeEach(async () => {
  await resetDb();
});

describe('AC-01 正常註冊', () => {
  it('AC-01 200，回傳 token、姓名、角色 USER', async () => {
    const { data } = await registerOk(valid());

    expect(data.name).toBe('王小明');
    expect(data.role).toBe('USER');
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'user@cafe.test' } });
    const payload = await verifyToken(data.token);
    expect(payload).toMatchObject({ userId: user.id, role: 'USER' });
  });

  it('AC-01 有 Set-Cookie：session、HttpOnly、SameSite=Lax、Path=/、Max-Age=7200，值就是 token', async () => {
    const { res, data } = await registerOk(valid());

    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(new RegExp(`^session=${data.token.replace(/\./g, '\\.')};`));
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).toMatch(/;\s*Path=\/(;|$)/i);
    expect(cookie).toMatch(/;\s*Max-Age=7200/i);
  });

  it('AC-01 回應不含 passwordHash 等其他欄位（expectContract 嚴格模式）', async () => {
    const { data } = await registerOk(valid());
    expect(Object.keys(data).sort()).toEqual(['name', 'role', 'token']);
  });
});

describe('AC-02 多塞 role', () => {
  it('AC-02 JSON 多塞 "role": "ADMIN"，帳號還是 USER', async () => {
    const { data } = await registerOk(valid({ role: 'ADMIN' }));

    expect(data.role).toBe('USER');
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'user@cafe.test' } });
    expect(user.role).toBe('USER');
  });
});

describe('AC-03 Email 已註冊過', () => {
  it('AC-03 同一個 Email → 409', async () => {
    await registerOk(valid());
    await expectError(await post(valid({ name: '另一個人' })), 409, DUPLICATE);
    expect(await userCount()).toBe(1);
  });

  it('AC-03 大小寫不同、前後有空白 → 409', async () => {
    await registerOk(valid());
    await expectError(await post(valid({ email: '  User@Cafe.TEST  ' })), 409, DUPLICATE);
    expect(await userCount()).toBe(1);
  });

  it('AC-03 存進資料庫的 Email 是去空白、轉小寫後的值', async () => {
    await registerOk(valid({ email: '  User@Cafe.TEST  ' }));
    const users = await prisma.user.findMany({ select: { email: true } });
    expect(users).toEqual([{ email: 'user@cafe.test' }]);
  });
});

describe('AC-10 密碼存 BCrypt', () => {
  it('AC-10 資料庫裡的密碼 $2 開頭，不是明碼', async () => {
    await registerOk(valid());
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'user@cafe.test' } });
    expect(user.passwordHash.startsWith('$2')).toBe(true);
    expect(user.passwordHash).not.toContain('password123');
  });
});

describe('AC-14 同時註冊', () => {
  it('AC-14 兩個請求同時用同一個 Email → [200, 409]，資料庫只有一筆', async () => {
    const [a, b] = await Promise.all([post(valid()), post(valid({ email: ' USER@cafe.test' }))]);

    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    await expectError(loser, 409, DUPLICATE);
    expect(await userCount()).toBe(1);
  });

  it('AC-14 create 撞到 unique（P2002）→ 409，不是 500', async () => {
    const spy = vi.spyOn(prisma.user, 'create').mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    try {
      await expectError(await post(valid()), 409, DUPLICATE);
    } finally {
      spy.mockRestore();
    }
  });

  it('AC-14 跳過「先查」、真的在資料庫撞 unique → 409（確認 driver adapter 的 code 是 P2002）', async () => {
    await createUser({ email: 'user@cafe.test' });
    const spy = vi.spyOn(prisma.user, 'findUnique').mockResolvedValueOnce(null);
    try {
      await expectError(await post(valid()), 409, DUPLICATE);
    } finally {
      spy.mockRestore();
    }
    expect(await userCount()).toBe(1);
  });

  it('AC-14 其他資料庫錯誤不會被當成 409', async () => {
    const spy = vi.spyOn(prisma.user, 'create').mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Foreign key', { code: 'P2003', clientVersion: 'test' }),
    );
    try {
      await expect(register({ name: 'a', email: 'x@cafe.test', password: 'password123', phone: null })).rejects.toMatchObject({
        code: 'P2003',
      });
    } finally {
      spy.mockRestore();
    }
  });
});

describe('AC-15 姓名', () => {
  it('AC-15 只有空白 → 400 請填寫姓名，沒有新帳號', async () => {
    await expectError(await post(valid({ name: '   ' })), 400, '請填寫姓名');
    expect(await userCount()).toBe(0);
  });

  it('AC-15 21 個字 → 400 姓名最多 20 個字，沒有新帳號', async () => {
    await expectError(await post(valid({ name: '王'.repeat(21) })), 400, '姓名最多 20 個字');
    expect(await userCount()).toBe(0);
  });
});

describe('AC-16 姓名去空白、剛好 20 字', () => {
  it('AC-16 "  王小明  " → 200，存 王小明', async () => {
    const { data } = await registerOk(valid({ name: '  王小明  ' }));
    expect(data.name).toBe('王小明');
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'user@cafe.test' } });
    expect(user.name).toBe('王小明');
  });

  it('AC-16 剛好 20 個字（含 emoji）照存', async () => {
    const name = '王'.repeat(19) + '☕';
    await registerOk(valid({ name }));
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'user@cafe.test' } });
    expect(user.name).toBe(name);
  });
});

describe('AC-17 密碼長度', () => {
  it.each([
    ['空字串', '請填寫密碼', ''],
    ['7 個字元', '密碼至少要 8 個字元', '1234567'],
    ['51 個字元', '密碼最多 50 個字元', 'a'.repeat(51)],
  ])('AC-17 %s → 400 %s', async (_label, message, password) => {
    await expectError(await post(valid({ password })), 400, message);
    expect(await userCount()).toBe(0);
  });
});

describe('AC-18 密碼剛好 8／50 字元', () => {
  it.each([
    ['8 個字元', '12345678'],
    ['50 個字元', 'a'.repeat(50)],
  ])('AC-18 %s → 200', async (_label, password) => {
    await registerOk(valid({ password }));
    expect(await userCount()).toBe(1);
  });
});

describe('AC-19 手機沒填', () => {
  it.each([
    ['空字串', { phone: '' }],
    ['null', { phone: null }],
    ['不給這個欄位', {}],
  ])('AC-19 手機 %s → 200，帳號沒有手機', async (_label, over) => {
    await registerOk(valid(over));
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'user@cafe.test' } });
    expect(user.phone).toBeNull();
  });

  it('AC-19（對照）有填正確手機 → 存起來', async () => {
    await registerOk(valid({ phone: '0912345678' }));
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'user@cafe.test' } });
    expect(user.phone).toBe('0912345678');
  });
});

describe('AC-20 手機格式錯', () => {
  it.each(['0912345', '0812345678', '09123456789'])('AC-20 %s → 400 手機號碼要是 09 開頭的 10 碼數字', async (phone) => {
    await expectError(await post(valid({ phone })), 400, '手機號碼要是 09 開頭的 10 碼數字');
    expect(await userCount()).toBe(0);
  });
});

describe('AC-21 Email', () => {
  it.each([
    ['空字串', '請填寫 Email', ''],
    ['只有空白', '請填寫 Email', '   '],
    ['abc', 'Email 格式不正確', 'abc'],
    ['a@', 'Email 格式不正確', 'a@'],
  ])('AC-21 %s → 400 %s', async (_label, message, email) => {
    await expectError(await post(valid({ email })), 400, message);
    expect(await userCount()).toBe(0);
  });
});

describe('AC-23 全部錯只回第一個', () => {
  it('AC-23 姓名 ""、Email abc、密碼 123、手機 0812345678 → 400 請填寫姓名', async () => {
    const res = await post({ name: '', email: 'abc', password: '123', phone: '0812345678' });
    await expectError(res, 400, '請填寫姓名');
    expect(await userCount()).toBe(0);
  });
});

describe('AC-25 資料格式不正確', () => {
  it('AC-25 請求內容不是 JSON → 400 資料格式不正確', async () => {
    await expectError(await post('{name: 不是 JSON', true), 400, '資料格式不正確');
    expect(await userCount()).toBe(0);
  });

  it('AC-25 姓名是數字 123 → 400 資料格式不正確', async () => {
    await expectError(await post(valid({ name: 123 })), 400, '資料格式不正確');
    expect(await userCount()).toBe(0);
  });

  it('AC-25 body 是陣列（不是物件）→ 400 資料格式不正確', async () => {
    await expectError(await post([valid()]), 400, '資料格式不正確');
    expect(await userCount()).toBe(0);
  });

  // R8a v1.6（tasks T13，安全審查 F4）：原本 PostgreSQL 拒存 → 500
  it.each([
    ['姓名含 NUL', { name: '王\u0000小明' }],
    ['Email 含 NUL', { email: 'user\u0000@cafe.test' }],
  ])('AC-25 %s → 400 資料格式不正確，沒有新帳號、沒有 Set-Cookie、沒有印錯誤', async (_label, over) => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const res = await post(valid(over));
      await expectError(res, 400, '資料格式不正確');
      expect(res.headers.get('set-cookie')).toBeNull();
      expect(await userCount()).toBe(0);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});

describe('ADR-002 擋 login CSRF：Content-Type、Origin（tasks T11）', () => {
  function postWith(headers: Record<string, string>, body: unknown = valid()) {
    return POST(
      new NextRequest(`http://localhost${PATH}`, { method: 'POST', headers, body: JSON.stringify(body) }),
    );
  }

  it('AC-25 Content-Type: text/plain 送合法 JSON → 400 資料格式不正確，沒有新帳號、沒有 Set-Cookie', async () => {
    const res = await postWith({ 'content-type': 'text/plain' });
    await expectError(res, 400, '資料格式不正確');
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(await userCount()).toBe(0);
  });

  it('AC-25 Content-Type: application/json; charset=utf-8 → 200', async () => {
    await expectContract(await postWith({ 'content-type': 'application/json; charset=utf-8' }), 'post', PATH, 200);
    expect(await userCount()).toBe(1);
  });

  it('ADR-002 Origin: https://evil.example → 403 沒有權限，沒有新帳號、沒有 Set-Cookie', async () => {
    const res = await postWith({ 'content-type': 'application/json', origin: 'https://evil.example' });
    const json = await expectContract<AppResponse<null>>(res, 'post', PATH, 403);
    expect(json).toEqual({ code: 403, message: '沒有權限', data: null });
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(await userCount()).toBe(0);
  });

  it('ADR-002 Origin 是本站 → 200，有 Set-Cookie', async () => {
    const res = await postWith({ 'content-type': 'application/json', origin: 'http://localhost' });
    await expectContract(res, 'post', PATH, 200);
    expect(res.headers.get('set-cookie')).toMatch(/^session=/);
  });

  it('ADR-002 沒帶 Origin → 200（給瀏覽器以外的程式）', async () => {
    const res = await postWith({ 'content-type': 'application/json' });
    await expectContract(res, 'post', PATH, 200);
    expect(await userCount()).toBe(1);
  });
});

describe('createUser 測試工具', () => {
  it('建出來的帳號不影響註冊：別的 Email 仍可註冊', async () => {
    await createUser({ email: 'other@cafe.test' });
    await registerOk(valid());
    expect(await userCount()).toBe(2);
  });
});

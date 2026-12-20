// T2 token 與 cookie：AC-08 的 token 部分（被改過、過期 → 視為沒登入）；cookie 選項照 ADR-002。
import { UnsecuredJWT, SignJWT } from 'jose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const cookieStore = { set: vi.fn() };
vi.mock('next/headers', () => ({ cookies: async () => cookieStore }));

import { signToken, verifyToken } from '@/lib/auth/token';
import {
  SESSION_COOKIE,
  clearSessionCookie,
  sessionCookieOptions,
  setSessionCookie,
} from '@/lib/auth/session';

const SECRET = 'test-secret-0123456789-abcdefghijklmnop'; // ≥ 32 bytes
const OTHER_SECRET = 'another-secret-0123456789-abcdefghijkl';
const NOW = new Date('2026-12-14T10:00:00Z');
const NOW_S = Math.floor(NOW.getTime() / 1000);
const user = { id: 42, role: 'USER' as const };

beforeEach(() => {
  vi.stubEnv('JWT_SECRET', SECRET);
  cookieStore.set.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

// 把 JWT 的某一段改掉一個字元（避開 base64url 最後一個字元，那裡有填充位元，改了可能解出一樣的位元組）
function tamper(token: string, part: 0 | 1 | 2): string {
  const parts = token.split('.');
  const s = parts[part];
  const i = Math.floor(s.length / 2);
  parts[part] = s.slice(0, i) + (s[i] === 'A' ? 'B' : 'A') + s.slice(i + 1);
  return parts.join('.');
}

describe('signToken / verifyToken', () => {
  it('AC-08 正常簽發的 token 可以驗證，內容是會員 id 與角色', async () => {
    const token = await signToken(user, NOW);
    const payload = await verifyToken(token, NOW);
    expect(payload).toMatchObject({ userId: 42, role: 'USER' });
  });

  it('AC-08 有效期 120 分鐘：exp - iat = 7200', async () => {
    const token = await signToken({ id: 7, role: 'ADMIN' }, NOW);
    const payload = await verifyToken(token, NOW);
    expect(payload).not.toBeNull();
    expect(payload!.iat).toBe(NOW_S);
    expect(payload!.exp - payload!.iat).toBe(7200);
    expect(payload!.role).toBe('ADMIN');
  });

  it('AC-08 剛好 7200 秒內還有效', async () => {
    const token = await signToken(user, NOW);
    expect(await verifyToken(token, new Date(NOW.getTime() + 7199_000))).not.toBeNull();
  });

  it('AC-08 token 被改過一個字元（payload 或簽章）→ null', async () => {
    const token = await signToken(user, NOW);
    expect(await verifyToken(tamper(token, 1), NOW)).toBeNull();
    expect(await verifyToken(tamper(token, 2), NOW)).toBeNull();
  });

  it('AC-08 過期（+7201 秒）→ null', async () => {
    const token = await signToken(user, NOW);
    expect(await verifyToken(token, new Date(NOW.getTime() + 7201_000))).toBeNull();
  });

  it('AC-08 別的密鑰簽的 → null', async () => {
    const forged = await new SignJWT({ role: 'ADMIN' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('42')
      .setIssuedAt(NOW_S)
      .setExpirationTime(NOW_S + 7200)
      .sign(new TextEncoder().encode(OTHER_SECRET));
    expect(await verifyToken(forged, NOW)).toBeNull();
  });

  it('AC-08 alg: none（沒有簽章）→ null', async () => {
    const unsigned = new UnsecuredJWT({ role: 'ADMIN' })
      .setSubject('42')
      .setIssuedAt(NOW_S)
      .setExpirationTime(NOW_S + 7200)
      .encode();
    expect(await verifyToken(unsigned, NOW)).toBeNull();
  });

  it('AC-08 不是 JWT 的字串、空字串 → null', async () => {
    expect(await verifyToken('not-a-jwt', NOW)).toBeNull();
    expect(await verifyToken('', NOW)).toBeNull();
  });

  it('AC-08 sub 不是正整數 → null', async () => {
    const key = new TextEncoder().encode(SECRET);
    for (const sub of ['abc', '0', '-1', '1.5']) {
      const t = await new SignJWT({ role: 'USER' })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(sub)
        .setIssuedAt(NOW_S)
        .setExpirationTime(NOW_S + 7200)
        .sign(key);
      expect(await verifyToken(t, NOW), `sub=${sub}`).toBeNull();
    }
  });

  it('ADR-002 JWT_SECRET 沒設 → 簽發與驗證都丟錯', async () => {
    vi.stubEnv('JWT_SECRET', '');
    await expect(signToken(user, NOW)).rejects.toThrow(/JWT_SECRET/);
    await expect(verifyToken('x.y.z', NOW)).rejects.toThrow(/JWT_SECRET/);
    vi.stubEnv('JWT_SECRET', undefined as unknown as string);
    await expect(signToken(user, NOW)).rejects.toThrow(/JWT_SECRET/);
  });

  it('ADR-002 JWT_SECRET 短於 32 bytes → 丟錯；剛好 32 bytes 可以', async () => {
    vi.stubEnv('JWT_SECRET', 'a'.repeat(31));
    await expect(signToken(user, NOW)).rejects.toThrow(/JWT_SECRET/);
    vi.stubEnv('JWT_SECRET', 'a'.repeat(32));
    await expect(signToken(user, NOW)).resolves.toEqual(expect.any(String));
  });
});

describe('session cookie', () => {
  it('ADR-002 cookie 名稱是 session，選項 httpOnly、lax、path=/、maxAge=7200；非正式環境不加 secure', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(SESSION_COOKIE).toBe('session');
    expect(sessionCookieOptions()).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7200,
      secure: false,
    });
  });

  it('ADR-002 正式環境 cookie 加 secure', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(sessionCookieOptions()).toMatchObject({ secure: true });
  });

  it('ADR-002 setSessionCookie 用上面的選項設定 session cookie', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    await setSessionCookie('the-token');
    expect(cookieStore.set).toHaveBeenCalledWith('session', 'the-token', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7200,
      secure: false,
    });
  });

  it('ADR-002 clearSessionCookie 用同樣的 path 把 session cookie 設成立刻過期', async () => {
    await clearSessionCookie();
    expect(cookieStore.set).toHaveBeenCalledWith(
      'session',
      '',
      expect.objectContaining({ path: '/', maxAge: 0, httpOnly: true, sameSite: 'lax' }),
    );
  });
});

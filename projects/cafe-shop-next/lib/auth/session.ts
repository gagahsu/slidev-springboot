// 登入用的 cookie（ADR-002）：session；HttpOnly、SameSite=Lax、Path=/、Max-Age=7200；正式環境加 Secure。
// setSessionCookie / clearSessionCookie 用 cookies()，只能在 Route Handler 或 Server Action 裡呼叫。
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { TOKEN_TTL_SECONDS } from './token';

export const SESSION_COOKIE = 'session';

export type SessionCookieOptions = {
  httpOnly: boolean;
  sameSite: 'lax';
  path: string;
  maxAge: number;
  secure: boolean;
};

// 用函式而不是常數：secure 要看執行時的 NODE_ENV。
export function sessionCookieOptions(): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: TOKEN_TTL_SECONDS,
    secure: process.env.NODE_ENV === 'production',
  };
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions());
}

/**
 * Route Handler 用：把 session cookie 直接寫在回應的 Set-Cookie 上（NextResponse.cookies.set）。
 * 不經過 cookies()，所以直接呼叫 route 的測試（沒有 request context）也能用。
 */
export function withSessionCookie(res: Response, token: string): NextResponse {
  const out = new NextResponse(res.body, res);
  out.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return out;
}

// 用同樣的 path 等選項把值清空、maxAge 0，瀏覽器才會刪掉同一個 cookie。
export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, '', { ...sessionCookieOptions(), maxAge: 0 });
}

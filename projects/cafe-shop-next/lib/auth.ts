// 誰在登入（001 R6～R8、ADR-002、plan §3.4）。route.ts、頁面、Server Action 只呼叫這裡，不自己解析 token。
// - requireUser(req)：route.ts 用。Bearer 優先；有帶 Bearer 但驗證失敗就是 401，不退回 cookie。
//   用 cookie 認證的非 GET／HEAD 要檢查 Origin（CSRF），Bearer 不檢查。
// - requireSameOriginJson(req)：登入、註冊 API 用，擋 login CSRF（Origin、Content-Type）。
// - getSession()：頁面、Server Action 用，讀 cookies()；沒登入回 null，不丟錯。
// - requireAdminPage()／requireAdminAction()：後台頁面／後台 Server Action 用（plan §3.5）。
// 角色一律以資料庫為準（token 裡的 role 不採信）。
import { cookies } from 'next/headers';
import { forbidden, redirect } from 'next/navigation';
import { connection, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from '@/lib/auth/session';
import { verifyToken } from '@/lib/auth/token';
import { BizError } from '@/lib/http';
import { COMMON_MESSAGES } from '@/lib/messages';
import { findSessionUser } from '@/lib/services/auth';
import type { AppResponse, SessionUser } from '@/lib/types';
import { AUTH_MESSAGES } from '@/lib/validation/auth';

/** 需要登入卻沒登入（R8）：一律這句 */
export const UNAUTHORIZED_MESSAGE = COMMON_MESSAGES.unauthorized;
/** 登入了但權限不夠（R8） */
export const FORBIDDEN_MESSAGE = COMMON_MESSAGES.forbidden;

const SAFE_METHODS = new Set(['GET', 'HEAD']);

/** token → 資料庫裡的會員；被改過、過期、帳號不存在 → null（R7） */
async function userFromToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload) return null;
  return findSessionUser(payload.userId);
}

/** Authorization: Bearer xxx 的 xxx；沒有帶 Bearer 回 undefined（空字串代表有帶但沒有值） */
function bearerToken(req: NextRequest): string | undefined {
  const header = req.headers.get('authorization');
  const match = header?.match(/^Bearer(?:\s+(.*))?$/i);
  if (!match) return undefined;
  return (match[1] ?? '').trim();
}

export async function requireUser(req: NextRequest): Promise<SessionUser> {
  const bearer = bearerToken(req);
  if (bearer !== undefined) {
    // 有帶 Bearer：只看它，錯了也不退回 cookie（plan §3.4）
    const user = await userFromToken(bearer);
    if (!user) throw new BizError(401, UNAUTHORIZED_MESSAGE);
    return user;
  }

  const user = await userFromToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!user) throw new BizError(401, UNAUTHORIZED_MESSAGE);

  // cookie 會被瀏覽器自動帶上：非 GET 的請求要從本站發出（ADR-002）；沒帶 Origin 也當作不符
  if (!SAFE_METHODS.has(req.method.toUpperCase()) && req.headers.get('origin') !== req.nextUrl.origin) {
    throw new BizError(403, FORBIDDEN_MESSAGE);
  }
  return user;
}

/**
 * 登入、註冊 API 讀 body 之前呼叫（login CSRF；ADR-002 修訂 2026-12-14、tasks T11）。
 * 這兩支 API 不用 cookie 認證，但會「設定」cookie，所以：
 * 1. 有帶 Origin 而且不是本站 → 403 沒有權限；沒帶 Origin 放行（給 curl、App 等瀏覽器以外的程式）。
 * 2. Content-Type 不是 application/json（可帶 ; charset=…）→ 400 資料格式不正確（R8a）。
 *    別的網站的表單送不出這個 Content-Type；用 fetch 送會先被 CORS 預檢擋下。
 */
export function requireSameOriginJson(req: NextRequest): void {
  const origin = req.headers.get('origin');
  if (origin !== null && origin !== req.nextUrl.origin) {
    throw new BizError(403, FORBIDDEN_MESSAGE);
  }
  const mediaType = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (mediaType !== 'application/json') {
    throw new BizError(400, AUTH_MESSAGES.badRequest);
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  // 驗證 token 會讀目前時間（過期判斷）。partialPrefetching 底下 prefetch 也拿得到 cookies()，
  // 所以要先 connection()：誰在登入只在真的請求時判斷，不進 prefetch 結果
  // （node_modules/next/dist/docs/messages/next-prerender-runtime-current-time.md）。
  await connection();
  return userFromToken(store.get(SESSION_COOKIE)?.value);
}

/** 沒登入打開後台頁面要去的地方（R6、R11；AC-11） */
export const ADMIN_LOGIN_URL = '/login?next=/admin';

/**
 * 後台頁面（/admin 底下每個 page 都呼叫，不只放 layout；plan §3.5）。
 * 沒登入 → 轉到 /login?next=/admin（AC-11）；不是 ADMIN → forbidden()，由 app/forbidden.tsx 顯示 403（AC-06）。
 * redirect()、forbidden() 都是丟錯，要在 render 的路徑上 await，不能包在 try/catch 裡。
 */
export async function requireAdminPage(): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect(ADMIN_LOGIN_URL);
  if (user.role !== 'ADMIN') forbidden();
  return user;
}

export type AdminActionCheck = { ok: true; user: SessionUser } | { ok: false; response: AppResponse<null> };

/**
 * 後台 Server Action 的第一行（security-checklist S11；AC-12）：
 *   const auth = await requireAdminAction();
 *   if (!auth.ok) return auth.response;
 * 沒登入或不是 ADMIN 一律 403 沒有權限（不是 401：後台 action 只會從後台頁面發出，頁面已經擋了沒登入的人）。
 */
export async function requireAdminAction(): Promise<AdminActionCheck> {
  const user = await getSession();
  if (!user || user.role !== 'ADMIN') {
    return { ok: false, response: { code: 403, message: FORBIDDEN_MESSAGE, data: null } };
  }
  return { ok: true, user };
}

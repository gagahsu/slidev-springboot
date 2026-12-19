// POST /api/auth/login：登入（001 R4、R4a、R5、R8a；plan §3.3）。
// 只做讀 JSON、zod 整理、呼叫 service、包成 AppResponse、設 cookie（constitution §2）。公開 API。
import type { NextRequest } from 'next/server';
import { BizError, handle, ok } from '@/lib/http';
import { requireSameOriginJson } from '@/lib/auth';
import { withSessionCookie } from '@/lib/auth/session';
import { login } from '@/lib/services/auth';
import { AUTH_MESSAGES, loginInput } from '@/lib/validation/auth';

export async function POST(req: NextRequest) {
  return handle(async () => {
    // 先擋 login CSRF：別站的 Origin → 403、Content-Type 不是 JSON → 400（ADR-002、tasks T11）
    requireSameOriginJson(req);
    // 不是 JSON → 資料格式不正確（R8a）；不是物件、型別不對由 loginInput 處理
    const body: unknown = await req.json().catch(() => {
      throw new BizError(400, AUTH_MESSAGES.badRequest);
    });
    const result = await login(loginInput.parse(body));
    // 回 token，同時設 cookie（ADR-002）
    return withSessionCookie(ok(result), result.token);
  });
}

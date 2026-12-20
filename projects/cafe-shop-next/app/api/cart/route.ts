// GET /api/cart：我的購物車（003 R5、R6、R11；plan §3.5）。
// 只做 requireUser → service → 包成 AppResponse（constitution §2）；只用登入者自己的 user.id（constitution §4）。
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { handle, ok } from '@/lib/http';
import { getCart } from '@/lib/services/cart';

export async function GET(req: NextRequest) {
  return handle(async () => {
    const user = await requireUser(req);
    return ok(await getCart(user.id));
  });
}

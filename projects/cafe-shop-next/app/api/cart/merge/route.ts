// POST /api/cart/merge：登入後合併瀏覽器的購物車（003 R7；AC-09～AC-11、AC-18、AC-20；plan §3.3、§3.4、§3.6）。
// 只做 requireUser → 讀 JSON → zod（只擋整包格式）→ service → 包成 AppResponse（constitution §2）；
// 個別壞掉的行交給 mergeCart 略過；只用登入者自己的 user.id（constitution §4）；cookie 登入的 CSRF 檢查在 requireUser 裡（ADR-002）。
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { CART_MESSAGES } from '@/lib/cart/rules';
import { BizError, handle, ok } from '@/lib/http';
import { mergeCart } from '@/lib/services/cart';
import { mergeBody } from '@/lib/validation/cart';

export async function POST(req: NextRequest) {
  return handle(async () => {
    const user = await requireUser(req);
    // 不是 JSON → 資料格式不正確；items 不是陣列、沒給、超過 50 行由 mergeBody 擋（AC-20）
    const body: unknown = await req.json().catch(() => {
      throw new BizError(400, CART_MESSAGES.badRequest);
    });
    const { items } = mergeBody.parse(body);
    return ok(await mergeCart(user.id, items));
  });
}

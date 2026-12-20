// POST /api/cart/items：加入購物車（003 R1～R4；AC-01～AC-05、AC-17；plan §3.4、§3.6）。
// 只做 requireUser → 讀 JSON → zod → service → 包成 AppResponse（constitution §2）；
// 只用登入者自己的 user.id（constitution §4）；cookie 登入的 CSRF 檢查在 requireUser 裡（ADR-002）。
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { CART_MESSAGES } from '@/lib/cart/rules';
import { BizError, handle, ok } from '@/lib/http';
import { addItem } from '@/lib/services/cart';
import { cartItemRequest } from '@/lib/validation/cart';

export async function POST(req: NextRequest) {
  return handle(async () => {
    const user = await requireUser(req);
    // 不是 JSON → 資料格式不正確；型別、範圍由 cartItemRequest 處理（多帶的價格等欄位會被丟掉）
    const body: unknown = await req.json().catch(() => {
      throw new BizError(400, CART_MESSAGES.badRequest);
    });
    return ok(await addItem(user.id, cartItemRequest.parse(body)));
  });
}

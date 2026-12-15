// PUT、DELETE /api/cart/items/{variantId}：改數量、刪除（003 R2～R4、R11；AC-13、AC-16、AC-19；plan §3.4、§3.6）。
// 只做 requireUser → 讀網址與 JSON → zod → service → 包成 AppResponse（constitution §2）；
// 只用登入者自己的 user.id（constitution §4）；cookie 登入的 CSRF 檢查在 requireUser 裡（ADR-002）。
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { CART_MESSAGES } from '@/lib/cart/rules';
import { BizError, handle, ok } from '@/lib/http';
import { removeItem, setQuantity } from '@/lib/services/cart';
import { quantityBody, variantIdParam } from '@/lib/validation/cart';

type Ctx = RouteContext<'/api/cart/items/[variantId]'>;

/** 網址的 variantId 不是正整數 → 404 找不到這個規格（handle() 對 ZodError 一律回 400，所以用 safeParse 自己轉） */
async function parseVariantId(ctx: Ctx): Promise<number> {
  const parsed = variantIdParam.safeParse((await ctx.params).variantId);
  if (!parsed.success) throw new BizError(404, CART_MESSAGES.variantNotFound);
  return parsed.data;
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser(req);
    const variantId = await parseVariantId(ctx);
    const body: unknown = await req.json().catch(() => {
      throw new BizError(400, CART_MESSAGES.badRequest);
    });
    const { quantity } = quantityBody.parse(body);
    return ok(await setQuantity(user.id, variantId, quantity));
  });
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser(req);
    const variantId = await parseVariantId(ctx);
    return ok(await removeItem(user.id, variantId));
  });
}

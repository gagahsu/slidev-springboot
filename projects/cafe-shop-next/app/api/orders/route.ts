// POST /api/orders：用購物車下單；GET /api/orders：我的訂單（004 R1～R6；AC-01～AC-06、AC-12～AC-15；plan §3.2、§3.6）。
// 只做 requireUser → 讀 JSON → zod → service → 包成 AppResponse（constitution §2）；
// 只用登入者自己的 user.id（constitution §4）；cookie 登入的 CSRF 檢查在 requireUser 裡（ADR-002）。
// body 只收收件資料，多送的商品、金額被 zod 丟掉（R1、constitution §3）。
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { BizError, handle, ok } from '@/lib/http';
import { ORDER_MESSAGES } from '@/lib/orders/messages';
import { createOrder, listOrders } from '@/lib/services/orders';
import { checkoutRequest } from '@/lib/validation/orders';

export async function POST(req: NextRequest) {
  return handle(async () => {
    const user = await requireUser(req);
    const body: unknown = await req.json().catch(() => {
      throw new BizError(400, ORDER_MESSAGES.badRequest);
    });
    return ok(await createOrder(user.id, checkoutRequest.parse(body)));
  });
}

// GET /api/orders：我的訂單（R9、R11；AC-16；plan §3.7）。新的在前、不分頁。
export async function GET(req: NextRequest) {
  return handle(async () => {
    const user = await requireUser(req);
    return ok(await listOrders(user.id));
  });
}

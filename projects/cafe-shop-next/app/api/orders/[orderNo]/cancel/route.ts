// POST /api/orders/{orderNo}/cancel：客人取消（004 R7、R9；AC-07～AC-09；plan §3.7）。
// 只做 requireUser → 檢查路徑參數 → service → 包成 AppResponse（constitution §2）；只用登入者自己的 user.id（constitution §4）。
// cookie 登入的 CSRF（Origin）檢查在 requireUser 裡（ADR-002）。
// orderNo 格式不對也回 404 找不到這張訂單（不透露格式）：handle() 對 ZodError 一律回 400，所以這裡用 safeParse 自己轉。
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { BizError, handle, ok } from '@/lib/http';
import { ORDER_MESSAGES } from '@/lib/orders/messages';
import { cancelByCustomer } from '@/lib/services/orders';
import { orderNoParam } from '@/lib/validation/orders';

export async function POST(req: NextRequest, ctx: RouteContext<'/api/orders/[orderNo]/cancel'>) {
  return handle(async () => {
    const user = await requireUser(req);
    const parsed = orderNoParam.safeParse((await ctx.params).orderNo);
    if (!parsed.success) throw new BizError(404, ORDER_MESSAGES.notFound);
    return ok(await cancelByCustomer(user.id, parsed.data));
  });
}

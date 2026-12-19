// GET /api/orders/{orderNo}：訂單明細（004 R9；AC-09、AC-16；plan §3.7）。
// 只做 requireUser → 檢查路徑參數 → service → 包成 AppResponse（constitution §2）；只用登入者自己的 user.id（constitution §4）。
// orderNo 格式不對也回 404 找不到這張訂單（不透露格式）：handle() 對 ZodError 一律回 400，所以這裡用 safeParse 自己轉。
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { BizError, handle, ok } from '@/lib/http';
import { ORDER_MESSAGES } from '@/lib/orders/messages';
import { getOrder } from '@/lib/services/orders';
import { orderNoParam } from '@/lib/validation/orders';

export async function GET(req: NextRequest, ctx: RouteContext<'/api/orders/[orderNo]'>) {
  return handle(async () => {
    const user = await requireUser(req);
    const parsed = orderNoParam.safeParse((await ctx.params).orderNo);
    if (!parsed.success) throw new BizError(404, ORDER_MESSAGES.notFound);
    return ok(await getOrder(user.id, parsed.data));
  });
}

// POST /api/orders/{orderNo}/payments/ecpay：產生綠界付款表單（005 R7、R10、R15；AC-09～AC-11、AC-16、AC-20；plan §3.3）。
// 只做 requireUser → 結帳開關（503）→ 檢查路徑參數 → service → 包成 AppResponse（constitution §2）；
// 只用登入者自己的 user.id（constitution §4）；cookie 登入的 CSRF（Origin）檢查在 requireUser 裡（ADR-002）。這支沒有 body。
// orderNo 格式不對也回 404 找不到這張訂單（不透露格式）：handle() 對 ZodError 一律回 400，所以這裡用 safeParse 自己轉。
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { assertCheckoutOpen } from '@/lib/ecpay/checkout-gate';
import { BizError, handle, ok } from '@/lib/http';
import { ORDER_MESSAGES } from '@/lib/orders/messages';
import { createPayment } from '@/lib/services/payment';
import { orderNoParam } from '@/lib/validation/orders';

export async function POST(req: NextRequest, ctx: RouteContext<'/api/orders/[orderNo]/payments/ecpay'>) {
  return handle(async () => {
    const user = await requireUser(req);
    assertCheckoutOpen();
    const parsed = orderNoParam.safeParse((await ctx.params).orderNo);
    if (!parsed.success) throw new BizError(404, ORDER_MESSAGES.notFound);
    return ok(await createPayment(user.id, parsed.data, new Date()));
  });
}

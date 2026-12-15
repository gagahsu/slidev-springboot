// POST /api/payments/ecpay/notify：綠界的付款結果通知（ReturnURL；005 R3、「通知的回應」表；plan §4.1）。
// 任何人都能打：不用 requireUser；回應是純文字，不是 AppResponse，所以不用 handle()。
// 檢查和處理都在 service（constitution §2）；這裡只讀原始 body、把結果包成純文字。
// 未預期的錯誤（缺設定、資料庫斷線）→ HTTP 500 `0|Error`，綠界沒收到 1|OK 會重送。
import { loggable } from '@/lib/http';
import { NOTIFY_SYSTEM_ERROR } from '@/lib/ecpay/notify';
import { handleNotify } from '@/lib/services/payment';

function text(body: string, status: number): Response {
  return new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

export async function POST(req: Request): Promise<Response> {
  try {
    return text(await handleNotify(await req.text(), new Date()), 200);
  } catch (e) {
    // 不印 body（S12）；Prisma 的錯誤只印 name、code
    console.error('[ecpay notify] 系統錯誤', loggable(e));
    return text(NOTIFY_SYSTEM_ERROR, 500);
  }
}

// POST /api/payments/ecpay/result：付款後客人的瀏覽器回來（OrderResultURL；005 §3 第 4 步、AC-17；plan §3.4）。
// 不用登入：從綠界跨站 POST 過來不會帶 SameSite=Lax 的 cookie。只轉址、不改資料；判斷都在 service（constitution §2）。
// 用 302 而不是 next/navigation 的 redirect()：redirect() 在 Route Handler 回 307，瀏覽器會繼續用 POST 打結果頁；
// 302 讓瀏覽器改用 GET（契約 1.6.0）。Location 是站內的相對路徑。
// body 超過 16KB（16384 bytes）→ 302 /orders，不呼叫 service（不算檢查碼、不查資料庫；規格 v1.4 §3 第 4 步、T18）。
import { loggable } from '@/lib/http';
import { ECPAY_BODY_LIMIT, readBodyLimited } from '@/lib/ecpay/body';
import { resolveResultRedirect } from '@/lib/services/payment';

function found(location: string): Response {
  return new Response(null, { status: 302, headers: { Location: location } });
}

export async function POST(req: Request): Promise<Response> {
  try {
    const body = await readBodyLimited(req, ECPAY_BODY_LIMIT);
    if (body === null) {
      console.warn('[ecpay result] 拒絕：body 超過上限');
      return found('/orders');
    }
    return found(await resolveResultRedirect(body));
  } catch (e) {
    // 資料庫斷線等未預期的錯誤：客人一樣回到「我的訂單」。不印 body（S12）
    console.error('[ecpay result] 系統錯誤', loggable(e));
    return found('/orders');
  }
}

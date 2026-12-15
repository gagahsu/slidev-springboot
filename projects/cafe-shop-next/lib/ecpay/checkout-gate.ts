// 005 T5 接綠界測試環境的正式網站不開放結帳（規格 R15、AC-20；004-orders R14、AC-20；plan §3.6）。
// 用付款網址判斷，不另外加開關：正式網站「接測試環境」本身就是不能收錢的狀態。
// 本機（沒有 VERCEL_ENV）、preview 都是開的。切換綠界正式環境的那一版規格會拿掉這個檔案。
import { connection } from 'next/server';
import { isEcpayStage } from '@/lib/ecpay/config';
import { PAYMENT_MESSAGES } from '@/lib/ecpay/messages';
import { BizError } from '@/lib/http';

/** 純函式：環境變數由呼叫端傳入。production 而且付款網址是綠界測試環境 → false。 */
export function isCheckoutOpen(env: { vercelEnv?: string; cashierUrl?: string }): boolean {
  return !(env.vercelEnv === 'production' && isEcpayStage({ cashierUrl: env.cashierUrl ?? '' }));
}

/**
 * 給頁面（Server Component）用：首頁、購物車、結帳頁、訂單明細（plan §3.6）。
 * cacheComponents 下要先 await connection() 才讀 process.env，值才會在每次請求時讀、不會在 build 時固定
 * （node_modules/next/dist/docs/app/guides/self-hosting.md「Environment Variables」、app/api-reference/functions/connection.md）。
 * 呼叫的元件要放在 <Suspense> 裡。
 */
export async function checkoutOpenAtRequest(): Promise<boolean> {
  await connection();
  return isCheckoutOpen({ vercelEnv: process.env.VERCEL_ENV, cashierUrl: process.env.ECPAY_CASHIER_URL });
}

/**
 * 給 POST /api/orders、POST /api/orders/{orderNo}/payments/ecpay 在 requireUser 之後、讀 body 之前呼叫。
 * 關閉時丟 BizError(503, 線上購物即將開放)。env 給測試注入用，平常讀 process.env（runtime 讀，不在 build 時固定）。
 */
export function assertCheckoutOpen(env: Record<string, string | undefined> = process.env): void {
  if (!isCheckoutOpen({ vercelEnv: env.VERCEL_ENV, cashierUrl: env.ECPAY_CASHIER_URL })) {
    throw new BizError(503, PAYMENT_MESSAGES.checkoutClosed);
  }
}

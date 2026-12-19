// GET /api/cron/expire-orders：逾時取消（004 R8；AC-11；plan §3.4.4；契約 1.5.0）。Vercel Cron 每分鐘呼叫（vercel.json）。
// 只做「驗密鑰 → service → 包成 AppResponse」（constitution §2）。GET 會改資料，所以一開始就驗密鑰，沒過不執行。
// 一開始就讀 request header，所以是動態的，不會在 build 時被預先產生（cacheComponents；npm run build 要看到 ƒ）。
import type { NextRequest } from 'next/server';
import { verifyCronSecret } from '@/lib/auth/cron';
import { handle, ok } from '@/lib/http';
import { expireOverdueOrders } from '@/lib/services/orders';

/** 一次最多取消幾張（plan §3.4.2、§6 T-Q7） */
const BATCH_LIMIT = 200;

export async function GET(req: NextRequest) {
  return handle(async () => {
    verifyCronSecret(req.headers.get('authorization'));
    const result = await expireOverdueOrders(new Date(), BATCH_LIMIT);
    // 部署後在 Vercel 的紀錄看得到有沒有在跑、取消了幾張（失敗不重試，要靠人看）
    console.info('逾時取消', result);
    return ok(result);
  });
}

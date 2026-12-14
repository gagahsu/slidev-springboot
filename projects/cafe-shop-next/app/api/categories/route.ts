// GET /api/categories：分類列表（002 R5、AC-07；plan §3.5）。
// 只做呼叫快取／service、包成 AppResponse（constitution §2）；公開 API，不看登入（AC-07）。
import { connection } from 'next/server';
import { getCachedCategories } from '@/lib/cache/categories';
import { handle, ok } from '@/lib/http';

export async function GET() {
  // cacheComponents 下，沒讀 request 的 GET 會在 build 時預先產生（就會在 build 時連資料庫）。
  // 先等真的請求進來再執行；資料快取交給 getCachedCategories 的 'use cache'。
  // 放在 handle() 外面：prerender 時 connection() 的中斷不能被 handle 的 try/catch 吃掉變成 500。
  await connection();
  return handle(async () => ok(await getCachedCategories()));
}

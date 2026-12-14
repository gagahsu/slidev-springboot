// 暫時的後台首頁（001 AC-06、AC-07、AC-11；plan §3.5）。006 會換掉，但第一行的 requireAdminPage() 要留著。
import { requireAdminPage } from '@/lib/auth';

// 權限要在回應開始前決定，HTTP 狀態才會是 403／307（串流開始後就固定是 200）。
// 所以不包 <Suspense>，讓這頁在每次請求時整頁算完再送出（node_modules/next/dist/docs/messages/blocking-prerender-runtime.md）。
export const instant = false;

export default async function AdminPage() {
  const admin = await requireAdminPage();
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold">後台</h1>
      <p className="mt-2">{admin.name}，你好。</p>
    </main>
  );
}

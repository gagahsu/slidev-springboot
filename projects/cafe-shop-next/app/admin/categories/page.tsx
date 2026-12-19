// 後台：分類管理（規格 006 R2c；plan §3.8.1）。
// 第一行 requireAdminPage()：沒登入轉 /login?next=/admin、USER 看 403（AC-07）；不靠 layout。
// instant = false：權限要在回應開始前決定（HTTP 狀態才會是 307／403），整頁在請求時算完，不包 <Suspense>
// （node_modules/next/dist/docs/messages/blocking-prerender-runtime.md）。
// 分類用沒有快取的 listCategories()：店長改完要馬上看到資料庫裡的值，不經過前台的 'use cache'。
import { CategoryManager } from '@/components/admin/CategoryManager';
import { requireAdminPage } from '@/lib/auth';
import { listCategories } from '@/lib/services/catalog';

export const instant = false;

export default async function AdminCategoriesPage() {
  await requireAdminPage();
  const categories = await listCategories();
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold">分類管理</h1>
      <CategoryManager categories={categories} />
    </main>
  );
}

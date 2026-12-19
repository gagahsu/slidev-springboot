// 後台：商品列表（規格 006 R1；plan §3.8.1）。含下架的商品。
// 第一行 requireAdminPage()：沒登入轉 /login?next=/admin、USER 看 403（AC-07）；不靠 layout。
// instant = false：權限要在回應開始前決定，整頁在請求時算完，不包 <Suspense>（docs/messages/blocking-prerender-runtime.md）。
import Link from 'next/link';
import { requireAdminPage } from '@/lib/auth';
import { listAdminProducts } from '@/lib/services/admin-products';

export const instant = false;

export default async function AdminProductsPage() {
  await requireAdminPage();
  const products = await listAdminProducts();
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">商品</h1>
        <Link href="/admin/products/new" className="rounded border border-black/20 px-3 py-1.5 text-sm dark:border-white/25">
          新增商品
        </Link>
      </div>
      {products.length === 0 ? (
        <p className="mt-6 text-zinc-500">還沒有商品。</p>
      ) : (
        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="border-b border-black/10 text-left text-zinc-500 dark:border-white/15">
              <th className="py-2 font-normal">商品</th>
              <th className="py-2 font-normal">分類</th>
              <th className="py-2 font-normal">起始價</th>
              <th className="py-2 font-normal">規格數</th>
              <th className="py-2 font-normal">庫存合計</th>
              <th className="py-2 font-normal">狀態</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b border-black/5 dark:border-white/10" data-testid="admin-product-row">
                <td className="py-2">
                  <Link href={`/admin/products/${p.id}`} className="hover:underline">
                    {p.name}
                  </Link>
                </td>
                <td className="py-2">{p.categoryName}</td>
                <td className="py-2">NT$ {p.minPrice.toLocaleString('zh-TW')}</td>
                <td className="py-2">{p.variantCount}</td>
                <td className="py-2">{p.totalStock}</td>
                <td className="py-2">{p.status === 'ON_SALE' ? '上架中' : '已下架'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}

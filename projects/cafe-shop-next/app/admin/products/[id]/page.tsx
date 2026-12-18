// 後台：編輯商品、上下架、改庫存（規格 006 R1、R2、R2b；plan §3.2、§3.3、§3.8.1）。第一行 requireAdminPage()、instant = false（同商品列表）。
// params 在 instant = false 的頁面直接 await，不另外包 <Suspense>（plan §3.8.1）。
// id 不是正整數、找不到 → notFound()。下架的商品也能編輯。
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ImagePicker } from '@/components/admin/ImagePicker';
import { ProductForm } from '@/components/admin/ProductForm';
import { ProductStatusButton } from '@/components/admin/ProductStatusButton';
import { VariantStockForm } from '@/components/admin/VariantStockForm';
import { requireAdminPage } from '@/lib/auth';
import { BizError } from '@/lib/http';
import { getAdminProduct } from '@/lib/services/admin-products';
import { listCategories } from '@/lib/services/catalog';
import type { AdminProduct } from '@/lib/types';

export const instant = false;

const MAX_INT4 = 2_147_483_647;

async function loadProduct(raw: string): Promise<AdminProduct> {
  const id = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(id) || id < 1 || id > MAX_INT4) notFound();
  try {
    return await getAdminProduct(id);
  } catch (e) {
    if (e instanceof BizError && e.status === 404) notFound();
    throw e;
  }
}

export default async function AdminEditProductPage({ params }: PageProps<'/admin/products/[id]'>) {
  await requireAdminPage();
  const { id } = await params;
  const [product, categories] = await Promise.all([loadProduct(id), listCategories()]);
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <Link href="/admin/products" className="text-sm text-zinc-500 hover:underline">
        ← 回商品列表
      </Link>
      <h1 className="mt-2 text-2xl font-bold">{product.name}</h1>
      <div className="mt-4">
        <ProductStatusButton key={product.status} productId={product.id} status={product.status} />
      </div>
      {/* 用商品內容當 key：儲存成功、refresh() 之後換成新的表單（新規格有了 id） */}
      <ProductForm key={JSON.stringify(product)} categories={categories} product={product} />
      <section className="mt-10">
        <h2 className="text-lg font-bold">圖片</h2>
        {/* 一個商品一張圖，換圖時舊的刪掉（R3）。上傳前在瀏覽器縮小（plan §3.5.4） */}
        <div className="mt-2">
          <ImagePicker productId={product.id} productName={product.name} imageUrl={product.imageUrl} />
        </div>
      </section>
      <section className="mt-10">
        <h2 className="text-lg font-bold">庫存</h2>
        <p className="mt-1 text-sm text-zinc-500">填現在有幾包。送出前如果有客人下單或取消，會請你重新整理後再改。</p>
        <div className="mt-2 divide-y divide-black/10 dark:divide-white/15">
          {product.variants.map((v) => (
            <VariantStockForm key={`${v.id}-${v.stock}`} productId={product.id} variant={v} />
          ))}
        </div>
      </section>
    </main>
  );
}

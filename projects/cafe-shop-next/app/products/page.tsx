// 商品列表頁 /products（002 R1～R4；plan §3.6）。
// Server Component 直接呼叫 service／快取，不打自己的 API、不直接用 Prisma（constitution §2）。
// cacheComponents：searchParams 是請求時才知道的資料，page 本身不 await，交給 <Suspense> 裡的元件讀，
// 標題留在靜態外殼（Next 16 docs：getting-started/caching.md「Maximizing the static shell」）。
import type { Metadata } from 'next';
import { io } from 'next/cache';
import { Suspense } from 'react';
import { CategoryLinks } from '@/components/catalog/CategoryLinks';
import { Pagination } from '@/components/catalog/Pagination';
import { ProductCard } from '@/components/catalog/ProductCard';
import { SearchBox } from '@/components/catalog/SearchBox';
import { SortLinks } from '@/components/catalog/SortLinks';
import { getCachedCategories } from '@/lib/cache/categories';
import { listProducts } from '@/lib/services/catalog';
import { parseProductListQuery } from '@/lib/validation/catalog';

export const metadata: Metadata = { title: '商品' };

export default function ProductsPage({ searchParams }: PageProps<'/products'>) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold">商品</h1>
      <Suspense fallback={<p className="text-zinc-500">載入中…</p>}>
        <ProductList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ProductList({ searchParams }: Pick<PageProps<'/products'>, 'searchParams'>) {
  // 網址亂打也不會壞：不合理的值一律回到預設值（plan §3.2）
  const query = parseProductListQuery(await searchParams);
  // partialPrefetching 開著時 searchParams 在 runtime prerender 就拿得到，接著 Prisma 會同步呼叫 crypto.randomUUID()，
  // 會觸發 blocking-prerender-crypto。先 await io()，讓查詢只在真正的請求時執行（docs: functions/io.md「Synchronous IO after request data」）。
  await io();
  const [categories, result] = await Promise.all([getCachedCategories(), listProducts(query)]);

  return (
    <>
      <SearchBox query={query} />
      <CategoryLinks categories={categories} query={query} />
      <SortLinks query={query} />
      {result.content.length === 0 ? (
        <p className="py-12 text-center text-zinc-500">找不到符合的商品</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {result.content.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </ul>
      )}
      <Pagination query={query} totalPages={result.totalPages} />
    </>
  );
}

import type { ProductListQuery } from '@/lib/validation/catalog';

/**
 * 搜尋框：一般的 GET 表單，不需要 client 端 JS（plan §3.6）。
 * 保留目前的分類與排序，換關鍵字就回到第 0 頁（不帶 page）。
 */
export function SearchBox({ query }: { query: ProductListQuery }) {
  return (
    <form method="get" action="/products" role="search" className="flex gap-2">
      <input
        type="search"
        name="keyword"
        aria-label="搜尋商品"
        placeholder="搜尋商品名稱"
        defaultValue={query.keyword ?? ''}
        className="flex-1 rounded border border-black/20 px-3 py-1.5 dark:border-white/25 dark:bg-transparent"
      />
      {query.categoryId !== undefined && <input type="hidden" name="categoryId" value={query.categoryId} />}
      {query.sort !== undefined && <input type="hidden" name="sort" value={query.sort} />}
      <button type="submit" className="rounded bg-foreground px-4 py-1.5 text-background">
        搜尋
      </button>
    </form>
  );
}

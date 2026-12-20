import Link from 'next/link';
import type { ProductListQuery } from '@/lib/validation/catalog';
import { productsHref } from './href';

/** 分頁：上一頁、頁碼、下一頁。page 從 0 開始（R3），畫面上顯示從 1 開始。 */
export function Pagination({ query, totalPages }: { query: ProductListQuery; totalPages: number }) {
  if (totalPages <= 1) return null;
  const { page } = query;
  const pages = Array.from({ length: totalPages }, (_, i) => i);
  return (
    <nav aria-label="分頁" className="flex items-center justify-center gap-2 text-sm">
      {page > 0 && page < totalPages && <Link href={productsHref(query, { page: page - 1 })}>上一頁</Link>}
      {pages.map((p) =>
        p === page ? (
          <span key={p} aria-current="page" className="rounded bg-foreground px-2 py-0.5 text-background">
            {p + 1}
          </span>
        ) : (
          <Link key={p} href={productsHref(query, { page: p })} aria-label={`第 ${p + 1} 頁`} className="px-2 py-0.5">
            {p + 1}
          </Link>
        ),
      )}
      {page < totalPages - 1 && <Link href={productsHref(query, { page: page + 1 })}>下一頁</Link>}
    </nav>
  );
}

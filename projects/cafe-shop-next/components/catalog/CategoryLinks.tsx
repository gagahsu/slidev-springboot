import Link from 'next/link';
import type { Category } from '@/lib/types';
import type { ProductListQuery } from '@/lib/validation/catalog';
import { productsHref } from './href';

/** 分類篩選連結；保留關鍵字與排序，換分類回到第 0 頁 */
export function CategoryLinks({ categories, query }: { categories: Category[]; query: ProductListQuery }) {
  const items = [{ id: undefined, name: '全部' }, ...categories];
  return (
    <nav aria-label="分類">
      <ul className="flex flex-wrap gap-2">
        {items.map((c) => {
          const active = c.id === query.categoryId;
          return (
            <li key={c.id ?? 'all'}>
              <Link
                href={productsHref(query, { categoryId: c.id, page: 0 })}
                aria-current={active ? 'page' : undefined}
                className={`rounded-full border px-3 py-1 text-sm ${active ? 'border-foreground bg-foreground text-background' : 'border-black/20 dark:border-white/25'}`}
              >
                {c.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

import Link from 'next/link';
import type { ProductListQuery, ProductSort } from '@/lib/validation/catalog';
import { productsHref } from './href';

// undefined = 店家設定的順序（R2）
const SORTS: { value: ProductSort | undefined; label: string }[] = [
  { value: undefined, label: '推薦' },
  { value: 'price,asc', label: '價格低到高' },
  { value: 'price,desc', label: '價格高到低' },
  { value: 'createdAt,desc', label: '最新上架' },
];

/** 排序連結；保留關鍵字與分類，換排序回到第 0 頁 */
export function SortLinks({ query }: { query: ProductListQuery }) {
  return (
    <nav aria-label="排序">
      <ul className="flex flex-wrap gap-3 text-sm">
        {SORTS.map((s) => {
          const active = s.value === query.sort;
          return (
            <li key={s.value ?? 'default'}>
              <Link
                href={productsHref(query, { sort: s.value, page: 0 })}
                aria-current={active ? 'page' : undefined}
                className={active ? 'font-semibold underline' : 'text-zinc-500 hover:underline'}
              >
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

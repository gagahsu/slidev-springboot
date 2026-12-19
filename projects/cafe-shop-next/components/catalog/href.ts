// 列表頁的狀態全部放在網址（plan §3.6）。這裡從「已整理過的查詢條件」組出連結，
// 只帶跟預設值不同的參數，網址才乾淨。
import { DEFAULT_PAGE, DEFAULT_SIZE, type ProductListQuery } from '@/lib/validation/catalog';

export function productsHref(query: ProductListQuery, change: Partial<ProductListQuery> = {}): string {
  const q = { ...query, ...change };
  const params = new URLSearchParams();
  if (q.keyword !== undefined) params.set('keyword', q.keyword);
  if (q.categoryId !== undefined) params.set('categoryId', String(q.categoryId));
  if (q.sort !== undefined) params.set('sort', q.sort);
  if (q.size !== DEFAULT_SIZE) params.set('size', String(q.size));
  if (q.page !== DEFAULT_PAGE) params.set('page', String(q.page));
  const s = params.toString();
  return s ? `/products?${s}` : '/products';
}

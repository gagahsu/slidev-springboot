// 分類快取（002 R5、AC-08；plan §3.5）。
// 分類很少變，用 'use cache' 快取；006 的分類 Server Action 改完呼叫 updateTag(CATEGORIES_TAG) 清掉。
// 'use cache' 只在 Next.js 執行環境有作用，所以快取行為由 Playwright 測（T9）；listCategories() 本身由整合測試測。
import { cacheLife, cacheTag } from 'next/cache';
import { listCategories } from '@/lib/services/catalog';
import type { Category } from '@/lib/types';

/** 006 改分類後要清的快取標籤 */
export const CATEGORIES_TAG = 'categories';

export async function getCachedCategories(): Promise<Category[]> {
  'use cache';
  cacheTag(CATEGORIES_TAG);
  cacheLife('days');
  return listCategories();
}

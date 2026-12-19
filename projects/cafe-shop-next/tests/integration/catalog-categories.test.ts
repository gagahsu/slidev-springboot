// GET /api/categories（002 AC-07；AC-08 的快取部分；plan §3.5）
// 測 listCategories（沒有快取的 service）與 route 的 GET，都用 expectContract 檢查回應符合 openapi.yaml。
//
// Vitest 不是 Next.js 執行環境：connection() 會丟「outside a request scope」，cacheTag／cacheLife 會丟
// 「only available with the cacheComponents config」，'use cache' 也沒有作用。所以這裡把它們換成什麼都不做，
// 只驗 route 回的資料與契約；快取被清掉（AC-08）由 T9 的 Playwright 測試對真的伺服器驗。
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: async () => {},
}));
vi.mock('next/cache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/cache')>()),
  cacheTag: () => {},
  cacheLife: () => {},
}));

import { GET } from '@/app/api/categories/route';
import { CATEGORIES_TAG } from '@/lib/cache/categories';
import { ok } from '@/lib/http';
import { listCategories } from '@/lib/services/catalog';
import { expectContract } from '../helpers/contract';
import { resetDb } from './helpers/db';
import { createCategory, createProduct } from './helpers/catalog-fixtures';
import type { AppResponse, Category } from '@/lib/types';

async function callRoute() {
  const body = await expectContract<AppResponse<Category[]>>(await GET(), 'get', '/api/categories', 200);
  return body.data!;
}

beforeEach(async () => {
  await resetDb();
});

describe('AC-07 listCategories（service）', () => {
  it('AC-07 依 sortOrder 排，sortOrder 一樣時依 id', async () => {
    await createCategory('器材', 2);
    await createCategory('濾掛包', 1);
    await createCategory('咖啡豆', 0);
    await createCategory('禮盒', 1);

    const cats = await listCategories();

    expect(cats.map((c) => c.name)).toEqual(['咖啡豆', '濾掛包', '禮盒', '器材']);
  });

  it('AC-07 只回 id、name、sortOrder（符合契約，多一個欄位就失敗）', async () => {
    const c = await createCategory('咖啡豆', 3);
    await createProduct({ categoryId: c.id, name: '耶加雪菲' });

    const cats = await listCategories();
    // 包成 AppResponse 用嚴格模式的契約驗：createdAt／updatedAt／products 跑出來就會被擋
    await expectContract(ok(cats), 'get', '/api/categories', 200);

    expect(cats).toEqual([{ id: c.id, name: '咖啡豆', sortOrder: 3 }]);
  });

  it('AC-07 沒有分類：空陣列', async () => {
    expect(await listCategories()).toEqual([]);
  });
});

describe('AC-07 GET /api/categories 不登入', () => {
  it('AC-07 不帶 token／cookie：200，依 sortOrder 排', async () => {
    const bean = await createCategory('咖啡豆', 1);
    const gear = await createCategory('器材', 2);
    const drip = await createCategory('濾掛包', 0);

    expect(await callRoute()).toEqual([
      { id: drip.id, name: '濾掛包', sortOrder: 0 },
      { id: bean.id, name: '咖啡豆', sortOrder: 1 },
      { id: gear.id, name: '器材', sortOrder: 2 },
    ]);
  });

  it('AC-07 沒有分類：200，data 是空陣列', async () => {
    expect(await callRoute()).toEqual([]);
  });
});

describe('AC-08 快取的標籤', () => {
  it('AC-08 CATEGORIES_TAG 是 categories（006 改分類後用 updateTag 清掉）', () => {
    expect(CATEGORIES_TAG).toBe('categories');
  });
});

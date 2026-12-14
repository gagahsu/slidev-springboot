// GET /api/products/{id}（002 AC-06、AC-07；plan §3.3）
// 直接呼叫 route 的 GET，不開伺服器；200 與 404 都用 expectContract 檢查回應符合 openapi.yaml。
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/products/[id]/route';
import { expectContract } from '../helpers/contract';
import { resetDb } from './helpers/db';
import { createCategory, createProduct } from './helpers/catalog-fixtures';
import type { AppResponse, ProductDetail } from '@/lib/types';

const NOT_FOUND = '找不到這個商品';

function call(id: string | number, init?: { headers?: Record<string, string> }) {
  const req = new NextRequest(`http://localhost/api/products/${id}`, init);
  return GET(req, { params: Promise.resolve({ id: String(id) }) });
}

async function detail(id: string | number, init?: { headers?: Record<string, string> }) {
  const body = await expectContract<AppResponse<ProductDetail>>(await call(id, init), 'get', '/api/products/{id}', 200);
  return body.data!;
}

async function expectNotFound(id: string | number) {
  const body = await expectContract<AppResponse>(await call(id), 'get', '/api/products/{id}', 404);
  expect(body).toEqual({ code: 404, message: NOT_FOUND, data: null });
}

let beanId: number;

beforeEach(async () => {
  await resetDb();
  beanId = (await createCategory('咖啡豆', 1)).id;
});

describe('AC-06 查不到的商品一律 404', () => {
  it('AC-06 查下架商品的明細：404 找不到這個商品', async () => {
    const p = await createProduct({ categoryId: beanId, name: '下架的豆子', status: 'OFF_SHELF' });

    await expectNotFound(p.id);
  });

  it('AC-06 不存在的 id：404 找不到這個商品', async () => {
    const p = await createProduct({ categoryId: beanId, name: '耶加雪菲' });

    await expectNotFound(p.id + 1000);
  });

  it.each(['abc', '1.5', '0', '-1', '99999999999'])('AC-06 id=%s（不是合理的正整數）：404 找不到這個商品', async (id) => {
    await expectNotFound(id);
  });
});

describe('AC-06 明細內容（R4）', () => {
  it('AC-06 上架商品回明細：分類名稱、起始價、圖片、描述、sortOrder', async () => {
    const p = await createProduct({
      categoryId: beanId,
      name: '耶加雪菲',
      description: '花香、柑橘',
      imageUrl: '/uploads/yirga.jpg',
      sortOrder: 3,
      variants: [
        { name: '半磅', price: 450, stock: 5 },
        { name: '一磅', price: 800, stock: 0 },
      ],
    });

    const d = await detail(p.id);

    expect(d).toMatchObject({
      id: p.id,
      categoryId: beanId,
      categoryName: '咖啡豆',
      name: '耶加雪菲',
      description: '花香、柑橘',
      imageUrl: '/uploads/yirga.jpg',
      status: 'ON_SALE',
      sortOrder: 3,
      price: 450,
    });
    expect(d.variants.map((v) => ({ name: v.name, price: v.price, stock: v.stock }))).toEqual([
      { name: '半磅', price: 450, stock: 5 },
      { name: '一磅', price: 800, stock: 0 },
    ]);
    expect(d.variants.every((v) => typeof v.id === 'number' && v.sku.startsWith('TEST-'))).toBe(true);
  });

  it('AC-06 不列已刪除的規格', async () => {
    const p = await createProduct({
      categoryId: beanId,
      name: '耶加雪菲',
      variants: [
        { name: '半磅', price: 450 },
        { name: '已刪除的一磅', price: 100, deleted: true },
        { name: '一磅', price: 800 },
      ],
    });

    const d = await detail(p.id);

    expect(d.variants.map((v) => v.name)).toEqual(['半磅', '一磅']);
    expect(d.price).toBe(450);
  });

  it('AC-06 規格依 sortOrder 排', async () => {
    const p = await createProduct({
      categoryId: beanId,
      name: '耶加雪菲',
      variants: [
        { name: '一磅', price: 800, sortOrder: 2 },
        { name: '濾掛', price: 50, sortOrder: 0 },
        { name: '半磅', price: 450, sortOrder: 1 },
      ],
    });

    const d = await detail(p.id);

    expect(d.variants.map((v) => v.name)).toEqual(['濾掛', '半磅', '一磅']);
  });
});

describe('AC-07 不登入', () => {
  it('AC-07 不帶 token／cookie 查明細：200', async () => {
    const p = await createProduct({ categoryId: beanId, name: '耶加雪菲' });

    expect((await detail(p.id)).name).toBe('耶加雪菲');
  });

  it('AC-07 帶了亂寫的 token 也照樣 200（公開 API 不看登入）', async () => {
    const p = await createProduct({ categoryId: beanId, name: '耶加雪菲' });

    const d = await detail(p.id, { headers: { authorization: 'Bearer garbage' } });

    expect(d.name).toBe('耶加雪菲');
  });
});

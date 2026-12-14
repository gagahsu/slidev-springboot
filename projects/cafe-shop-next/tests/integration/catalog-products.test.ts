// GET /api/products（002 AC-01..AC-05、AC-07；plan §3.1、§3.2）
// 直接呼叫 route 的 GET，不開伺服器；每個測試都用 expectContract 檢查回應符合 openapi.yaml。
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/products/route';
import { expectContract } from '../helpers/contract';
import { resetDb } from './helpers/db';
import { createCategory, createManyProducts, createProduct } from './helpers/catalog-fixtures';
import type { AppResponse, ProductPage } from '@/lib/types';

async function list(query = '', init?: { headers?: Record<string, string> }) {
  const res = await GET(new NextRequest(`http://localhost/api/products${query}`, init));
  const body = await expectContract<AppResponse<ProductPage>>(res, 'get', '/api/products', 200);
  return body.data!;
}

const names = (page: ProductPage) => page.content.map((p) => p.name);

let beanId: number;
let gearId: number;

beforeEach(async () => {
  await resetDb();
  beanId = (await createCategory('咖啡豆', 1)).id;
  gearId = (await createCategory('器材', 2)).id;
});

describe('AC-01 不帶參數查列表', () => {
  it('AC-01 只有上架商品，每頁 12 筆，page = 0', async () => {
    await createManyProducts(beanId, 13);
    await createProduct({ categoryId: beanId, name: '下架的豆子', status: 'OFF_SHELF', sortOrder: 0 });

    const page = await list();

    expect(page.page).toBe(0);
    expect(page.size).toBe(12);
    expect(page.content).toHaveLength(12);
    expect(page.totalElements).toBe(13);
    expect(page.totalPages).toBe(2);
    expect(names(page)).not.toContain('下架的豆子');
    expect(page.content.every((p) => p.status === 'ON_SALE')).toBe(true);
  });

  it('AC-01 第二頁是剩下的 1 筆，跟第一頁不重複', async () => {
    await createManyProducts(beanId, 13);

    const first = await list('?page=0');
    const second = await list('?page=1');

    expect(second.page).toBe(1);
    expect(names(second)).toEqual(['商品13']);
    expect(names(first)).not.toContain('商品13');
  });

  it('AC-01 page 超過最後一頁：content 是空的，totalElements／totalPages 照實', async () => {
    await createManyProducts(beanId, 13);

    const page = await list('?page=5');

    expect(page.content).toEqual([]);
    expect(page.page).toBe(5);
    expect(page.totalElements).toBe(13);
    expect(page.totalPages).toBe(2);
  });

  it('AC-01 每個商品帶分類名稱、起始價、圖片與描述', async () => {
    await createProduct({
      categoryId: gearId,
      name: '手沖壺',
      description: '細口壺',
      imageUrl: '/uploads/kettle.jpg',
      variants: [{ price: 1200, stock: 3 }],
    });

    const [item] = (await list()).content;

    expect(item).toMatchObject({
      categoryId: gearId,
      categoryName: '器材',
      name: '手沖壺',
      description: '細口壺',
      imageUrl: '/uploads/kettle.jpg',
      price: 1200,
      status: 'ON_SALE',
      soldOut: false,
    });
  });

  it('AC-01 soldOut：沒被刪除的規格庫存全是 0 才算售完（已刪除的規格有庫存也不算）', async () => {
    await createProduct({
      categoryId: beanId,
      name: '全部售完',
      sortOrder: 1,
      variants: [
        { price: 300, stock: 0 },
        { price: 500, stock: 0 },
        { price: 100, stock: 99, deleted: true },
      ],
    });
    await createProduct({
      categoryId: beanId,
      name: '還有一種有貨',
      sortOrder: 2,
      variants: [
        { price: 300, stock: 0 },
        { price: 500, stock: 1 },
      ],
    });

    const page = await list();
    const soldOut = Object.fromEntries(page.content.map((p) => [p.name, p.soldOut]));

    expect(soldOut).toEqual({ 全部售完: true, 還有一種有貨: false });
  });

  it('AC-01 categoryId 篩選：只回那個分類的商品', async () => {
    await createProduct({ categoryId: beanId, name: '耶加雪菲', sortOrder: 1 });
    await createProduct({ categoryId: gearId, name: '手沖壺', sortOrder: 2 });

    const page = await list(`?categoryId=${gearId}`);

    expect(names(page)).toEqual(['手沖壺']);
    expect(page.totalElements).toBe(1);
  });

  it('AC-01 categoryId 不合理（abc）就不篩選', async () => {
    await createProduct({ categoryId: beanId, name: '耶加雪菲', sortOrder: 1 });
    await createProduct({ categoryId: gearId, name: '手沖壺', sortOrder: 2 });

    const page = await list('?categoryId=abc');

    expect(names(page)).toEqual(['耶加雪菲', '手沖壺']);
  });
});

describe('AC-02 keyword', () => {
  beforeEach(async () => {
    await createProduct({ categoryId: beanId, name: '衣索比亞 耶加雪菲', sortOrder: 1 });
    await createProduct({ categoryId: beanId, name: '耶加雪菲 濾掛包', sortOrder: 2 });
    await createProduct({ categoryId: beanId, name: '哥倫比亞', sortOrder: 3 });
    await createProduct({ categoryId: beanId, name: '下架的耶加', status: 'OFF_SHELF', sortOrder: 4 });
    await createProduct({ categoryId: gearId, name: 'Hario V60 濾杯', sortOrder: 5 });
    await createProduct({ categoryId: gearId, name: '100% 阿拉比卡', sortOrder: 6 });
    await createProduct({ categoryId: gearId, name: 'drip_bag 濾掛', sortOrder: 7 });
  });

  it('AC-02 keyword=耶加：只有名稱含「耶加」的上架商品', async () => {
    const page = await list(`?keyword=${encodeURIComponent('耶加')}`);

    expect(names(page)).toEqual(['衣索比亞 耶加雪菲', '耶加雪菲 濾掛包']);
    expect(page.totalElements).toBe(2);
  });

  it('AC-02 keyword 前後有空白：去掉後再搜尋', async () => {
    const page = await list(`?keyword=${encodeURIComponent('  耶加 ')}`);

    expect(names(page)).toEqual(['衣索比亞 耶加雪菲', '耶加雪菲 濾掛包']);
  });

  it('AC-02 keyword 不分大小寫', async () => {
    const page = await list('?keyword=hARIO');

    expect(names(page)).toEqual(['Hario V60 濾杯']);
  });

  it('AC-02 keyword=% 只找名稱含「%」的，不會變成萬用字元回全部', async () => {
    const page = await list(`?keyword=${encodeURIComponent('%')}`);

    expect(names(page)).toEqual(['100% 阿拉比卡']);
  });

  it('AC-02 keyword=_ 只找名稱含「_」的，不會變成萬用字元', async () => {
    const page = await list('?keyword=_');

    expect(names(page)).toEqual(['drip_bag 濾掛']);
  });

  it('AC-02 keyword 跟 categoryId 一起用：兩個條件都要符合', async () => {
    const page = await list(`?keyword=${encodeURIComponent('濾')}&categoryId=${gearId}`);

    expect(names(page)).toEqual(['Hario V60 濾杯', 'drip_bag 濾掛']);
  });

  it('AC-02 keyword 只有空白：不篩選', async () => {
    const page = await list(`?keyword=${encodeURIComponent('   ')}`);

    expect(page.totalElements).toBe(6);
  });
});

describe('AC-03 排序', () => {
  beforeEach(async () => {
    // 起始價：A = 300（已刪除的 50 不算；庫存 0 也算）、B = 200、C = 450
    await createProduct({
      categoryId: beanId,
      name: 'A',
      sortOrder: 3,
      createdAt: new Date('2026-12-01T00:00:00Z'),
      variants: [
        { price: 50, stock: 10, deleted: true },
        { price: 300, stock: 0 },
        { price: 600, stock: 5 },
      ],
    });
    await createProduct({
      categoryId: beanId,
      name: 'B',
      sortOrder: 1,
      createdAt: new Date('2026-12-03T00:00:00Z'),
      variants: [{ price: 200, stock: 5 }],
    });
    await createProduct({
      categoryId: beanId,
      name: 'C',
      sortOrder: 2,
      createdAt: new Date('2026-12-02T00:00:00Z'),
      variants: [
        { price: 450, stock: 5 },
        { price: 800, stock: 5 },
      ],
    });
  });

  it('AC-03 sort=price,asc：起始價由低到高', async () => {
    const page = await list('?sort=price,asc');

    expect(page.content.map((p) => [p.name, p.price])).toEqual([
      ['B', 200],
      ['A', 300],
      ['C', 450],
    ]);
  });

  it('AC-03 起始價不看已刪除的規格、不管庫存（002 R4 v1.1）', async () => {
    const page = await list('?sort=price,asc');
    const a = page.content.find((p) => p.name === 'A');

    expect(a?.price).toBe(300);
  });

  it('AC-03 sort=price,desc：起始價由高到低', async () => {
    const page = await list('?sort=price,desc');

    expect(names(page)).toEqual(['C', 'A', 'B']);
  });

  it('AC-03 sort=createdAt,desc：新的在前', async () => {
    const page = await list('?sort=createdAt,desc');

    expect(names(page)).toEqual(['B', 'C', 'A']);
  });

  it('AC-03 起始價一樣時用 id 排，換頁順序穩定', async () => {
    await createProduct({ categoryId: beanId, name: 'D', sortOrder: 4, variants: [{ price: 200 }] });

    const first = await list('?sort=price,asc&size=1&page=0');
    const second = await list('?sort=price,asc&size=1&page=1');

    expect(names(first)).toEqual(['B']);
    expect(names(second)).toEqual(['D']);
  });
});

describe('AC-04 排序亂寫', () => {
  it('AC-04 sort=亂寫：200，用店家設定的順序（sortOrder）', async () => {
    await createProduct({ categoryId: beanId, name: '第三', sortOrder: 3, variants: [{ price: 100 }] });
    await createProduct({ categoryId: beanId, name: '第一', sortOrder: 1, variants: [{ price: 900 }] });
    await createProduct({ categoryId: beanId, name: '第二', sortOrder: 2, variants: [{ price: 500 }] });

    const page = await list(`?sort=${encodeURIComponent('亂寫')}`);

    expect(names(page)).toEqual(['第一', '第二', '第三']);
  });

  it('AC-04 不給 sort：用 sortOrder，一樣的再用 id', async () => {
    await createProduct({ categoryId: beanId, name: '後建的', sortOrder: 2 });
    await createProduct({ categoryId: beanId, name: '同順序先建', sortOrder: 1 });
    await createProduct({ categoryId: beanId, name: '同順序後建', sortOrder: 1 });

    const page = await list();

    expect(names(page)).toEqual(['同順序先建', '同順序後建', '後建的']);
  });
});

describe('AC-05 size 上限', () => {
  it('AC-05 size=500：最多回 50 筆', async () => {
    await createManyProducts(beanId, 60);

    const page = await list('?size=500');

    expect(page.size).toBe(50);
    expect(page.content).toHaveLength(50);
    expect(page.totalElements).toBe(60);
    expect(page.totalPages).toBe(2);
  });

  it('AC-05 page／size 不合理（page=-1、size=abc）：回到預設值，不報錯', async () => {
    await createManyProducts(beanId, 13);

    const page = await list('?page=-1&size=abc');

    expect(page.page).toBe(0);
    expect(page.size).toBe(12);
    expect(page.content).toHaveLength(12);
  });
});

describe('AC-07 不登入', () => {
  it('AC-07 不帶 token／cookie 查列表：200', async () => {
    await createProduct({ categoryId: beanId, name: '耶加雪菲' });

    const page = await list();

    expect(names(page)).toEqual(['耶加雪菲']);
  });

  it('AC-07 帶了亂寫的 token 也照樣 200（公開 API 不看登入）', async () => {
    await createProduct({ categoryId: beanId, name: '耶加雪菲' });

    const page = await list('', { headers: { authorization: 'Bearer garbage' } });

    expect(names(page)).toEqual(['耶加雪菲']);
  });
});

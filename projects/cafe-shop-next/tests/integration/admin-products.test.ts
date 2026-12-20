// 006 T4 商品與規格（規格 R1、R2、R2a、R2d；AC-01、AC-07、AC-11、AC-12、AC-32、AC-34；plan §3.1、§3.3、§3.9）。
// 規則直接測 service（輸入先經過 action 用的同一個 zod schema）；權限、zod 的錯誤、「送了 stock 也不改庫存」呼叫真的 action，
// cookies() 照 001 的做法模擬（plan §3.7.6）。next/cache 的 refresh 只能在 Next 的 Server Action 裡跑，用 vi.mock 換掉。
// 預期訊息直接寫規格的字串，不引用常數。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signToken } from '@/lib/auth/token';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import { createCategory as seedCategory, createProduct as seedProduct } from './helpers/catalog-fixtures';
import { createTestOrder } from './helpers/order-fixtures';

let sessionCookie: string | undefined;

const nextCache = vi.hoisted(() => ({ refresh: vi.fn(), updateTag: vi.fn() }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'session' && sessionCookie ? { name, value: sessionCookie } : undefined),
  }),
}));
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: async () => {},
}));
vi.mock('next/cache', () => ({
  refresh: nextCache.refresh,
  updateTag: nextCache.updateTag,
  cacheTag: () => {},
  cacheLife: () => {},
}));

import {
  createProduct,
  getAdminProduct,
  listAdminProducts,
  setProductStatus,
  updateProduct,
} from '@/lib/services/admin-products';
import {
  createProductAction,
  putOnShelfAction,
  takeOffShelfAction,
  updateProductAction,
} from '@/app/admin/_actions/products';
import { getProduct, listProducts } from '@/lib/services/catalog';
import { getOrder } from '@/lib/services/orders';
import { BizError } from '@/lib/http';
import { createProductInput, updateProductInput } from '@/lib/validation/admin';

const FORBIDDEN = { code: 403, message: '沒有權限', data: null };
const BAD_REQUEST = '資料格式不正確';
const skuTaken = (sku: string) => `貨號 ${sku} 已經用過了`;

/** service 丟的 BizError → { status, message }；成功回 'ok' */
async function outcome(p: Promise<unknown>) {
  try {
    await p;
    return 'ok';
  } catch (e) {
    if (e instanceof BizError) return { status: e.status, message: e.message };
    throw e;
  }
}

type VariantField = { id?: number | string; name?: string; sku?: string; price?: number | string; stock?: number | string };
type ProductFields = { id?: number; name?: string; categoryId?: number | string; description?: string; variants?: VariantField[] };

/** 畫面送出的表單：規格清單放在隱藏欄位 variants（JSON） */
function productForm(f: ProductFields): FormData {
  const fd = new FormData();
  if (f.id !== undefined) fd.append('id', String(f.id));
  if (f.name !== undefined) fd.append('name', f.name);
  if (f.categoryId !== undefined) fd.append('categoryId', String(f.categoryId));
  if (f.description !== undefined) fd.append('description', f.description);
  if (f.variants !== undefined) fd.append('variants', JSON.stringify(f.variants));
  return fd;
}

/** 表單 → action 用的同一個 schema → service 的輸入 */
const createInput = (f: ProductFields) => createProductInput.parse(Object.fromEntries(productForm(f)));
const updateInput = (f: ProductFields) => updateProductInput.parse(Object.fromEntries(productForm(f)));

async function loginAdmin() {
  sessionCookie = await signToken(await createUser({ role: 'ADMIN' }));
}

/** 這個商品所有的規格（含已刪除），依 id */
async function variantRows(productId: number) {
  return prisma.productVariant.findMany({
    where: { productId },
    orderBy: { id: 'asc' },
    select: { id: true, name: true, sku: true, price: true, stock: true, sortOrder: true, deletedAt: true },
  });
}

/** 一個有兩個規格（ETH-250 450 元、ETH-500 800 元）的商品 */
async function seedTwoVariantProduct(categoryId: number) {
  const product = await createProduct(
    createInput({
      name: '衣索比亞 耶加雪菲',
      categoryId,
      variants: [
        { name: '半磅', sku: 'ETH-250', price: 450, stock: 10 },
        { name: '一磅', sku: 'ETH-500', price: 800, stock: 5 },
      ],
    }),
  );
  const [a, b] = product.variants;
  return { product, a, b };
}

beforeEach(async () => {
  await resetDb();
  sessionCookie = undefined;
  nextCache.refresh.mockReset();
  nextCache.updateTag.mockReset();
});

describe('新增商品', () => {
  it('R2 新增商品與規格：貨號整理成大寫、minPrice 是最低價、排序照清單順序', async () => {
    const c = await seedCategory('咖啡豆');

    const created = await createProduct(
      createInput({
        name: ' 衣索比亞 耶加雪菲 ',
        categoryId: c.id,
        description: '  花香  ',
        variants: [
          { name: '一磅', sku: ' eth-500 ', price: 800, stock: 5 },
          { name: '半磅', sku: 'eth-250', price: 450, stock: 10 },
        ],
      }),
    );

    expect(created).toEqual({
      id: expect.any(Number),
      name: '衣索比亞 耶加雪菲',
      categoryId: c.id,
      categoryName: '咖啡豆',
      description: '花香',
      status: 'ON_SALE',
      minPrice: 450,
      imageUrl: null,
      variants: [
        { id: expect.any(Number), name: '一磅', sku: 'ETH-500', price: 800, stock: 5, sortOrder: 0 },
        { id: expect.any(Number), name: '半磅', sku: 'ETH-250', price: 450, stock: 10, sortOrder: 1 },
      ],
    });
    expect((await getProduct(String(created.id))).price).toBe(450);
  });

  it('AC-01 兩個規格的貨號都是 ETH-250 → 409 貨號 ETH-250 已經用過了；商品和規格都沒有建立', async () => {
    const c = await seedCategory('咖啡豆');

    const result = await outcome(
      createProduct(
        createInput({
          name: '耶加雪菲',
          categoryId: c.id,
          variants: [
            { name: '半磅', sku: 'ETH-250', price: 450, stock: 10 },
            { name: '一磅', sku: 'eth-250', price: 800, stock: 5 },
          ],
        }),
      ),
    );

    expect(result).toEqual({ status: 409, message: skuTaken('ETH-250') });
    expect(await prisma.product.count()).toBe(0);
    expect(await prisma.productVariant.count()).toBe(0);
  });

  it('R2a 貨號跟別的商品的規格撞到 → 409，商品沒有建立', async () => {
    const c = await seedCategory('咖啡豆');
    await seedTwoVariantProduct(c.id);

    const result = await outcome(
      createProduct(
        createInput({ name: '別的豆子', categoryId: c.id, variants: [{ name: '半磅', sku: 'eth-500', price: 400, stock: 1 }] }),
      ),
    );

    expect(result).toEqual({ status: 409, message: skuTaken('ETH-500') });
    expect(await prisma.product.count()).toBe(1);
  });

  it('R2a 同時兩個請求新增同一個貨號 → 一個成功、一個 409，沒有 500', async () => {
    const c = await seedCategory('咖啡豆');
    const make = (name: string) =>
      createProduct(createInput({ name, categoryId: c.id, variants: [{ name: '半磅', sku: 'ETH-777', price: 450, stock: 1 }] }));

    const results = await Promise.all([make('豆子 A'), make('豆子 B')].map(outcome));

    expect(results.filter((r) => r === 'ok')).toHaveLength(1);
    expect(results.filter((r) => r !== 'ok')).toEqual([{ status: 409, message: skuTaken('ETH-777') }]);
    expect(await prisma.product.count()).toBe(1);
    expect(await prisma.productVariant.count()).toBe(1);
  });

  it('R2c 分類不存在 → 404 找不到這個分類，商品沒有建立', async () => {
    const result = await outcome(
      createProduct(createInput({ name: '豆子', categoryId: 999, variants: [{ name: '半磅', sku: 'A-1', price: 1, stock: 0 }] })),
    );

    expect(result).toEqual({ status: 404, message: '找不到這個分類' });
    expect(await prisma.product.count()).toBe(0);
  });
});

describe('修改商品', () => {
  it('R2 有 id 的更新、沒有 id 的新增、清單裡沒有的軟刪除；minPrice 在同一個交易重算', async () => {
    const c = await seedCategory('咖啡豆');
    const other = await seedCategory('精選');
    const { product, a, b } = await seedTwoVariantProduct(c.id);

    const updated = await updateProduct(
      updateInput({
        id: product.id,
        name: '耶加雪菲 G1',
        categoryId: other.id,
        description: '',
        variants: [
          { id: b.id, name: '一磅 / 淺焙', sku: 'ETH-500', price: 900 },
          { name: '200 克', sku: 'eth-200', price: 520, stock: 3 },
        ],
      }),
    );

    expect(updated).toMatchObject({ id: product.id, name: '耶加雪菲 G1', categoryId: other.id, categoryName: '精選', description: null, minPrice: 520 });
    expect(updated.variants.map((v) => [v.name, v.sku, v.price, v.stock, v.sortOrder])).toEqual([
      ['一磅 / 淺焙', 'ETH-500', 900, 5, 0],
      ['200 克', 'ETH-200', 520, 3, 1],
    ]);
    const rows = await variantRows(product.id);
    expect(rows.find((r) => r.id === a.id)?.deletedAt).toBeInstanceOf(Date);
    expect(rows.find((r) => r.id === b.id)?.deletedAt).toBeNull();
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).minPrice).toBe(520);
  });

  it('R2 minPrice = 沒被刪除的規格裡最低價（刪掉最便宜的那個之後變高）', async () => {
    const c = await seedCategory('咖啡豆');
    const { product, b } = await seedTwoVariantProduct(c.id);

    const updated = await updateProduct(
      updateInput({ id: product.id, name: product.name, categoryId: c.id, variants: [{ id: b.id, name: b.name, sku: b.sku, price: b.price }] }),
    );

    expect(updated.minPrice).toBe(800);
    expect((await getProduct(String(product.id))).price).toBe(800);
  });

  it('AC-11 規格 A（ETH-250）刪除後，新規格用 ETH-250 → 409；前台明細不列 A；含 A 的舊訂單照常顯示', async () => {
    const c = await seedCategory('咖啡豆');
    const { product, a, b } = await seedTwoVariantProduct(c.id);
    const customer = await createUser();
    const order = await createTestOrder({ userId: customer.id, items: [{ variantId: a.id, quantity: 1 }] });
    const keepB = { id: b.id, name: b.name, sku: b.sku, price: b.price };

    await updateProduct(updateInput({ id: product.id, name: product.name, categoryId: c.id, variants: [keepB] }));
    const result = await outcome(
      updateProduct(
        updateInput({
          id: product.id,
          name: product.name,
          categoryId: c.id,
          variants: [keepB, { name: '半磅（新）', sku: 'ETH-250', price: 460, stock: 1 }],
        }),
      ),
    );

    expect(result).toEqual({ status: 409, message: skuTaken('ETH-250') });
    expect((await getProduct(String(product.id))).variants.map((v) => v.sku)).toEqual(['ETH-500']);
    const detail = await getOrder(customer.id, order.orderNo);
    expect(detail.items).toEqual([
      expect.objectContaining({ variantId: a.id, productName: '衣索比亞 耶加雪菲', variantName: '半磅', unitPrice: 450, quantity: 1 }),
    ]);
    expect(await variantRows(product.id)).toHaveLength(2);
  });

  it('AC-11 別的商品已刪除的規格的貨號也不能用 → 409', async () => {
    const c = await seedCategory('咖啡豆');
    const { product, a, b } = await seedTwoVariantProduct(c.id);
    await updateProduct(updateInput({ id: product.id, name: product.name, categoryId: c.id, variants: [{ id: b.id, name: b.name, sku: b.sku, price: b.price }] }));
    const another = await seedProduct({ categoryId: c.id, name: '別的豆子' });
    const [keep] = await variantRows(another.id);

    const result = await outcome(
      updateProduct(
        updateInput({
          id: another.id,
          name: '別的豆子',
          categoryId: c.id,
          variants: [{ id: keep.id, name: keep.name, sku: keep.sku, price: keep.price }, { name: '新', sku: a.sku, price: 100, stock: 1 }],
        }),
      ),
    );

    expect(result).toEqual({ status: 409, message: skuTaken('ETH-250') });
  });

  it('AC-12 有 2 個規格的商品送出空的規格清單 → 400 每個商品至少要有一個規格；2 個規格不變', async () => {
    const c = await seedCategory('咖啡豆');
    const { product } = await seedTwoVariantProduct(c.id);
    const before = await variantRows(product.id);
    await loginAdmin();

    const res = await updateProductAction(null, productForm({ id: product.id, name: product.name, categoryId: c.id, variants: [] }));

    expect(res).toEqual({ code: 400, message: '每個商品至少要有一個規格', data: null });
    expect(await variantRows(product.id)).toEqual(before);
  });

  it('AC-32 新增規格，貨號填「  eth-251  」→ 存成 ETH-251', async () => {
    const c = await seedCategory('咖啡豆');
    const { product, a, b } = await seedTwoVariantProduct(c.id);
    await loginAdmin();

    const res = await updateProductAction(
      null,
      productForm({
        id: product.id,
        name: product.name,
        categoryId: c.id,
        variants: [
          { id: a.id, name: a.name, sku: a.sku, price: a.price },
          { id: b.id, name: b.name, sku: b.sku, price: b.price },
          { name: '200 克', sku: '  eth-251  ', price: 400, stock: 2 },
        ],
      }),
    );

    expect(res?.code).toBe(200);
    expect((await variantRows(product.id)).map((v) => v.sku)).toEqual(['ETH-250', 'ETH-500', 'ETH-251']);
  });

  it('AC-32 修改已有規格的貨號 → 400 資料格式不正確，貨號不變', async () => {
    const c = await seedCategory('咖啡豆');
    const { product, a, b } = await seedTwoVariantProduct(c.id);
    const before = await variantRows(product.id);

    const result = await outcome(
      updateProduct(
        updateInput({
          id: product.id,
          name: product.name,
          categoryId: c.id,
          variants: [
            { id: a.id, name: a.name, sku: 'ETH-251', price: a.price },
            { id: b.id, name: b.name, sku: b.sku, price: b.price },
          ],
        }),
      ),
    );

    expect(result).toEqual({ status: 400, message: BAD_REQUEST });
    expect(await variantRows(product.id)).toEqual(before);
  });

  it('R2 送來別的商品的規格 id、已刪除的規格 id、重複的 id → 400 資料格式不正確，資料不變', async () => {
    const c = await seedCategory('咖啡豆');
    const { product, a, b } = await seedTwoVariantProduct(c.id);
    const another = await seedProduct({ categoryId: c.id, name: '別的豆子', variants: [{ price: 300 }, { price: 200, deleted: true }] });
    const [otherAlive, otherDeleted] = await variantRows(another.id);
    const before = await variantRows(product.id);
    const keepA = { id: a.id, name: a.name, sku: a.sku, price: a.price };
    const keepB = { id: b.id, name: b.name, sku: b.sku, price: b.price };
    const send = (variants: VariantField[]) =>
      outcome(updateProduct(updateInput({ id: product.id, name: product.name, categoryId: c.id, variants })));

    expect(await send([keepA, keepB, { id: otherAlive.id, name: otherAlive.name, sku: otherAlive.sku, price: 1 }])).toEqual({ status: 400, message: BAD_REQUEST });
    expect(await send([keepA, keepB, { id: otherDeleted.id, name: otherDeleted.name, sku: otherDeleted.sku, price: 1 }])).toEqual({ status: 400, message: BAD_REQUEST });
    expect(await send([keepA, keepA])).toEqual({ status: 400, message: BAD_REQUEST });

    expect(await variantRows(product.id)).toEqual(before);
    expect((await variantRows(another.id)).map((v) => v.price)).toEqual([300, 200]);
  });

  it('R2a 同一次送出的清單裡新規格跟已有規格的貨號重複 → 409', async () => {
    const c = await seedCategory('咖啡豆');
    const { product, a } = await seedTwoVariantProduct(c.id);

    const result = await outcome(
      updateProduct(
        updateInput({
          id: product.id,
          name: product.name,
          categoryId: c.id,
          variants: [{ id: a.id, name: a.name, sku: a.sku, price: a.price }, { name: '新', sku: 'eth-250', price: 1, stock: 1 }],
        }),
      ),
    );

    expect(result).toEqual({ status: 409, message: skuTaken('ETH-250') });
  });

  it('R2a 同時兩個請求替不同商品新增同一個貨號 → 一個成功、一個 409，沒有 500', async () => {
    const c = await seedCategory('咖啡豆');
    const p1 = await seedProduct({ categoryId: c.id, name: '豆子 A' });
    const p2 = await seedProduct({ categoryId: c.id, name: '豆子 B' });
    const addSku = async (p: { id: number; name: string }) => {
      const [keep] = await variantRows(p.id);
      return updateProduct(
        updateInput({
          id: p.id,
          name: p.name,
          categoryId: c.id,
          variants: [{ id: keep.id, name: keep.name, sku: keep.sku, price: keep.price }, { name: '新', sku: 'NEW-1', price: 100, stock: 1 }],
        }),
      );
    };

    const results = await Promise.all([addSku(p1), addSku(p2)].map(outcome));

    expect(results.filter((r) => r === 'ok')).toHaveLength(1);
    expect(results.filter((r) => r !== 'ok')).toEqual([{ status: 409, message: skuTaken('NEW-1') }]);
    expect(await prisma.productVariant.count({ where: { sku: 'NEW-1' } })).toBe(1);
  });

  it('R2b 改商品時送了 stock → 庫存不變（已有規格的 stock 欄位會被丟掉）', async () => {
    const c = await seedCategory('咖啡豆');
    const { product, a, b } = await seedTwoVariantProduct(c.id);
    await loginAdmin();

    const res = await updateProductAction(
      null,
      productForm({
        id: product.id,
        name: product.name,
        categoryId: c.id,
        variants: [
          { id: a.id, name: a.name, sku: a.sku, price: 460, stock: 999 },
          { id: b.id, name: b.name, sku: b.sku, price: b.price, stock: 0 },
        ],
      }),
    );

    expect(res?.code).toBe(200);
    expect((await variantRows(product.id)).map((v) => [v.price, v.stock])).toEqual([
      [460, 10],
      [800, 5],
    ]);
    expect(nextCache.refresh).toHaveBeenCalledTimes(1);
  });

  it('R2c 沒選分類 → 400 請選擇分類；分類不存在 → 404 找不到這個分類；資料不變', async () => {
    const c = await seedCategory('咖啡豆');
    const { product, a, b } = await seedTwoVariantProduct(c.id);
    const variants = [
      { id: a.id, name: a.name, sku: a.sku, price: a.price },
      { id: b.id, name: b.name, sku: b.sku, price: b.price },
    ];
    await loginAdmin();

    expect(await updateProductAction(null, productForm({ id: product.id, name: '改名', categoryId: '', variants }))).toEqual({
      code: 400,
      message: '請選擇分類',
      data: null,
    });
    expect(await updateProductAction(null, productForm({ id: product.id, name: '改名', categoryId: 999, variants }))).toEqual({
      code: 404,
      message: '找不到這個分類',
      data: null,
    });
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).name).toBe('衣索比亞 耶加雪菲');
  });

  it('R2 商品不存在 → 404 找不到這個商品', async () => {
    const c = await seedCategory('咖啡豆');
    const result = await outcome(
      updateProduct(updateInput({ id: 999, name: '豆子', categoryId: c.id, variants: [{ name: '半磅', sku: 'A-1', price: 1, stock: 0 }] })),
    );
    expect(result).toEqual({ status: 404, message: '找不到這個商品' });
    expect(await prisma.productVariant.count()).toBe(0);
  });

  it('AC-34 商品名稱 50 字可以；透過 action 送 51 字的名稱 → 400 商品名稱最多 50 字，名稱不變', async () => {
    const c = await seedCategory('咖啡豆');
    const { product, a, b } = await seedTwoVariantProduct(c.id);
    const variants = [
      { id: a.id, name: a.name, sku: a.sku, price: a.price },
      { id: b.id, name: b.name, sku: b.sku, price: b.price },
    ];
    await loginAdmin();

    const ok = await updateProductAction(null, productForm({ id: product.id, name: '豆'.repeat(50), categoryId: c.id, variants }));
    expect(ok?.code).toBe(200);
    expect(await updateProductAction(null, productForm({ id: product.id, name: '豆'.repeat(51), categoryId: c.id, variants }))).toEqual({
      code: 400,
      message: '商品名稱最多 50 字',
      data: null,
    });
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).name).toBe('豆'.repeat(50));
  });
});

describe('上架、下架（R1）', () => {
  it('R1 下架 → 前台列表沒有、明細 404；上架 → 又看得到；規格不受影響', async () => {
    const c = await seedCategory('咖啡豆');
    const { product } = await seedTwoVariantProduct(c.id);
    const before = await variantRows(product.id);
    const frontIds = async () => (await listProducts({ page: 0, size: 20 })).content.map((p) => p.id);

    expect((await setProductStatus({ id: product.id }, 'OFF_SHELF')).status).toBe('OFF_SHELF');
    expect(await frontIds()).toEqual([]);
    expect(await outcome(getProduct(String(product.id)))).toEqual({ status: 404, message: '找不到這個商品' });

    expect((await setProductStatus({ id: product.id }, 'ON_SALE')).status).toBe('ON_SALE');
    expect(await frontIds()).toEqual([product.id]);
    expect(await variantRows(product.id)).toEqual(before);
  });

  it('R1 透過 action 下架、上架 → 200；不存在的商品 → 404 找不到這個商品', async () => {
    const c = await seedCategory('咖啡豆');
    const { product } = await seedTwoVariantProduct(c.id);
    await loginAdmin();

    expect((await takeOffShelfAction(null, productForm({ id: product.id })))?.data?.status).toBe('OFF_SHELF');
    expect((await putOnShelfAction(null, productForm({ id: product.id })))?.data?.status).toBe('ON_SALE');
    expect(await takeOffShelfAction(null, productForm({ id: 999 }))).toEqual({ code: 404, message: '找不到這個商品', data: null });
  });
});

describe('後台的列表、明細', () => {
  it('R1 列表含下架的商品；明細只列沒被刪除的規格、帶庫存', async () => {
    const c = await seedCategory('咖啡豆');
    const { product } = await seedTwoVariantProduct(c.id);
    const off = await seedProduct({ categoryId: c.id, name: '下架的', status: 'OFF_SHELF', variants: [{ price: 100, stock: 1 }, { price: 50, deleted: true }] });

    expect(await listAdminProducts()).toEqual([
      expect.objectContaining({ id: product.id, name: '衣索比亞 耶加雪菲', categoryName: '咖啡豆', status: 'ON_SALE', minPrice: 450, variantCount: 2, totalStock: 15 }),
      expect.objectContaining({ id: off.id, name: '下架的', status: 'OFF_SHELF', variantCount: 1, totalStock: 1 }),
    ]);
    expect((await getAdminProduct(off.id)).variants).toEqual([
      { id: expect.any(Number), name: '規格1', sku: expect.any(String), price: 100, stock: 1, sortOrder: 0 },
    ]);
    expect(await outcome(getAdminProduct(999))).toEqual({ status: 404, message: '找不到這個商品' });
  });
});

describe('AC-07 不是 ADMIN 呼叫商品的 action → 403 沒有權限，資料不變', () => {
  type Caller = { label: string; login: () => Promise<void> };
  const callers: Caller[] = [
    { label: '沒登入', login: async () => {} },
    {
      label: 'USER',
      login: async () => {
        sessionCookie = await signToken(await createUser({ role: 'USER' }));
      },
    },
  ];

  for (const caller of callers) {
    it(`AC-07 ${caller.label}：新增、修改、上架、下架都回 403，商品和規格不變`, async () => {
      const c = await seedCategory('咖啡豆');
      const { product, a, b } = await seedTwoVariantProduct(c.id);
      await caller.login();
      const products = () => prisma.product.findMany({ orderBy: { id: 'asc' } });
      const before = { products: await products(), variants: await prisma.productVariant.findMany({ orderBy: { id: 'asc' } }) };

      const results = [
        await createProductAction(null, productForm({ name: '新豆子', categoryId: c.id, variants: [{ name: '半磅', sku: 'NEW-1', price: 1, stock: 1 }] })),
        await updateProductAction(
          null,
          productForm({ id: product.id, name: '改掉了', categoryId: c.id, variants: [{ id: a.id, name: 'x', sku: a.sku, price: 1 }, { id: b.id, name: 'y', sku: b.sku, price: 1 }] }),
        ),
        await takeOffShelfAction(null, productForm({ id: product.id })),
        await putOnShelfAction(null, productForm({ id: product.id })),
      ];

      expect(results).toEqual([FORBIDDEN, FORBIDDEN, FORBIDDEN, FORBIDDEN]);
      expect({ products: await products(), variants: await prisma.productVariant.findMany({ orderBy: { id: 'asc' } }) }).toEqual(before);
      expect(nextCache.refresh).not.toHaveBeenCalled();
    });
  }
});

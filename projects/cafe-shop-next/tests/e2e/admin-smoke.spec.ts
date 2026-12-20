// 後台冒煙測試（006 T12）：用畫面把主要流程走一次，確認頁面和 action 接得起來。細節的規則由整合測試負責。
// 新增分類 → 新增商品（含圖片）→ 前台看得到；客人下單、測試資料改成已付款 → 後台出貨 → 客人看到已出貨；報表頁、摘要頁打得開。
// - 先跑 npx prisma db seed：用 seed 的 ADMIN 登入。客人是這個檔案用註冊 API 建的帳號。
// - 圖片存在本機（IMAGE_STORE=local，playwright.config.ts 的 webServer.env），測試圖片由 globalSetup 產生。
// - 「改成已付款」用 pg 直接改資料庫（不經過綠界；付款流程是 005 的 e2e 測的）。用 pg 不用 Prisma 的原因同 orders.spec.ts。
// - 跑完刪掉這個檔案建的訂單、會員、商品、規格、分類和上傳的圖檔。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { test, expect, type BrowserContext } from '@playwright/test';
import { Client } from 'pg';

// RUN 最長 20 字；組出來的名稱要在 006 R2d 的上限內（分類 20、商品 50、規格 30、貨號 30）
const RUN = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const RUN6 = RUN.slice(-6);
const CATEGORY = `E2E冒煙${RUN6}`;
const PRODUCT = `E2E 冒煙商品 ${RUN}`;
const SKU = `e2e-smk-${RUN}`; // 存成大寫（R2a）
const EMAIL = `e2e-admin-smoke-${RUN}@cafe.test`;
const PASSWORD = 'password123';
const TRACKING_NO = `SMK-${RUN6}`;
const IMAGES = path.join(process.cwd(), 'tests', 'fixtures', 'images');

const created: { categoryId?: number; productId?: number; userId?: number } = {};

async function withDb<T>(fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

const query = <T extends object>(sql: string, params: unknown[]) => withDb(async (db) => (await db.query<T>(sql, params)).rows);

function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim();
  const password = process.env.SEED_ADMIN_PASSWORD?.trim();
  if (!email || !password) throw new Error('請在 .env 設定 SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD，並跑 npx prisma db seed');
  return { email, password };
}

async function login(context: BrowserContext, data: { email: string; password: string }) {
  const res = await context.request.post('/api/auth/login', { data });
  expect(res.status(), `${data.email} 登入失敗`).toBe(200);
}

test.afterAll(async () => {
  await withDb(async (db) => {
    if (created.userId !== undefined) {
      await db.query('DELETE FROM payments WHERE order_id IN (SELECT id FROM orders WHERE user_id = $1)', [created.userId]);
      await db.query('DELETE FROM orders WHERE user_id = $1', [created.userId]); // order_items 跟著刪（Cascade）
      await db.query('DELETE FROM users WHERE id = $1', [created.userId]); // cart_items 跟著刪
    }
    if (created.productId !== undefined) {
      await db.query('DELETE FROM cart_items WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id = $1)', [created.productId]);
      await db.query('DELETE FROM product_variants WHERE product_id = $1', [created.productId]);
      await db.query('DELETE FROM products WHERE id = $1', [created.productId]);
    }
    if (created.categoryId !== undefined) await db.query('DELETE FROM categories WHERE id = $1', [created.categoryId]);
  });
  if (created.productId !== undefined) {
    await rm(path.join(process.cwd(), 'public', 'uploads', 'products', String(created.productId)), { recursive: true, force: true });
  }
});

test('smoke: 新增分類 → 新增商品（含圖片）→ 前台看得到；客人下單、改成已付款 → 後台出貨 → 客人看到已出貨；報表、摘要打得開', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await login(page.context(), seedAdmin());

  // 1. 新增分類
  await page.goto('/admin/categories');
  await page.getByLabel('新增分類').fill(CATEGORY);
  await page.getByRole('button', { name: '新增', exact: true }).click();
  // 成功後 refresh()，新的分類出現在清單（改名的輸入框）
  await expect(page.getByRole('button', { name: `${CATEGORY} 下移` })).toBeVisible();
  const [cat] = await query<{ id: number }>('SELECT id FROM categories WHERE name = $1', [CATEGORY]);
  expect(cat, '分類沒有建立').toBeDefined();
  created.categoryId = cat.id;

  // 2. 新增商品（一個規格），成功後轉到編輯頁
  await page.goto('/admin/products/new');
  await page.getByLabel('商品名稱').fill(PRODUCT);
  await page.getByLabel('分類', { exact: true }).selectOption({ label: CATEGORY });
  await page.getByLabel('商品描述（選填）').fill('後台冒煙測試用');
  const row = page.getByTestId('variant-row');
  await row.getByLabel('規格名稱').fill('半磅');
  await row.getByLabel('貨號').fill(SKU);
  await row.getByLabel('價格').fill('450');
  await row.getByLabel('初始庫存').fill('20');
  await page.getByRole('button', { name: '新增商品' }).click();
  await expect(page).toHaveURL(/\/admin\/products\/\d+$/);
  created.productId = Number(new URL(page.url()).pathname.split('/').pop());
  await expect(page.getByRole('heading', { level: 1, name: PRODUCT })).toBeVisible();
  const [variant] = await query<{ id: number; sku: string; stock: number }>(
    'SELECT id, sku, stock FROM product_variants WHERE product_id = $1',
    [created.productId],
  );
  expect(variant).toMatchObject({ sku: SKU.toUpperCase(), stock: 20 });

  // 3. 上傳圖片
  await page.getByLabel('商品圖片').setInputFiles(path.join(IMAGES, 'small.jpg'));
  await expect(page.getByAltText('上傳前預覽')).toBeVisible();
  await page.getByRole('button', { name: '上傳圖片' }).click();
  await expect(page.getByRole('status').filter({ hasText: '圖片已更新' })).toBeVisible();

  // 4. 前台列表（這個分類）和明細看得到，圖片真的載入
  await page.goto(`/products?categoryId=${created.categoryId}`);
  await expect(page.getByText(PRODUCT)).toBeVisible();
  await page.goto(`/products/${created.productId}`);
  await expect(page.getByRole('heading', { level: 1, name: PRODUCT })).toBeVisible();
  const img = page.getByRole('img', { name: PRODUCT });
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);

  // 5. 客人註冊、下單（購物車用 pg 放；下單走 API，cookie 登入的 POST 要帶本站 Origin，ADR-002）
  const customer = await browser.newContext({ baseURL });
  try {
    const reg = await customer.request.post('/api/auth/register', {
      data: { name: '冒煙客', email: EMAIL, password: PASSWORD, phone: '0912345678' },
    });
    expect(reg.status(), '註冊客人失敗').toBe(200);
    const [user] = await query<{ id: number }>('SELECT id FROM users WHERE email = $1', [EMAIL]);
    created.userId = user.id;
    await query(
      'INSERT INTO cart_items (user_id, variant_id, quantity, created_at, updated_at) VALUES ($1, $2, 2, now(), now())',
      [user.id, variant.id],
    );
    const res = await customer.request.post('/api/orders', {
      headers: { origin: baseURL! },
      data: { receiverName: '冒煙客', receiverPhone: '0912345678', receiverAddress: '台北市大安區復興南路一段 1 號' },
    });
    expect(res.status(), await res.text()).toBe(200);
    const orderNo = (await res.json()).data.orderNo as string;

    // 測試資料改成已付款
    await query(`UPDATE orders SET status = 'PAID', paid_at = now() WHERE order_no = $1`, [orderNo]);

    // 6. 後台出貨
    await page.goto(`/admin/orders/${orderNo}`);
    await page.getByLabel('物流單號').fill(TRACKING_NO);
    await page.getByRole('button', { name: '出貨', exact: true }).click();
    await expect(page.getByRole('button', { name: '修改物流單號' })).toBeVisible();
    const [order] = await query<{ status: string; tracking_no: string }>('SELECT status, tracking_no FROM orders WHERE order_no = $1', [
      orderNo,
    ]);
    expect(order).toEqual({ status: 'SHIPPED', tracking_no: TRACKING_NO });

    // 7. 客人的訂單頁顯示已出貨
    const customerPage = await customer.newPage();
    await customerPage.goto(`/orders/${orderNo}`);
    await expect(customerPage.getByTestId('order-status')).toHaveText('已出貨');
  } finally {
    await customer.close();
  }

  // 8. 報表頁、摘要頁打得開
  let res = await page.goto('/admin/reports');
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: '銷售報表' })).toBeVisible();
  res = await page.goto('/admin');
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: '營運摘要' })).toBeVisible();
});

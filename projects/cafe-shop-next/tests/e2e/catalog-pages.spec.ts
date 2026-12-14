// 前台商品頁的冒煙測試（plan §3.6、§4；畫面沒有 AC，測試名稱以 smoke: 開頭）。
// 資料來自 seed（先跑 npx prisma db seed）：15 個上架商品（名稱含「耶加」的 2 個、器材 4 個）、1 個下架。
// 只認名稱，不認 id（plan §5）。
import 'dotenv/config';
import { test, expect, type Page } from '@playwright/test';
import { Client } from 'pg';

const cards = (page: Page) => page.getByTestId('product-card');
const cardNames = (page: Page) => page.getByTestId('product-name');

test('smoke: 列表頁有商品', async ({ page }) => {
  const res = await page.goto('/products');
  expect(res?.status()).toBe(200);
  await expect(cards(page)).toHaveCount(12); // 預設一頁 12 筆（R3）
  // 下架商品不出現（R1）
  await expect(page.getByText('季節配方 冬季限定')).toHaveCount(0);
  // 卡片顯示「NT$ 起始價 起」（R4）
  await expect(cards(page).first()).toContainText(/NT\$\s?[\d,]+\s?起/);
});

test('smoke: 搜尋耶加', async ({ page }) => {
  await page.goto('/products');
  await page.getByRole('searchbox', { name: '搜尋商品' }).fill('耶加');
  await page.getByRole('button', { name: '搜尋' }).click();
  await expect(page).toHaveURL(/keyword=/);
  await expect(cards(page)).toHaveCount(2);
  for (const name of await cardNames(page).allTextContents()) {
    expect(name).toContain('耶加');
  }
});

test('smoke: 點分類篩選', async ({ page }) => {
  await page.goto('/products');
  await page.getByRole('navigation', { name: '分類' }).getByRole('link', { name: '器材' }).click();
  await expect(page).toHaveURL(/categoryId=\d+/);
  await expect(cards(page)).toHaveCount(4);
  await expect(cardNames(page)).toContainText(['V60 手沖濾杯', '細口手沖壺 600 ml', '手沖電子秤', '錐形濾紙 100 張'], {
    useInnerText: true,
  });
});

test('smoke: 第二頁有商品', async ({ page }) => {
  await page.goto('/products');
  await page.getByRole('navigation', { name: '分頁' }).getByRole('link', { name: '下一頁' }).click();
  await expect(page).toHaveURL(/page=1/);
  await expect(cards(page)).toHaveCount(3); // 15 - 12
});

test('smoke: 亂打網址參數不壞', async ({ page }) => {
  // §3.2：不合理的值都回到預設值
  const res = await page.goto('/products?page=abc&size=0&sort=亂寫&categoryId=-1&keyword=%20%20');
  expect(res?.status()).toBe(200);
  await expect(cards(page)).toHaveCount(12);

  // 超過最後一頁：空列表，顯示提示（§6 Q2）
  const res2 = await page.goto('/products?page=999');
  expect(res2?.status()).toBe(200);
  await expect(cards(page)).toHaveCount(0);
  await expect(page.getByText('找不到符合的商品')).toBeVisible();
});

/** 規格列（明細頁每個規格一列，data-testid="variant"） */
const variantRow = (page: Page, name: string) => page.getByTestId('variant').filter({ hasText: name });

test('smoke: 從列表點進明細看到規格與價格', async ({ page }) => {
  await page.goto('/products');
  await cards(page).filter({ hasText: '衣索比亞 耶加雪菲' }).getByRole('link').click();
  await expect(page).toHaveURL(/\/products\/\d+$/);
  await expect(page.getByRole('heading', { level: 1, name: '衣索比亞 耶加雪菲' })).toBeVisible();
  // 規格：名稱、價格、庫存（R4）
  await expect(page.getByTestId('variant')).toHaveCount(2);
  await expect(variantRow(page, '半磅 / 淺焙')).toContainText(/NT\$\s?450/);
  await expect(variantRow(page, '一磅 / 淺焙')).toContainText(/NT\$\s?820/);
  await expect(variantRow(page, '半磅 / 淺焙')).toContainText('30');

  // 庫存 0 顯示「售完」：黃金曼特寧兩個規格都沒庫存
  await page.goto('/products');
  await cards(page).filter({ hasText: '印尼 黃金曼特寧' }).getByRole('link').click();
  await expect(page.getByTestId('variant')).toHaveCount(2);
  for (const row of await page.getByTestId('variant').all()) {
    await expect(row).toContainText('售完');
  }
});

test('smoke: 下架商品的明細顯示 404 頁', async ({ page }) => {
  // 下架商品不在列表與 API 裡，照名稱查資料庫拿 id（plan §5「只認名稱、不認 id」；T8 決定）
  // 用 pg 直接查：Playwright 把測試轉成 CommonJS，載不進 Prisma 產生的 ESM client（import.meta）
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const { rows } = await db
    .query<{ id: number }>(`SELECT id FROM products WHERE name = $1 AND status = 'OFF_SHELF'`, ['季節配方 冬季限定'])
    .finally(() => db.end());
  expect(rows, '找不到下架商品，先跑 npx prisma db seed').toHaveLength(1);

  // notFound() 在 <Suspense> 裡，串流開始後狀態碼會留在 200（Next docs：file-conventions/not-found.md），所以認畫面
  await page.goto(`/products/${rows[0].id}`);
  await expect(page.getByText('This page could not be found.')).toBeVisible();
  await expect(page.getByText('季節配方 冬季限定')).toHaveCount(0);
  // Next 會注入 noindex（dev 下可能不只一個），只確認有
  await expect(page.locator('meta[name="robots"][content="noindex"]').first()).toBeAttached();
});

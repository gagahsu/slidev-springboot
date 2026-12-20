// 訪客購物車頁與明細頁的加入購物車（003 R9、R10；AC-01、AC-02、AC-14、AC-15、AC-17；plan §3.2）。
// - AC-14、AC-15：直接把資料寫進 localStorage（key 跟 guest-cart-store.ts 一樣），再重新載入購物車頁。
//   行裡的 productId 是假的：購物車頁只拿來組商品連結，這裡不點。
// - T9 的冒煙測試：從明細頁加入。先跑 npx prisma db seed；只讀 seed 的商品（加入購物車不扣庫存），
//   會員的測試用註冊 API 建一個專用帳號，跑完刪掉。用 pg 查 id（Playwright 載不進 Prisma 的 ESM client）。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { test, expect, type Page } from '@playwright/test';
import { Client } from 'pg';

const GUEST_CART_KEY = 'cafe-shop.guest-cart.v1';

type GuestLine = {
  variantId: number;
  productId: number;
  productName: string;
  variantName: string;
  imageUrl: string | null;
  price: number;
  stock: number;
  quantity: number;
};

const YIRG: GuestLine = {
  variantId: 900001,
  productId: 900001,
  productName: '衣索比亞 耶加雪菲',
  variantName: '半磅 / 淺焙',
  imageUrl: null,
  price: 450,
  stock: 30,
  quantity: 1,
};

const KENYA: GuestLine = {
  variantId: 900002,
  productId: 900002,
  productName: '肯亞 AA',
  variantName: '半磅 / 中淺焙',
  imageUrl: null,
  price: 520,
  stock: 3,
  quantity: 1,
};

/** 先打開購物車頁（同源才寫得到 localStorage），寫入訪客購物車後重新載入 */
async function openGuestCart(page: Page, items: GuestLine[]) {
  await page.goto('/cart');
  await page.evaluate(([key, value]) => window.localStorage.setItem(key, value), [GUEST_CART_KEY, JSON.stringify(items)]);
  await page.reload();
}

async function storedQuantities(page: Page): Promise<Record<number, number>> {
  const raw = await page.evaluate((key) => window.localStorage.getItem(key), GUEST_CART_KEY);
  const items = JSON.parse(raw ?? '[]') as GuestLine[];
  return Object.fromEntries(items.map((l) => [l.variantId, l.quantity]));
}

const line = (page: Page, productName: string) => page.getByTestId('cart-line').filter({ hasText: productName });

async function changeQuantity(page: Page, productName: string, qty: number) {
  const row = line(page, productName);
  await row.getByLabel('數量').fill(String(qty));
  await row.getByRole('button', { name: '更新' }).click();
}

test('AC-14 訪客購物車改成 11 → 每個規格最多 10 件、數量不變', async ({ page }) => {
  await openGuestCart(page, [YIRG, KENYA]);
  await expect(page.getByTestId('cart-line')).toHaveCount(2);

  await changeQuantity(page, '衣索比亞 耶加雪菲', 11);

  await expect(line(page, '衣索比亞 耶加雪菲').getByRole('alert')).toHaveText('每個規格最多 10 件');
  await expect(line(page, '衣索比亞 耶加雪菲').getByLabel('數量')).toHaveValue('1');
  expect(await storedQuantities(page)).toEqual({ [YIRG.variantId]: 1, [KENYA.variantId]: 1 });
  // 金額沒變：450 + 520
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 970');
});

test('AC-14 訪客購物車庫存 3 的規格改成 4 → 庫存不足，剩 3 件、數量不變；改成 3 可以', async ({ page }) => {
  await openGuestCart(page, [YIRG, KENYA]);

  await changeQuantity(page, '肯亞 AA', 4);

  await expect(line(page, '肯亞 AA').getByRole('alert')).toHaveText('庫存不足，剩 3 件');
  await expect(line(page, '肯亞 AA').getByLabel('數量')).toHaveValue('1');
  expect(await storedQuantities(page)).toEqual({ [YIRG.variantId]: 1, [KENYA.variantId]: 1 });

  // 改到庫存以內：訊息消失、金額跟著變（450 + 520 × 3 = 2010，免運）
  await changeQuantity(page, '肯亞 AA', 3);
  await expect(line(page, '肯亞 AA').getByRole('alert')).toHaveCount(0);
  await expect(line(page, '肯亞 AA').getByLabel('數量')).toHaveValue('3');
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 2,010');
  await expect(page.getByTestId('shipping-fee')).toHaveText('NT$ 0');
  expect(await storedQuantities(page)).toEqual({ [YIRG.variantId]: 1, [KENYA.variantId]: 3 });
});

test('AC-15 訪客看購物車頁：金額下方顯示估算提示', async ({ page }) => {
  await openGuestCart(page, [YIRG]);

  const notice = page.getByText('訪客的金額是用加入購物車時的價格估算的，登入後會用最新價格重新計算。', { exact: true });
  await expect(notice).toBeVisible();
  // 在金額下方
  const totalsBox = await page.getByTestId('cart-totals').boundingBox();
  const noticeBox = await notice.boundingBox();
  expect(noticeBox!.y).toBeGreaterThan(totalsBox!.y);
  // 金額：450，運費 80，總額 530，再買 550 元免運
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 450');
  await expect(page.getByTestId('shipping-fee')).toHaveText('NT$ 80');
  await expect(page.getByTestId('total-amount')).toHaveText('NT$ 530');
  await expect(page.getByTestId('free-shipping-gap')).toHaveText('再買 NT$ 550 就免運');
});

test('003 AC-21 訪客購物車有 1 項商品 → 顯示到店自取的提示', async ({ page }) => {
  await openGuestCart(page, [YIRG]);
  await expect(page.getByTestId('cart-line')).toHaveCount(1);
  await expect(page.getByText('到店自取不用運費', { exact: true })).toBeVisible();
});

// ---- T9：明細頁加入購物車 ----

async function withDb<T>(fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

/** seed 的規格 → { productId, variantId } */
async function seedVariant(sku: string): Promise<{ productId: number; variantId: number }> {
  return withDb(async (db) => {
    const { rows } = await db.query<{ id: number; product_id: number }>(
      'SELECT id, product_id FROM product_variants WHERE sku = $1 AND deleted_at IS NULL',
      [sku],
    );
    expect(rows, `找不到 seed 的 ${sku}，先跑 npx prisma db seed`).toHaveLength(1);
    return { productId: rows[0].product_id, variantId: rows[0].id };
  });
}

const addToCart = (page: Page) => page.getByTestId('add-to-cart');

async function addFromDetail(page: Page, variantName: string, qty: number) {
  const form = addToCart(page);
  await form.getByLabel(variantName).check();
  await form.getByLabel('數量').fill(String(qty));
  await form.getByRole('button', { name: '加入購物車' }).click();
}

test('smoke: 訪客從明細頁加入、購物車頁看到', async ({ page }) => {
  const yirg = await seedVariant('BEAN-YIRG-HALF');
  await page.goto(`/products/${yirg.productId}`);

  // AC-01：空的購物車加 × 2 → 一行，數量 2，小計 900
  await addFromDetail(page, '半磅 / 淺焙', 2);
  await expect(addToCart(page).getByRole('status')).toHaveText(/已加入購物車/);
  expect(await storedQuantities(page)).toEqual({ [yirg.variantId]: 2 });

  // AC-02：同規格再加 × 3 → 還是一行，數量 5
  await addFromDetail(page, '半磅 / 淺焙', 3);
  await expect.poll(() => storedQuantities(page)).toEqual({ [yirg.variantId]: 5 });

  await page.goto('/cart');
  await expect(page.getByTestId('cart-line')).toHaveCount(1);
  const row = line(page, '衣索比亞 耶加雪菲');
  await expect(row).toContainText('半磅 / 淺焙');
  await expect(row.getByLabel('數量')).toHaveValue('5');
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 2,250');
});

test('smoke: 售完的規格按鈕停用', async ({ page }) => {
  // 肯亞 AA：半磅庫存 3、一磅庫存 0
  const kenya = await seedVariant('BEAN-KENYA-ONE');
  await page.goto(`/products/${kenya.productId}`);

  const form = addToCart(page);
  const button = form.getByRole('button', { name: '加入購物車' });
  await form.getByLabel('一磅 / 中淺焙').check();
  await expect(button).toBeDisabled();
  await form.getByLabel('半磅 / 中淺焙').check();
  await expect(button).toBeEnabled();
});

test.describe('會員', () => {
  const RUN = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const EMAIL = `e2e-add-${RUN}@cafe.test`;
  const PASSWORD = 'password123';
  let userId: number | undefined;

  test.beforeAll(async ({ playwright, baseURL }) => {
    const api = await playwright.request.newContext({ baseURL });
    const res = await api.post('/api/auth/register', { data: { name: 'E2E 加入購物車', email: EMAIL, password: PASSWORD } });
    expect(res.status(), '註冊測試會員失敗').toBe(200);
    await api.dispose();
    userId = await withDb(async (db) => {
      const { rows } = await db.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [EMAIL]);
      return rows[0].id;
    });
  });

  test.afterAll(async () => {
    if (userId === undefined) return;
    await withDb((db) => db.query('DELETE FROM users WHERE id = $1', [userId])); // cart_items 跟著刪（Cascade）
  });

  async function memberCart(): Promise<{ variantId: number; quantity: number }[]> {
    return withDb(async (db) => {
      const r = await db.query<{ variant_id: number; quantity: number }>(
        'SELECT variant_id, quantity FROM cart_items WHERE user_id = $1',
        [userId],
      );
      return r.rows.map((x) => ({ variantId: x.variant_id, quantity: x.quantity }));
    });
  }

  test('smoke: 會員從明細頁加入、重新整理還在', async ({ page, context }) => {
    const yirg = await seedVariant('BEAN-YIRG-HALF');
    const res = await context.request.post('/api/auth/login', { data: { email: EMAIL, password: PASSWORD } });
    expect(res.status()).toBe(200);

    await page.goto(`/products/${yirg.productId}`);
    await addFromDetail(page, '半磅 / 淺焙', 2);
    await expect(addToCart(page).getByRole('status')).toHaveText(/已加入購物車/);

    // 存在資料庫，不是瀏覽器
    expect(await memberCart()).toEqual([{ variantId: yirg.variantId, quantity: 2 }]);
    expect(await page.evaluate((key) => window.localStorage.getItem(key), GUEST_CART_KEY)).toBeNull();

    await page.goto('/cart');
    await page.reload();
    await expect(page.getByTestId('cart-line')).toHaveCount(1);
    await expect(line(page, '衣索比亞 耶加雪菲').getByLabel('數量')).toHaveValue('2');
    await expect(page.getByTestId('items-amount')).toHaveText('NT$ 900');
  });
});

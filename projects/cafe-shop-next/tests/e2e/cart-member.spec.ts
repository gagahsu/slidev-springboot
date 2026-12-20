// 會員購物車頁（003 R5、R11、AC-19；plan §3.2、§6 Q10）。先跑 npx prisma db seed。
// - 會員：用註冊 API 建一個這個檔案專用的帳號（不動 seed 會員的購物車），跑完刪掉。
// - AC-19 的三行：
//   A = seed 的「衣索比亞 耶加雪菲 半磅 / 淺焙」450 元（不改它）；
//   B = 這裡建的已下架商品，600 元、庫存 10（下架的不會出現在列表，不影響 002 的冒煙測試）；
//   C = 在 seed 的「招牌綜合 濾掛」底下多加一個 300 元、庫存 2 的規格（不多一個上架商品，列表的張數不變；
//       300 比原本的 250 貴，起始價也不變）。
// - 003 AC-21（004 T20）：再在「招牌綜合 濾掛」底下多加兩個規格 D = 999 元、E = 1000 元，庫存 10（比 250 貴，起始價不變），
//   各買 1 件湊出小計 999、1,000。跑完刪掉。
// - 用 pg 直接寫資料庫：Playwright 把測試轉成 CommonJS，載不進 Prisma 產生的 ESM client（002 T8 的做法）。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { Client } from 'pg';

// RUN 最長 20 字（13 位毫秒 + "-" + 最多 6 位亂數）。用它組出來的貨號、規格名稱要在 30 字以內、商品名稱 50 字以內（006 T1 的 VARCHAR 上限）
const RUN = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const EMAIL = `e2e-cart-${RUN}@cafe.test`;
const PASSWORD = 'password123';
const NAME = 'E2E 購物車';
const OFF_SHELF_PRODUCT = `E2E 已下架 ${RUN}`;
const SHORT_VARIANT = `E2E 庫存 2 ${RUN}`;
const VARIANT_999 = `E2E 999 ${RUN}`;
const VARIANT_1000 = `E2E 1000 ${RUN}`;

type Ids = { userId: number; a: number; b: number; c: number; d: number; e: number; offShelfProductId: number };
let ids: Ids;

async function withDb<T>(fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

test.beforeAll(async ({ playwright, baseURL }) => {
  const api = await playwright.request.newContext({ baseURL });
  const res = await api.post('/api/auth/register', { data: { name: NAME, email: EMAIL, password: PASSWORD } });
  expect(res.status(), '註冊測試會員失敗').toBe(200);
  await api.dispose();

  ids = await withDb(async (db) => {
    const user = await db.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [EMAIL]);
    const a = await db.query<{ id: number }>(`SELECT id FROM product_variants WHERE sku = 'BEAN-YIRG-HALF' AND deleted_at IS NULL`);
    const house = await db.query<{ id: number }>(`SELECT id FROM products WHERE name = '招牌綜合 濾掛' AND status = 'ON_SALE'`);
    const category = await db.query<{ id: number }>(`SELECT id FROM categories WHERE name = '咖啡豆'`);
    expect(a.rows, '找不到 seed 的耶加雪菲半磅，先跑 npx prisma db seed').toHaveLength(1);
    expect(house.rows, '找不到 seed 的招牌綜合 濾掛，先跑 npx prisma db seed').toHaveLength(1);
    expect(category.rows).toHaveLength(1);

    const product = await db.query<{ id: number }>(
      `INSERT INTO products (category_id, name, status, min_price, updated_at) VALUES ($1, $2, 'OFF_SHELF', 600, now()) RETURNING id`,
      [category.rows[0].id, OFF_SHELF_PRODUCT],
    );
    const b = await db.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, name, sku, price, stock, updated_at) VALUES ($1, '半磅 / 中焙', $2, 600, 10, now()) RETURNING id`,
      [product.rows[0].id, `E2E-CB-${RUN}`],
    );
    const c = await db.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, name, sku, price, stock, sort_order, updated_at) VALUES ($1, $2, $3, 300, 2, 99, now()) RETURNING id`,
      [house.rows[0].id, SHORT_VARIANT, `E2E-CC-${RUN}`],
    );
    const d = await db.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, name, sku, price, stock, sort_order, updated_at) VALUES ($1, $2, $3, 999, 10, 99, now()) RETURNING id`,
      [house.rows[0].id, VARIANT_999, `E2E-CD-${RUN}`],
    );
    const e = await db.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, name, sku, price, stock, sort_order, updated_at) VALUES ($1, $2, $3, 1000, 10, 99, now()) RETURNING id`,
      [house.rows[0].id, VARIANT_1000, `E2E-CE-${RUN}`],
    );
    return {
      userId: user.rows[0].id,
      a: a.rows[0].id,
      b: b.rows[0].id,
      c: c.rows[0].id,
      d: d.rows[0].id,
      e: e.rows[0].id,
      offShelfProductId: product.rows[0].id,
    };
  });
});

test.afterAll(async () => {
  if (!ids) return;
  await withDb(async (db) => {
    await db.query('DELETE FROM users WHERE id = $1', [ids.userId]); // cart_items 跟著刪（Cascade）
    await db.query('DELETE FROM product_variants WHERE id = ANY($1)', [[ids.b, ids.c, ids.d, ids.e]]);
    await db.query('DELETE FROM products WHERE id = $1', [ids.offShelfProductId]);
  });
});

/** 清空這位會員的購物車，依序放進去（createdAt 依序，畫面上依加入順序排） */
async function setCart(lines: { variantId: number; quantity: number }[]) {
  await withDb(async (db) => {
    await db.query('DELETE FROM cart_items WHERE user_id = $1', [ids.userId]);
    for (const [i, l] of lines.entries()) {
      await db.query(
        `INSERT INTO cart_items (user_id, variant_id, quantity, created_at, updated_at)
         VALUES ($1, $2, $3, now() - make_interval(secs => $4), now())`,
        [ids.userId, l.variantId, l.quantity, lines.length - i],
      );
    }
  });
}

async function dbCart(): Promise<{ variantId: number; quantity: number }[]> {
  return withDb(async (db) => {
    const { rows } = await db.query<{ variant_id: number; quantity: number }>(
      'SELECT variant_id, quantity FROM cart_items WHERE user_id = $1 ORDER BY id',
      [ids.userId],
    );
    return rows.map((r) => ({ variantId: r.variant_id, quantity: r.quantity }));
  });
}

async function login(context: BrowserContext) {
  const res = await context.request.post('/api/auth/login', { data: { email: EMAIL, password: PASSWORD } });
  expect(res.status()).toBe(200);
}

const lines = (page: Page) => page.getByTestId('cart-line');
const line = (page: Page, text: string) => lines(page).filter({ hasText: text });

test('AC-19 不能買的行標原因、金額不含它們、已下架的行只能刪除', async ({ page, context }) => {
  await setCart([
    { variantId: ids.a, quantity: 2 },
    { variantId: ids.b, quantity: 1 },
    { variantId: ids.c, quantity: 3 },
  ]);
  await login(context);
  await page.goto('/cart');

  // 三行都列出，依加入順序
  await expect(lines(page)).toHaveCount(3);
  await expect(lines(page).nth(0)).toContainText('衣索比亞 耶加雪菲');
  await expect(lines(page).nth(1)).toContainText(OFF_SHELF_PRODUCT);
  await expect(lines(page).nth(2)).toContainText(SHORT_VARIANT);

  const a = line(page, '衣索比亞 耶加雪菲');
  const b = line(page, OFF_SHELF_PRODUCT);
  const c = line(page, SHORT_VARIANT);
  await expect(a.getByTestId('line-issue')).toHaveCount(0);
  await expect(b.getByTestId('line-issue')).toHaveText('這個商品已下架');
  await expect(c.getByTestId('line-issue')).toHaveText('庫存不足，剩 2 件');

  // 小計 900、運費 80、總額 980
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 900');
  await expect(page.getByTestId('shipping-fee')).toHaveText('NT$ 80');
  await expect(page.getByTestId('total-amount')).toHaveText('NT$ 980');

  // 已下架的行：數量不能改、可以刪除（R4）；庫存不足的行可以改數量
  await expect(b.getByLabel('數量')).toBeDisabled();
  await expect(b.getByRole('button', { name: '更新' })).toBeDisabled();
  await expect(b.getByRole('button', { name: '刪除' })).toBeEnabled();
  await expect(c.getByLabel('數量')).toBeEnabled();

  // 庫存不足的行改到庫存以內 → 變成可購買、算進金額：900 + 600 = 1500，免運
  await c.getByLabel('數量').fill('2');
  await c.getByRole('button', { name: '更新' }).click();
  await expect(c.getByTestId('line-issue')).toHaveCount(0);
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 1,500');
  await expect(page.getByTestId('shipping-fee')).toHaveText('NT$ 0');
  await expect(page.getByTestId('total-amount')).toHaveText('NT$ 1,500');
  expect(await dbCart()).toEqual([
    { variantId: ids.a, quantity: 2 },
    { variantId: ids.b, quantity: 1 },
    { variantId: ids.c, quantity: 2 },
  ]);
});

test('smoke: 會員購物車頁顯示資料庫的購物車', async ({ page, context }) => {
  await setCart([{ variantId: ids.a, quantity: 2 }]);
  await login(context);
  await page.goto('/cart');

  await expect(page.getByRole('heading', { level: 1, name: '購物車' })).toBeVisible();
  await expect(lines(page)).toHaveCount(1);
  const a = line(page, '衣索比亞 耶加雪菲');
  await expect(a).toContainText('半磅 / 淺焙');
  await expect(a.getByLabel('數量')).toHaveValue('2');
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 900');
  await expect(page.getByTestId('shipping-fee')).toHaveText('NT$ 80');
  await expect(page.getByTestId('total-amount')).toHaveText('NT$ 980');
  await expect(page.getByTestId('free-shipping-gap')).toHaveText('再買 NT$ 100 就免運');
  // 會員看不到訪客的估算提示（AC-15 的反面）
  await expect(page.getByText('訪客的金額是用加入購物車時的價格估算的', { exact: false })).toHaveCount(0);
  // 頁首有「購物車」連結
  await expect(page.getByRole('banner').getByRole('link', { name: '購物車' })).toHaveAttribute('href', '/cart');
});

test('smoke: 刪除一行', async ({ page, context }) => {
  await setCart([
    { variantId: ids.a, quantity: 2 },
    { variantId: ids.c, quantity: 1 },
  ]);
  await login(context);
  await page.goto('/cart');
  await expect(lines(page)).toHaveCount(2);

  await line(page, SHORT_VARIANT).getByRole('button', { name: '刪除' }).click();

  await expect(lines(page)).toHaveCount(1);
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 900');
  expect(await dbCart()).toEqual([{ variantId: ids.a, quantity: 2 }]);

  // 重新整理還是一行（資料庫的購物車）
  await page.reload();
  await expect(lines(page)).toHaveCount(1);
});

test('smoke: 登入過期時顯示請先登入', async ({ page, context }) => {
  await setCart([{ variantId: ids.a, quantity: 2 }]);
  await login(context);
  await page.goto('/cart');
  await expect(lines(page)).toHaveCount(1);

  // cookie 過期／被清掉之後才操作
  await context.clearCookies();
  await line(page, '衣索比亞 耶加雪菲').getByRole('button', { name: '刪除' }).click();

  const alert = page.getByRole('alert').filter({ hasText: '請先登入' });
  await expect(alert).toBeVisible();
  const href = await alert.getByRole('link', { name: '登入' }).getAttribute('href');
  const url = new URL(href!, 'http://localhost');
  expect(url.pathname).toBe('/login');
  expect(url.searchParams.get('next')).toBe('/cart');
  // 不改存到瀏覽器、資料庫的購物車沒被刪
  expect(await dbCart()).toEqual([{ variantId: ids.a, quantity: 2 }]);
  expect(await page.evaluate(() => window.localStorage.getItem('cafe-shop.guest-cart.v1'))).toBeNull();
});

test('003 AC-21 到店自取的提示：小計 999、1,000 都顯示，空購物車不顯示', async ({ page, context }) => {
  const hint = page.getByText('到店自取不用運費', { exact: true });
  await login(context);

  // 小計 999：運費 80、還差 1 元免運（跟 AC-06 一樣），另外顯示這一行
  await setCart([{ variantId: ids.d, quantity: 1 }]);
  await page.goto('/cart');
  await expect(lines(page)).toHaveCount(1);
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 999');
  await expect(page.getByTestId('shipping-fee')).toHaveText('NT$ 80');
  await expect(page.getByTestId('total-amount')).toHaveText('NT$ 1,079');
  await expect(page.getByTestId('free-shipping-gap')).toHaveText('再買 NT$ 1 就免運');
  await expect(hint).toBeVisible();

  // 小計 1,000：運費 0，照樣顯示
  await setCart([{ variantId: ids.e, quantity: 1 }]);
  await page.reload();
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 1,000');
  await expect(page.getByTestId('shipping-fee')).toHaveText('NT$ 0');
  await expect(page.getByTestId('total-amount')).toHaveText('NT$ 1,000');
  await expect(page.getByTestId('free-shipping-gap')).toHaveCount(0);
  await expect(hint).toBeVisible();

  // 空購物車：不顯示
  await setCart([]);
  await page.reload();
  await expect(page.getByText('購物車是空的', { exact: false })).toBeVisible();
  await expect(hint).toHaveCount(0);
});

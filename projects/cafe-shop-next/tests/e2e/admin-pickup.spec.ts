// 後台的到店自取畫面（006 T24；規格 v3.0／v3.1 R4a、R10；AC-46、AC-47；plan §12.4）。
// 先跑 npx prisma db seed：用 seed 的 ADMIN 登入。做法同 orders-pickup.spec.ts、admin-smoke.spec.ts：
// - 客人：用註冊 API 建這個檔案專用的帳號，跑完連同訂單、付款一起刪掉。
// - 商品：在 seed 的「招牌綜合 濾掛」底下多加一個規格 450 元、庫存 100，跑完刪掉。
// - 用 pg 直接讀寫資料庫（Playwright 載不進 Prisma 產生的 ESM client）；「改成已付款」用 pg 直接改（不經過綠界）。
// - 冒煙測試的結帳走客人的結帳頁：「前往付款」會用表單 POST 到綠界測試環境，用 page.route 攔下來，不真的連綠界。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { Client } from 'pg';

const RUN = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const EMAIL = `e2e-admin-pickup-${RUN}@cafe.test`;
const PASSWORD = 'password123';
const NAME = '自取客';
const PHONE = '0912345678';
const PRODUCT = '招牌綜合 濾掛';
// RUN 最長 20 字：規格名稱、貨號要在 30 字以內（006 R2d）
const VARIANT = `E2E 後台自取 ${RUN}`.slice(0, 30);
const SKU = `E2E-APK-${RUN}`.slice(0, 30);
const ADDRESS = '台北市中正區測試路 1 號';

type Ids = { userId: number; variantId: number };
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

test.beforeAll(async ({ playwright, baseURL }) => {
  const api = await playwright.request.newContext({ baseURL });
  const res = await api.post('/api/auth/register', { data: { name: NAME, email: EMAIL, password: PASSWORD, phone: PHONE } });
  expect(res.status(), '註冊測試會員失敗').toBe(200);
  await api.dispose();

  ids = await withDb(async (db) => {
    const user = await db.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [EMAIL]);
    const house = await db.query<{ id: number }>(`SELECT id FROM products WHERE name = $1 AND status = 'ON_SALE'`, [PRODUCT]);
    expect(house.rows, '找不到 seed 的招牌綜合 濾掛，先跑 npx prisma db seed').toHaveLength(1);
    const v = await db.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, name, sku, price, stock, sort_order, updated_at)
       VALUES ($1, $2, $3, 450, 100, 99, now()) RETURNING id`,
      [house.rows[0].id, VARIANT, SKU],
    );
    return { userId: user.rows[0].id, variantId: v.rows[0].id };
  });
});

test.afterAll(async () => {
  if (!ids) return;
  await withDb(async (db) => {
    await db.query('DELETE FROM payments WHERE order_id IN (SELECT id FROM orders WHERE user_id = $1)', [ids.userId]);
    await db.query('DELETE FROM orders WHERE user_id = $1', [ids.userId]); // order_items 跟著刪（Cascade）
    await db.query('DELETE FROM users WHERE id = $1', [ids.userId]); // cart_items 跟著刪
    await db.query('DELETE FROM product_variants WHERE id = $1', [ids.variantId]);
  });
});

/** 購物車只放這個規格 × quantity */
async function setCart(quantity: number) {
  await withDb(async (db) => {
    await db.query('DELETE FROM cart_items WHERE user_id = $1', [ids.userId]);
    await db.query(`INSERT INTO cart_items (user_id, variant_id, quantity, created_at, updated_at) VALUES ($1, $2, $3, now(), now())`, [
      ids.userId,
      ids.variantId,
      quantity,
    ]);
  });
}

/** 客人不經過畫面直接下單（cookie 登入的 POST 要帶本站 Origin，ADR-002）；回傳訂單編號 */
async function placeOrder(customer: BrowserContext, baseURL: string, fulfillmentMethod: 'DELIVERY' | 'PICKUP') {
  await setCart(1);
  const res = await customer.request.post('/api/orders', {
    headers: { origin: baseURL },
    data: {
      fulfillmentMethod,
      receiverName: NAME,
      receiverPhone: PHONE,
      ...(fulfillmentMethod === 'DELIVERY' ? { receiverAddress: ADDRESS } : {}),
    },
  });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()).data.orderNo as string;
}

/** 用 pg 把訂單改成已付款（或再改成可取貨） */
async function setStatus(orderNo: string, status: 'PAID' | 'SHIPPED') {
  await query(
    `UPDATE orders SET status = $2::"OrderStatus", paid_at = now(), shipped_at = CASE WHEN $3::boolean THEN now() ELSE NULL END
     WHERE order_no = $1`,
    [orderNo, status, status === 'SHIPPED'],
  );
}

async function newCustomer(browser: import('@playwright/test').Browser, baseURL: string) {
  const customer = await browser.newContext({ baseURL });
  await login(customer, { email: EMAIL, password: PASSWORD });
  return customer;
}

/** 攔下送往綠界測試環境的表單 POST（不真的連綠界） */
async function interceptEcpay(page: Page) {
  await page.route('https://payment-stage.ecpay.com.tw/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<p>綠界（測試攔截）</p>' });
  });
}

test('AC-47 自取 PAID 的明細：到店自取、沒有地址和物流單號、只有「可以取貨了」和取消；按下後變可取貨、只有「已取貨」和取消', async ({
  page,
  browser,
  baseURL,
}) => {
  const customer = await newCustomer(browser, baseURL!);
  let orderNo: string;
  try {
    orderNo = await placeOrder(customer, baseURL!, 'PICKUP');
  } finally {
    await customer.close();
  }
  await setStatus(orderNo, 'PAID');
  await login(page.context(), seedAdmin());

  await page.goto(`/admin/orders/${orderNo}`);
  await expect(page.getByTestId('admin-order-fulfillment')).toHaveText('到店自取');
  await expect(page.getByTestId('admin-order-status')).toHaveText('已付款');
  await expect(page.getByTestId('admin-order-tracking')).toHaveCount(0);
  await expect(page.getByText('地址', { exact: true })).toHaveCount(0);
  await expect(page.getByText(PHONE)).toBeVisible(); // 手機照常顯示，店員要核對末三碼
  const actions = page.getByTestId('admin-order-actions');
  await expect(actions.getByRole('button')).toHaveText(['可以取貨了', '取消訂單']);
  await expect(page.getByRole('button', { name: '出貨', exact: true })).toHaveCount(0);

  await actions.getByRole('button', { name: '可以取貨了' }).click();
  await expect(page.getByTestId('admin-order-status')).toHaveText('可取貨');
  await expect(page.getByTestId('admin-order-ready-at')).not.toHaveText('—');
  await expect(actions.getByRole('button')).toHaveText(['已取貨', '取消訂單']);
  await expect(page.getByRole('button', { name: '修改物流單號' })).toHaveCount(0);
  await expect(actions.getByText('交貨前先對照客人說的訂單編號和收件人手機末三碼')).toBeVisible();

  const [row] = await query<{ status: string; tracking_no: string | null }>('SELECT status::text AS status, tracking_no FROM orders WHERE order_no = $1', [
    orderNo,
  ]);
  expect(row).toEqual({ status: 'SHIPPED', tracking_no: null });
});

test('AC-46 列表有取貨方式欄；選「到店自取」篩選後只剩自取（只看這個測試建的訂單）', async ({ page, browser, baseURL }) => {
  const customer = await newCustomer(browser, baseURL!);
  let delivery: string;
  let pickup: string;
  try {
    delivery = await placeOrder(customer, baseURL!, 'DELIVERY');
    pickup = await placeOrder(customer, baseURL!, 'PICKUP');
  } finally {
    await customer.close();
  }
  await setStatus(pickup, 'SHIPPED');
  await login(page.context(), seedAdmin());

  // 用收件人姓名搜尋，只看這個檔案的客人（資料庫裡可能有其他測試的訂單）
  await page.goto(`/admin/orders?q=${encodeURIComponent(NAME)}`);
  const rowOf = (orderNo: string) => page.getByTestId('admin-order-row').filter({ hasText: orderNo });
  await expect(rowOf(delivery).getByTestId('admin-order-method')).toHaveText('宅配');
  await expect(rowOf(pickup).getByTestId('admin-order-method')).toHaveText('到店自取');
  await expect(rowOf(pickup)).toContainText('可取貨');

  await page.getByLabel('取貨方式').selectOption({ label: '到店自取' });
  await page.getByRole('button', { name: '查詢' }).click();
  await expect(page).toHaveURL(/method=PICKUP/);
  await expect(rowOf(pickup)).toHaveCount(1);
  await expect(rowOf(delivery)).toHaveCount(0);
  for (const method of await page.getByTestId('admin-order-method').allTextContents()) expect(method).toBe('到店自取');

  // 狀態篩選的文字（R10）
  await expect(page.getByLabel('狀態').getByRole('option')).toHaveText(['全部', '待付款', '已付款', '已出貨／可取貨', '已完成／已取貨', '已取消']);
});

test('smoke: 客人選自取下單 → 改成已付款 → 後台「可以取貨了」→ 客人看到可取貨 → 後台「已取貨」→ 客人看到已取貨', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const customer = await newCustomer(browser, baseURL!);
  try {
    // 1. 客人在結帳頁選到店自取、前往付款（綠界攔下來）
    await setCart(2);
    const customerPage = await customer.newPage();
    await interceptEcpay(customerPage);
    await customerPage.goto('/checkout');
    await customerPage.getByRole('radio', { name: '到店自取', exact: true }).check();
    await customerPage.getByRole('button', { name: '前往付款' }).click();
    await expect(customerPage.getByText('綠界（測試攔截）')).toBeVisible();
    const [order] = await query<{ order_no: string; fulfillment_method: string }>(
      `SELECT order_no, fulfillment_method::text AS fulfillment_method FROM orders WHERE user_id = $1 ORDER BY id DESC LIMIT 1`,
      [ids.userId],
    );
    expect(order.fulfillment_method).toBe('PICKUP');

    // 2. 測試資料改成已付款
    await setStatus(order.order_no, 'PAID');

    // 3. 後台按「可以取貨了」
    await login(page.context(), seedAdmin());
    await page.goto(`/admin/orders/${order.order_no}`);
    await page.getByRole('button', { name: '可以取貨了' }).click();
    await expect(page.getByTestId('admin-order-status')).toHaveText('可取貨');

    // 4. 客人的訂單頁顯示可取貨
    await customerPage.goto(`/orders/${order.order_no}`);
    await expect(customerPage.getByTestId('order-status')).toHaveText('可取貨');

    // 5. 後台按「已取貨」→ 客人看到已取貨
    await page.getByRole('button', { name: '已取貨' }).click();
    await expect(page.getByTestId('admin-order-status')).toHaveText('已取貨');
    await customerPage.reload();
    await expect(customerPage.getByTestId('order-status')).toHaveText('已取貨');
  } finally {
    await customer.close();
  }
});

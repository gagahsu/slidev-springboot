// 到店自取的畫面（004 v2.2 R12、R17～R19、§5 取貨資訊；AC-21、AC-26、AC-28、AC-29；plan §8.5）。
// 先跑 npx prisma db seed。做法同 orders.spec.ts：
// - 會員：用註冊 API 建這個檔案專用的帳號，跑完連同訂單、付款一起刪掉。
// - 商品：在 seed 的「招牌綜合 濾掛」底下多加一個規格 P = 450 元、庫存 100（450 × 2 → 小計 900；宅配運費 80）。
// - 用 pg 直接讀寫資料庫（Playwright 載不進 Prisma 產生的 ESM client）。
// - 結帳頁建立的訂單：取貨方式、收件地址用 pg 查 fulfillment_method、receiver_address（tasks.md「已決定」T18 做法 B）；
//   明細頁的「取貨方式」由 T19 補在 AC-21 的測試裡。
// - 訂單頁（T19）：訂單走 API 建，狀態和時間用 pg 改。
// - 「前往付款」成功後會用表單 POST 到綠界測試環境：用 page.route 攔下來，不真的連綠界。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { Client } from 'pg';

const RUN = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const EMAIL = `e2e-pickup-${RUN}@cafe.test`;
const PASSWORD = 'password123';
const NAME = '王小明';
const PHONE = '0912345678';
const PRODUCT = '招牌綜合 濾掛';
// RUN 最長 20 字：規格名稱、貨號要在 30 字以內（006 T1 的 VARCHAR 上限）
const VARIANT_450 = `E2E 自取 ${RUN}`;
const ADDRESS = '台北市中正區測試路 1 號';

/** 規格 §5「取貨資訊」4 行 */
const PICKUP_INFO_LINES = [
  '到店自取地址：台北市中正區轉角街 8 號',
  '營業時間：週二到週日 10:00–19:00，週一公休',
  '付款後請等訂單顯示「可取貨」再來，可取貨後保留 7 天。',
  '取貨時請告訴店員訂單編號和手機末三碼，誰來拿都可以。',
];

type Ids = { userId: number; p: number };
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

const query = <T extends object>(sql: string, params: unknown[]) =>
  withDb(async (db) => (await db.query<T>(sql, params)).rows);

test.beforeAll(async ({ playwright, baseURL }) => {
  const api = await playwright.request.newContext({ baseURL });
  const res = await api.post('/api/auth/register', { data: { name: NAME, email: EMAIL, password: PASSWORD, phone: PHONE } });
  expect(res.status(), '註冊測試會員失敗').toBe(200);
  await api.dispose();

  ids = await withDb(async (db) => {
    const user = await db.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [EMAIL]);
    const house = await db.query<{ id: number }>(`SELECT id FROM products WHERE name = $1 AND status = 'ON_SALE'`, [PRODUCT]);
    expect(house.rows, '找不到 seed 的招牌綜合 濾掛，先跑 npx prisma db seed').toHaveLength(1);
    const p = await db.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, name, sku, price, stock, sort_order, updated_at)
       VALUES ($1, $2, $3, 450, 100, 99, now()) RETURNING id`,
      [house.rows[0].id, VARIANT_450, `E2E-PK-${RUN}`],
    );
    return { userId: user.rows[0].id, p: p.rows[0].id };
  });
});

test.afterAll(async () => {
  if (!ids) return;
  await withDb(async (db) => {
    await db.query('DELETE FROM payments WHERE order_id IN (SELECT id FROM orders WHERE user_id = $1)', [ids.userId]);
    await db.query('DELETE FROM orders WHERE user_id = $1', [ids.userId]); // order_items 跟著刪（Cascade）
    await db.query('DELETE FROM users WHERE id = $1', [ids.userId]); // cart_items 跟著刪
    await db.query('DELETE FROM product_variants WHERE id = $1', [ids.p]);
  });
});

/** 購物車只放 P × quantity */
async function setCart(quantity: number) {
  await withDb(async (db) => {
    await db.query('DELETE FROM cart_items WHERE user_id = $1', [ids.userId]);
    await db.query(
      `INSERT INTO cart_items (user_id, variant_id, quantity, created_at, updated_at) VALUES ($1, $2, $3, now(), now())`,
      [ids.userId, ids.p, quantity],
    );
  });
}

async function login(context: BrowserContext) {
  const res = await context.request.post('/api/auth/login', { data: { email: EMAIL, password: PASSWORD } });
  expect(res.status()).toBe(200);
}

/** 攔下送往綠界測試環境的表單 POST（不真的連綠界），回傳送出的欄位 */
async function captureEcpayPost(page: Page): Promise<() => Promise<Record<string, string>>> {
  let resolve!: (v: Record<string, string>) => void;
  const posted = new Promise<Record<string, string>>((r) => (resolve = r));
  await page.route('https://payment-stage.ecpay.com.tw/**', async (route) => {
    resolve(Object.fromEntries(new URLSearchParams(route.request().postData() ?? '')));
    await route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<p>綠界（測試攔截）</p>' });
  });
  return () => posted;
}

/** 這位會員最新的一張訂單 */
const latestOrder = async () =>
  (
    await query<{ order_no: string; fulfillment_method: string; receiver_address: string; total_amount: number }>(
      `SELECT order_no, fulfillment_method::text AS fulfillment_method, receiver_address, total_amount
       FROM orders WHERE user_id = $1 ORDER BY id DESC LIMIT 1`,
      [ids.userId],
    )
  )[0];

const checkout = (page: Page) => ({
  delivery: page.getByRole('radio', { name: '宅配', exact: true }),
  pickup: page.getByRole('radio', { name: '到店自取', exact: true }),
  address: page.getByLabel('收件地址'),
  pickupInfo: page.getByTestId('pickup-info'),
  itemsAmount: page.getByTestId('checkout-items-amount'),
  shippingFee: page.getByTestId('checkout-shipping-fee'),
  totalAmount: page.getByTestId('checkout-total-amount'),
  submit: page.getByRole('button', { name: '前往付款' }),
});

/** 按「前往付款」，等送到綠界（攔截頁載入完）；回傳 POST /api/orders 的 body */
async function submitAndWait(page: Page) {
  const posted = await captureEcpayPost(page);
  const request = page.waitForRequest((r) => r.url().endsWith('/api/orders') && r.method() === 'POST');
  await checkout(page).submit.click();
  const body = (await request).postDataJSON() as Record<string, unknown>;
  const fields = await posted();
  await expect(page.getByText('綠界（測試攔截）')).toBeVisible();
  return { body, fields };
}

test('AC-28 預設宅配、有地址欄；選自取 → 地址欄不見、取貨資訊、運費 0；換回宅配 → 地址欄出現、運費照 003 R5', async ({
  page,
  context,
}) => {
  await setCart(2); // 小計 900：宅配運費 80（003 R5，未滿 1,000）
  await login(context);
  await page.goto('/checkout');
  const c = checkout(page);

  // 預設宅配
  await expect(c.delivery).toBeChecked();
  await expect(c.pickup).not.toBeChecked();
  await expect(c.address).toBeVisible();
  await expect(c.pickupInfo).toHaveCount(0);
  await expect(c.itemsAmount).toHaveText('NT$ 900');
  await expect(c.shippingFee).toHaveText('NT$ 80');
  await expect(c.totalAmount).toHaveText('NT$ 980');

  // 選到店自取
  await c.pickup.check();
  await expect(c.pickup).toBeChecked();
  await expect(c.address).toBeHidden();
  await expect(c.pickupInfo.getByRole('listitem')).toHaveText(PICKUP_INFO_LINES);
  await expect(c.itemsAmount).toHaveText('NT$ 900');
  await expect(c.shippingFee).toHaveText('NT$ 0');
  await expect(c.totalAmount).toHaveText('NT$ 900');

  // 換回宅配
  await c.delivery.check();
  await expect(c.delivery).toBeChecked();
  await expect(c.address).toBeVisible();
  await expect(c.pickupInfo).toHaveCount(0);
  await expect(c.shippingFee).toHaveText('NT$ 80');
  await expect(c.totalAmount).toHaveText('NT$ 980');
});

test('AC-28 宅配先填地址 → 選自取 → 換回宅配 → 地址還是剛剛填的；結帳 → 宅配訂單、收件地址是這個地址', async ({
  page,
  context,
}) => {
  await setCart(2);
  await login(context);
  await page.goto('/checkout');
  const c = checkout(page);

  await c.address.fill(ADDRESS);
  await c.pickup.check();
  await expect(c.address).toBeHidden();
  await c.delivery.check();
  await expect(c.address).toBeVisible();
  await expect(c.address).toHaveValue(ADDRESS);

  const { body, fields } = await submitAndWait(page);
  expect(body.fulfillmentMethod).toBe('DELIVERY');
  expect(body.receiverAddress).toBe(ADDRESS);
  expect(fields.TotalAmount).toBe('980');
  const order = await latestOrder();
  expect(order.fulfillment_method).toBe('DELIVERY');
  expect(order.receiver_address).toBe(ADDRESS);
  expect(order.total_amount).toBe(980);
});

test('AC-28 宅配先填地址 → 選自取 → 結帳 → 自取訂單、不送地址、收件地址是 ""', async ({ page, context }) => {
  await setCart(2);
  await login(context);
  await page.goto('/checkout');
  const c = checkout(page);

  await c.address.fill(ADDRESS);
  await c.pickup.check();

  const { body } = await submitAndWait(page);
  expect(body.fulfillmentMethod).toBe('PICKUP');
  expect(body).not.toHaveProperty('receiverAddress'); // 自取不送地址（R12）
  const order = await latestOrder();
  expect(order.fulfillment_method).toBe('PICKUP');
  expect(order.receiver_address).toBe('');
});

test('AC-21 選到店自取結帳成功 → 明細的總額是小計、運費 0；訂單是自取', async ({ page, context }) => {
  await setCart(2);
  await login(context);
  await page.goto('/checkout');
  const c = checkout(page);

  await c.pickup.check();
  const { fields } = await submitAndWait(page);
  expect(fields.TotalAmount).toBe('900');

  const order = await latestOrder();
  expect(order.fulfillment_method).toBe('PICKUP');
  await page.goto(`/orders/${order.order_no}`);
  await expect(page.getByTestId('fulfillment-method')).toHaveText('到店自取'); // T18 留給 T19 的畫面檢查
  await expect(page.getByTestId('order-status')).toHaveText('待付款');
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 900');
  await expect(page.getByTestId('shipping-fee')).toHaveText('NT$ 0');
  await expect(page.getByTestId('total-amount')).toHaveText('NT$ 900');
});

// ── T19：我的訂單、明細的取貨方式和狀態（AC-26、AC-29） ──

/** 不經過畫面直接下單（cookie 登入的 POST 要帶本站 Origin，ADR-002）；回傳訂單編號 */
async function placeOrder(context: BrowserContext, baseURL: string, fulfillmentMethod: 'DELIVERY' | 'PICKUP') {
  await setCart(1);
  const res = await context.request.post('/api/orders', {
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

const PAID_AT = '2026-12-19 15:00:00+08';
const SHIPPED_AT = '2026-12-20 10:00:00+08';
const COMPLETED_AT = '2026-12-21 14:30:00+08';

/** 用 pg 把訂單改成某個狀態，時間照狀態依序補上 */
async function setStatus(orderNo: string, status: 'PAID' | 'SHIPPED' | 'COMPLETED') {
  const shipped = status === 'SHIPPED' || status === 'COMPLETED' ? SHIPPED_AT : null;
  const completed = status === 'COMPLETED' ? COMPLETED_AT : null;
  await query(
    `UPDATE orders SET status = $2::"OrderStatus", paid_at = $3::timestamptz,
       shipped_at = $4::timestamptz, completed_at = $5::timestamptz
     WHERE order_no = $1`,
    [orderNo, status, PAID_AT, shipped, completed],
  );
}

const detail = (page: Page) => ({
  status: page.getByTestId('order-status'),
  method: page.getByTestId('fulfillment-method'),
  pickupInfo: page.getByTestId('pickup-info'),
  addressLabel: page.getByText('地址', { exact: true }),
  trackingNo: page.getByText('物流單號'),
  readyAt: page.getByTestId('pickup-ready-at'),
  pickedUpAt: page.getByTestId('picked-up-at'),
});

test('AC-29 自取的已付款、可取貨、已取貨 → 到店自取、沒有地址和物流單號、有取貨資訊；可取貨多可取貨時間、已取貨多取貨時間', async ({
  page,
  context,
  baseURL,
}) => {
  await login(context);
  const paid = await placeOrder(context, baseURL!, 'PICKUP');
  await setStatus(paid, 'PAID');
  const ready = await placeOrder(context, baseURL!, 'PICKUP');
  await setStatus(ready, 'SHIPPED');
  const done = await placeOrder(context, baseURL!, 'PICKUP');
  await setStatus(done, 'COMPLETED');

  const cases = [
    { orderNo: paid, label: '已付款', readyAt: null, pickedUpAt: null },
    { orderNo: ready, label: '可取貨', readyAt: '2026-12-20 10:00', pickedUpAt: null },
    { orderNo: done, label: '已取貨', readyAt: '2026-12-20 10:00', pickedUpAt: '2026-12-21 14:30' },
  ];
  for (const c of cases) {
    await page.goto(`/orders/${c.orderNo}`);
    const d = detail(page);
    await expect(d.status).toHaveText(c.label);
    await expect(d.method).toHaveText('到店自取');
    await expect(d.addressLabel).toHaveCount(0);
    await expect(d.trackingNo).toHaveCount(0);
    await expect(d.pickupInfo.getByRole('listitem')).toHaveText(PICKUP_INFO_LINES);
    // 收件人、手機照樣顯示（R19 核對末三碼）
    await expect(page.getByRole('definition').filter({ hasText: new RegExp(`^${NAME}$`) })).toBeVisible();
    await expect(page.getByRole('definition').filter({ hasText: new RegExp(`^${PHONE}$`) })).toBeVisible();

    if (c.readyAt) {
      await expect(d.readyAt).toContainText('可取貨時間');
      await expect(d.readyAt).toContainText(c.readyAt);
    } else {
      await expect(d.readyAt).toHaveCount(0);
      await expect(page.getByText('可取貨時間')).toHaveCount(0);
    }
    if (c.pickedUpAt) {
      await expect(d.pickedUpAt).toContainText('取貨時間');
      await expect(d.pickedUpAt).toContainText(c.pickedUpAt);
    } else {
      await expect(d.pickedUpAt).toHaveCount(0);
      await expect(page.getByText('取貨時間', { exact: true })).toHaveCount(0);
    }
  }
});

test('AC-26 列表和明細：自取顯示可取貨、已取貨；宅配顯示已出貨、已完成', async ({ page, context, baseURL }) => {
  await login(context);
  const cases = [
    { method: 'PICKUP', status: 'SHIPPED', label: '可取貨', methodLabel: '到店自取' },
    { method: 'PICKUP', status: 'COMPLETED', label: '已取貨', methodLabel: '到店自取' },
    { method: 'DELIVERY', status: 'SHIPPED', label: '已出貨', methodLabel: '宅配' },
    { method: 'DELIVERY', status: 'COMPLETED', label: '已完成', methodLabel: '宅配' },
  ] as const;
  const orders: { orderNo: string; method: string; label: string; methodLabel: string }[] = [];
  for (const c of cases) {
    const orderNo = await placeOrder(context, baseURL!, c.method);
    await setStatus(orderNo, c.status);
    orders.push({ orderNo, ...c });
  }

  await page.goto('/orders');
  for (const o of orders) {
    const row = page.getByTestId('order-row').filter({ hasText: o.orderNo });
    await expect(row.getByTestId('order-status')).toHaveText(o.label);
  }

  for (const o of orders) {
    await page.goto(`/orders/${o.orderNo}`);
    const d = detail(page);
    await expect(d.status).toHaveText(o.label);
    await expect(d.method).toHaveText(o.methodLabel);
    if (o.method === 'DELIVERY') {
      // 宅配其他照舊：有地址；沒有取貨資訊、可取貨時間、取貨時間
      await expect(page.getByText(ADDRESS, { exact: true })).toBeVisible();
      await expect(d.pickupInfo).toHaveCount(0);
      await expect(d.readyAt).toHaveCount(0);
      await expect(d.pickedUpAt).toHaveCount(0);
    }
  }
});

// ── T21：明細頁的「保留到 M/D（星期）」（AC-33、R18 v2.2） ──

const holdUntil = (page: Page) => page.getByTestId('pickup-hold-until');

test('AC-33 自取可取貨：明細顯示保留到；過了保留日期照樣顯示同一句；列表不顯示', async ({ page, context, baseURL }) => {
  await login(context);
  const ready = await placeOrder(context, baseURL!, 'PICKUP');
  await setStatus(ready, 'SHIPPED'); // 可取貨時間台北 2026-12-20 10:00
  const old = await placeOrder(context, baseURL!, 'PICKUP');
  await setStatus(old, 'SHIPPED');
  await query(`UPDATE orders SET shipped_at = '2026-12-01 10:00:00+08'::timestamptz WHERE order_no = $1`, [old]);

  await page.goto(`/orders/${ready}`);
  await expect(detail(page).status).toHaveText('可取貨');
  await expect(holdUntil(page)).toHaveText('保留到 12/26（六）');

  // 已經過了保留日期（12/7）：同一句，沒有其他過期的字
  await page.goto(`/orders/${old}`);
  await expect(detail(page).status).toHaveText('可取貨');
  await expect(holdUntil(page)).toHaveText('保留到 12/7（一）');
  await expect(page.getByText('保留到')).toHaveCount(1);
  await expect(page.getByText(/過期|逾期|已超過/)).toHaveCount(0);

  // 我的訂單列表一律不顯示
  await page.goto('/orders');
  await expect(page.getByTestId('order-row').filter({ hasText: ready })).toBeVisible();
  await expect(page.getByText('保留到')).toHaveCount(0);
});

test('AC-33 自取的已付款、已取貨、已取消和宅配的已出貨 → 明細沒有保留到', async ({ page, context, baseURL }) => {
  await login(context);
  const paid = await placeOrder(context, baseURL!, 'PICKUP');
  await setStatus(paid, 'PAID');
  const done = await placeOrder(context, baseURL!, 'PICKUP');
  await setStatus(done, 'COMPLETED');
  const cancelled = await placeOrder(context, baseURL!, 'PICKUP');
  await setStatus(cancelled, 'SHIPPED'); // 可取貨之後被管理員取消（R18），shipped_at 留著
  await query(
    `UPDATE orders SET status = 'CANCELLED'::"OrderStatus", cancelled_at = now(), cancel_reason = '測試取消' WHERE order_no = $1`,
    [cancelled],
  );
  const delivery = await placeOrder(context, baseURL!, 'DELIVERY');
  await setStatus(delivery, 'SHIPPED');

  const cases = [
    { orderNo: paid, label: '已付款' },
    { orderNo: done, label: '已取貨' },
    { orderNo: cancelled, label: '已取消' },
    { orderNo: delivery, label: '已出貨' },
  ];
  for (const c of cases) {
    await page.goto(`/orders/${c.orderNo}`);
    await expect(detail(page).status).toHaveText(c.label);
    await expect(holdUntil(page)).toHaveCount(0);
    await expect(page.getByText('保留到')).toHaveCount(0);
  }
});

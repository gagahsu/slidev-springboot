// 結帳、我的訂單、訂單明細（004 R2、R7、R12、R13；AC-02、AC-07、AC-12、AC-16～AC-18；plan §3.5、§3.7、§3.8）。
// 先跑 npx prisma db seed。
// - 會員：用註冊 API 建這個檔案專用的兩個帳號（王小明有手機、另一個沒有手機），跑完連同訂單一起刪掉。
// - 商品：在 seed 的「招牌綜合 濾掛」底下多加兩個規格（不多一個上架商品，列表的張數、起始價都不變；做法同 cart-member.spec.ts）：
//   P = 450 元、庫存 100（AC-02：450 × 2 → 980）；S = 300 元、庫存 1（放 2 件 → 庫存不足，不能結帳）。
// - 用 pg 直接寫資料庫：Playwright 把測試轉成 CommonJS，載不進 Prisma 產生的 ESM client（002 T8 的做法）。
// - AC-19（按一次到綠界，005 T12）：「前往付款」成功後用表單 POST 到綠界測試環境，用 page.route 攔下來看欄位，
//   不真的連綠界。會建立付款紀錄，所以刪訂單前先刪付款（payments 對 orders 是 Restrict）。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { Client } from 'pg';

// RUN 最長 20 字（13 位毫秒 + "-" + 最多 6 位亂數）。用它組出來的貨號、規格名稱要在 30 字以內、商品名稱 50 字以內（006 T1 的 VARCHAR 上限）
const RUN = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const EMAIL = `e2e-orders-${RUN}@cafe.test`;
const EMAIL_NO_PHONE = `e2e-orders-nophone-${RUN}@cafe.test`;
const PASSWORD = 'password123';
const NAME = '王小明';
const PHONE = '0912345678';
const PRODUCT = '招牌綜合 濾掛';
const VARIANT_450 = `E2E 450 ${RUN}`;
const VARIANT_SHORT = `E2E 庫存 1 ${RUN}`;
const ADDRESS = '台北市大安區復興南路一段 1 號';

type Ids = { userId: number; noPhoneUserId: number; p: number; s: number };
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
  for (const data of [
    { name: NAME, email: EMAIL, password: PASSWORD, phone: PHONE },
    { name: '沒有手機', email: EMAIL_NO_PHONE, password: PASSWORD },
  ]) {
    const res = await api.post('/api/auth/register', { data });
    expect(res.status(), '註冊測試會員失敗').toBe(200);
  }
  await api.dispose();

  ids = await withDb(async (db) => {
    const users = await db.query<{ id: number; email: string }>('SELECT id, email FROM users WHERE email = ANY($1)', [
      [EMAIL, EMAIL_NO_PHONE],
    ]);
    const house = await db.query<{ id: number }>(`SELECT id FROM products WHERE name = $1 AND status = 'ON_SALE'`, [PRODUCT]);
    expect(house.rows, '找不到 seed 的招牌綜合 濾掛，先跑 npx prisma db seed').toHaveLength(1);

    const insertVariant = (name: string, sku: string, price: number, stock: number) =>
      db.query<{ id: number }>(
        `INSERT INTO product_variants (product_id, name, sku, price, stock, sort_order, updated_at)
         VALUES ($1, $2, $3, $4, $5, 99, now()) RETURNING id`,
        [house.rows[0].id, name, sku, price, stock],
      );
    const p = await insertVariant(VARIANT_450, `E2E-ORD-P-${RUN}`, 450, 100);
    const s = await insertVariant(VARIANT_SHORT, `E2E-ORD-S-${RUN}`, 300, 1);
    return {
      userId: users.rows.find((u) => u.email === EMAIL)!.id,
      noPhoneUserId: users.rows.find((u) => u.email === EMAIL_NO_PHONE)!.id,
      p: p.rows[0].id,
      s: s.rows[0].id,
    };
  });
});

test.afterAll(async () => {
  if (!ids) return;
  await withDb(async (db) => {
    const users = [ids.userId, ids.noPhoneUserId];
    await db.query('DELETE FROM payments WHERE order_id IN (SELECT id FROM orders WHERE user_id = ANY($1))', [users]);
    await db.query('DELETE FROM orders WHERE user_id = ANY($1)', [users]); // order_items 跟著刪（Cascade）
    await db.query('DELETE FROM users WHERE id = ANY($1)', [users]); // cart_items 跟著刪
    await db.query('DELETE FROM product_variants WHERE id = ANY($1)', [[ids.p, ids.s]]);
  });
});

/** 清空這位會員的購物車，依序放進去 */
async function setCart(userId: number, lines: { variantId: number; quantity: number }[]) {
  await withDb(async (db) => {
    await db.query('DELETE FROM cart_items WHERE user_id = $1', [userId]);
    for (const [i, l] of lines.entries()) {
      await db.query(
        `INSERT INTO cart_items (user_id, variant_id, quantity, created_at, updated_at)
         VALUES ($1, $2, $3, now() - make_interval(secs => $4), now())`,
        [userId, l.variantId, l.quantity, lines.length - i],
      );
    }
  });
}

const query = <T extends object>(sql: string, params: unknown[]) =>
  withDb(async (db) => (await db.query<T>(sql, params)).rows);

const cartCount = async () =>
  Number((await query<{ n: string }>('SELECT count(*) AS n FROM cart_items WHERE user_id = $1', [ids.userId]))[0].n);
const orderCount = async () =>
  Number((await query<{ n: string }>('SELECT count(*) AS n FROM orders WHERE user_id = $1', [ids.userId]))[0].n);
const stockOf = async (variantId: number) =>
  (await query<{ stock: number }>('SELECT stock FROM product_variants WHERE id = $1', [variantId]))[0].stock;

async function login(context: BrowserContext, email = EMAIL) {
  const res = await context.request.post('/api/auth/login', { data: { email, password: PASSWORD } });
  expect(res.status()).toBe(200);
}

/** 不經過畫面直接下單（cookie 登入的 POST 要帶本站 Origin，ADR-002）；回傳訂單編號 */
async function placeOrder(context: BrowserContext, baseURL: string, quantity = 1): Promise<string> {
  await setCart(ids.userId, [{ variantId: ids.p, quantity }]);
  const res = await context.request.post('/api/orders', {
    headers: { origin: baseURL },
    data: { receiverName: NAME, receiverPhone: PHONE, receiverAddress: ADDRESS },
  });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()).data.orderNo as string;
}

/** 攔下送往綠界測試環境的表單 POST（不真的連綠界），回傳送出的欄位 */
async function captureEcpayPost(page: Page): Promise<() => Promise<Record<string, string>>> {
  let resolve!: (v: Record<string, string>) => void;
  const posted = new Promise<Record<string, string>>((r) => (resolve = r));
  await page.route('https://payment-stage.ecpay.com.tw/**', async (route) => {
    const req = route.request();
    expect(req.method()).toBe('POST');
    resolve(Object.fromEntries(new URLSearchParams(req.postData() ?? '')));
    await route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<p>綠界（測試攔截）</p>' });
  });
  return () => posted;
}

/** 這位會員最新的一張訂單 */
const latestOrderNo = async () =>
  (await query<{ order_no: string }>('SELECT order_no FROM orders WHERE user_id = $1 ORDER BY id DESC LIMIT 1', [ids.userId]))[0]
    .order_no;

const form = (page: Page) => ({
  name: page.getByLabel('收件人姓名'),
  phone: page.getByLabel('手機'),
  address: page.getByLabel('收件地址'),
  submit: page.getByRole('button', { name: '前往付款' }),
});

test('AC-17 結帳頁已填好會員的姓名、手機，地址空白', async ({ page, context }) => {
  await setCart(ids.userId, [{ variantId: ids.p, quantity: 2 }]);
  await login(context);
  await page.goto('/checkout');

  const f = form(page);
  await expect(f.name).toHaveValue(NAME);
  await expect(f.phone).toHaveValue(PHONE);
  await expect(f.address).toHaveValue('');
});

test('AC-17 會員沒填手機 → 手機空白', async ({ page, context }) => {
  await setCart(ids.noPhoneUserId, [{ variantId: ids.p, quantity: 1 }]);
  await login(context, EMAIL_NO_PHONE);
  await page.goto('/checkout');

  const f = form(page);
  await expect(f.name).toHaveValue('沒有手機');
  await expect(f.phone).toHaveValue('');
  await expect(f.address).toHaveValue('');
});

test('AC-02 從購物車結帳成功 → 訂單明細，小計 900、運費 80、總額 980', async ({ page, context }) => {
  await setCart(ids.userId, [{ variantId: ids.p, quantity: 2 }]);
  const before = await orderCount();
  await login(context);
  await page.goto('/cart');

  await page.getByRole('link', { name: '前往結帳' }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  const f = form(page);
  await f.address.fill(ADDRESS);
  const posted = await captureEcpayPost(page);
  await f.submit.click();

  // 005 之後「前往付款」直接到綠界（AC-19 另外測）；這裡等送出之後，到訂單明細頁看金額
  // 要等攔截的綠界頁真的載入完：posted() 在攔截一開始就 resolve，這時轉頁還沒完成，馬上 goto 會被它打斷
  await posted();
  await expect(page.getByText('綠界（測試攔截）')).toBeVisible();
  await page.goto(`/orders/${await latestOrderNo()}`);
  await expect(page.getByTestId('order-status')).toHaveText('待付款');
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 900');
  await expect(page.getByTestId('shipping-fee')).toHaveText('NT$ 80');
  await expect(page.getByTestId('total-amount')).toHaveText('NT$ 980');
  await expect(page.getByTestId('order-line')).toHaveCount(1);
  await expect(page.getByTestId('order-line')).toContainText(VARIANT_450);
  await expect(page.getByText(ADDRESS)).toBeVisible();

  expect(await orderCount()).toBe(before + 1);
  expect(await cartCount()).toBe(0); // R6
});

test('AC-19 在結帳頁按「前往付款」→ 訂單成立，直接送往綠界付款頁', async ({ page, context }) => {
  await setCart(ids.userId, [{ variantId: ids.p, quantity: 2 }]);
  const before = await orderCount();
  await login(context);
  await page.goto('/checkout');

  const posted = await captureEcpayPost(page);
  const f = form(page);
  await f.address.fill(ADDRESS);
  await f.submit.click();

  const fields = await posted();
  expect(await orderCount()).toBe(before + 1);
  expect(fields.TotalAmount).toBe('980');
  expect(fields.CheckMacValue).toMatch(/^[0-9A-F]{64}$/);
  const [payment] = await query<{ order_no: string; amount: number; status: string }>(
    `SELECT o.order_no, p.amount, p.status FROM payments p JOIN orders o ON o.id = p.order_id
     WHERE p.merchant_trade_no = $1`,
    [fields.MerchantTradeNo],
  );
  expect(payment).toEqual({ order_no: await latestOrderNo(), amount: 980, status: 'PENDING' });
  await expect(page.getByText('綠界（測試攔截）')).toBeVisible();
});

test('AC-16 我的訂單列表和明細顯示 待付款', async ({ page, context, baseURL }) => {
  await login(context);
  const orderNo = await placeOrder(context, baseURL!);

  await page.goto('/orders');
  const row = page.getByTestId('order-row').filter({ hasText: orderNo });
  await expect(row.getByTestId('order-status')).toHaveText('待付款');

  await row.getByRole('link', { name: orderNo }).click();
  await expect(page).toHaveURL(new RegExp(`/orders/${orderNo}$`));
  // client 端換頁後，上一頁（列表）會被藏起來留在 DOM 裡（cacheComponents 的 <Activity>），只看畫面上看得到的
  await expect(page.getByTestId('order-status').filter({ visible: true })).toHaveText('待付款');
  await expect(page.getByRole('heading', { level: 1, name: `訂單 ${orderNo}` })).toBeVisible();
});

test('AC-18 待付款顯示付款期限，已付款、取消後不顯示', async ({ page, context, baseURL }) => {
  await login(context);
  const orderNo = await placeOrder(context, baseURL!);
  // 下單時間改成台北時間 14:05（UTC 06:05）
  const at1405 = `${new Date().toISOString().slice(0, 10)}T06:05:00Z`;
  await query('UPDATE orders SET created_at = $2 WHERE order_no = $1', [orderNo, at1405]);

  await page.goto(`/orders/${orderNo}`);
  await expect(page.getByTestId('order-status')).toHaveText('待付款');
  await expect(page.getByTestId('payment-deadline')).toHaveText('請在 14:35 前付款');

  await page.getByRole('button', { name: '取消訂單' }).click();
  await expect(page.getByTestId('order-status')).toHaveText('已取消');
  await expect(page.getByTestId('payment-deadline')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('order-status')).toHaveText('已取消');
  await expect(page.getByText('前付款')).toHaveCount(0);

  // 已付款的不顯示（付款在 005 做，這裡直接改資料庫）
  const paidNo = await placeOrder(context, baseURL!);
  await query(`UPDATE orders SET status = 'PAID', paid_at = now() WHERE order_no = $1`, [paidNo]);
  await page.goto(`/orders/${paidNo}`);
  await expect(page.getByTestId('order-status')).toHaveText('已付款');
  await expect(page.getByText('前付款')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '取消訂單' })).toHaveCount(0);
});

test('AC-07 在明細頁取消待付款訂單 → 已取消、庫存加回', async ({ page, context, baseURL }) => {
  await login(context);
  const stockBefore = await stockOf(ids.p);
  const orderNo = await placeOrder(context, baseURL!, 2);
  expect(await stockOf(ids.p)).toBe(stockBefore - 2);

  await page.goto(`/orders/${orderNo}`);
  await page.getByRole('button', { name: '取消訂單' }).click();

  await expect(page.getByTestId('order-status')).toHaveText('已取消');
  await expect(page.getByRole('button', { name: '取消訂單' })).toHaveCount(0);
  const [row] = await query<{ status: string; cancel_reason: string }>(
    'SELECT status, cancel_reason FROM orders WHERE order_no = $1',
    [orderNo],
  );
  expect(row).toEqual({ status: 'CANCELLED', cancel_reason: '客人取消' });
  expect(await stockOf(ids.p)).toBe(stockBefore);
});

test('AC-12 手機填 0212345678 → 畫面顯示 手機格式不正確，沒有訂單、購物車不變', async ({ page, context }) => {
  await setCart(ids.userId, [{ variantId: ids.p, quantity: 2 }]);
  const before = await orderCount();
  await login(context);
  await page.goto('/checkout');

  const f = form(page);
  await f.phone.fill('0212345678');
  await f.address.fill(ADDRESS);
  await f.submit.click();

  // Next 的換頁播報（#__next-route-announcer__）也是 role=alert，用文字篩選
  await expect(page.getByRole('alert').filter({ hasText: '手機格式不正確' })).toHaveText('手機格式不正確');
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(f.submit).toBeEnabled(); // 失敗後可以改了再送
  expect(await orderCount()).toBe(before);
  expect(await cartCount()).toBe(1);
});

test('smoke: 我的訂單列表', async ({ page, context, baseURL }) => {
  await query('DELETE FROM payments WHERE order_id IN (SELECT id FROM orders WHERE user_id = $1)', [ids.userId]);
  await query('DELETE FROM orders WHERE user_id = $1', [ids.userId]);
  await login(context);
  const older = await placeOrder(context, baseURL!, 2);
  const newer = await placeOrder(context, baseURL!, 3);

  await page.goto('/');
  await page.getByRole('banner').getByRole('link', { name: '我的訂單' }).click();
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByRole('heading', { level: 1, name: '我的訂單' })).toBeVisible();

  // 新的在前；件數 = 數量加總（R11）；總額 450 × 3 = 1350 免運、450 × 2 + 80 = 980
  const rows = page.getByTestId('order-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(newer);
  await expect(rows.nth(0)).toContainText('3 件');
  await expect(rows.nth(0)).toContainText('NT$ 1,350');
  await expect(rows.nth(1)).toContainText(older);
  await expect(rows.nth(1)).toContainText('2 件');
  await expect(rows.nth(1)).toContainText('NT$ 980');
});

test('smoke: 有不能買的行時不能結帳', async ({ page, context }) => {
  await setCart(ids.userId, [
    { variantId: ids.p, quantity: 1 },
    { variantId: ids.s, quantity: 2 },
  ]);
  await login(context);
  await page.goto('/cart');

  await expect(page.getByTestId('cart-line')).toHaveCount(2);
  // 停用的「前往結帳」不是連結，是停用的按鈕，旁邊提示先處理
  await expect(page.getByRole('link', { name: '前往結帳' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '前往結帳' })).toBeDisabled();
  await expect(page.getByTestId('checkout-blocked')).toBeVisible();

  // 刪掉不能買的那一行 → 可以結帳
  await page.getByTestId('cart-line').filter({ hasText: VARIANT_SHORT }).getByRole('button', { name: '刪除' }).click();
  await expect(page.getByRole('link', { name: '前往結帳' })).toBeVisible();
  await expect(page.getByTestId('checkout-blocked')).toHaveCount(0);
});

// 005 付款畫面：前往付款、付款結果頁、LINE 提示（規格 R11、R12；AC-18、AC-22；plan §3.3、§3.4、§5.1）。
// 先跑 npx prisma db seed。不連綠界：
// - 送往綠界的表單 POST 用 page.route 攔下來（只看欄位，不真的打到 payment-stage.ecpay.com.tw）。
// - 付款通知由測試自己用綠界公開的測試金鑰簽（tests/helpers/ecpay.ts），直接 POST 到本機的 notify。
//   本機 .env 要設綠界測試商店那組（.env.example 的值），簽出來的檢查碼才驗得過。
// - 會員、規格、訂單、付款都是這個檔案自己建的，跑完刪掉（付款 → 訂單 → 會員 → 規格；payments 對 orders 是 Restrict）。
// - 用 pg 直接寫資料庫：Playwright 把測試轉成 CommonJS，載不進 Prisma 產生的 ESM client（同 orders.spec.ts）。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { test, expect, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';
import { Client } from 'pg';
import { signedNotify, toFormBody } from '../helpers/ecpay';

// RUN 最長 20 字（13 位毫秒 + "-" + 最多 6 位亂數）。用它組出來的貨號、規格名稱要在 30 字以內、商品名稱 50 字以內（006 T1 的 VARCHAR 上限）
const RUN = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const EMAIL = `e2e-payment-${RUN}@cafe.test`;
const PASSWORD = 'password123';
const NAME = '付款測試';
const PHONE = '0912345678';
const PRODUCT = '招牌綜合 濾掛';
const VARIANT = `E2E 付款 ${RUN}`;
const ADDRESS = '台北市大安區復興南路一段 1 號';
const ECPAY_CASHIER = 'https://payment-stage.ecpay.com.tw/**';
const LINE_HINT = '如果在 LINE 或 Facebook 裡開啟，請改用 Safari 或 Chrome 付款';

let userId: number;
let variantId: number;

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

  await withDb(async (db) => {
    userId = (await db.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [EMAIL])).rows[0].id;
    const house = await db.query<{ id: number }>(`SELECT id FROM products WHERE name = $1 AND status = 'ON_SALE'`, [PRODUCT]);
    expect(house.rows, '找不到 seed 的招牌綜合 濾掛，先跑 npx prisma db seed').toHaveLength(1);
    const v = await db.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, name, sku, price, stock, sort_order, updated_at)
       VALUES ($1, $2, $3, 450, 100, 99, now()) RETURNING id`,
      [house.rows[0].id, VARIANT, `E2E-PAY-${RUN}`],
    );
    variantId = v.rows[0].id;
  });
});

test.afterAll(async () => {
  if (!userId) return;
  await withDb(async (db) => {
    await db.query('DELETE FROM payments WHERE order_id IN (SELECT id FROM orders WHERE user_id = $1)', [userId]);
    await db.query('DELETE FROM orders WHERE user_id = $1', [userId]);
    await db.query('DELETE FROM users WHERE id = $1', [userId]);
    if (variantId) await db.query('DELETE FROM product_variants WHERE id = $1', [variantId]);
  });
});

async function setCart(quantity: number) {
  await withDb(async (db) => {
    await db.query('DELETE FROM cart_items WHERE user_id = $1', [userId]);
    await db.query(
      `INSERT INTO cart_items (user_id, variant_id, quantity, created_at, updated_at) VALUES ($1, $2, $3, now(), now())`,
      [userId, variantId, quantity],
    );
  });
}

async function login(context: BrowserContext) {
  const res = await context.request.post('/api/auth/login', { data: { email: EMAIL, password: PASSWORD } });
  expect(res.status()).toBe(200);
}

/** 不經過畫面直接下單（450 × 2 + 運費 80 = 980）；回傳訂單編號 */
async function placeOrder(context: BrowserContext, baseURL: string): Promise<string> {
  await setCart(2);
  const res = await context.request.post('/api/orders', {
    headers: { origin: baseURL },
    data: { receiverName: NAME, receiverPhone: PHONE, receiverAddress: ADDRESS },
  });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()).data.orderNo as string;
}

/** 不經過畫面建立一筆付款（等於按了「前往付款」但還沒付）；回傳送綠界的欄位 */
async function createPayment(context: BrowserContext, baseURL: string, orderNo: string): Promise<Record<string, string>> {
  const res = await context.request.post(`/api/orders/${orderNo}/payments/ecpay`, { headers: { origin: baseURL } });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()).data.fields as Record<string, string>;
}

/** 綠界的付款通知：測試金鑰簽好，POST 到本機的 notify */
async function sendNotify(request: APIRequestContext, overrides: Record<string, string>) {
  const res = await request.post('/api/payments/ecpay/notify', {
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    data: toFormBody(signedNotify(overrides)),
  });
  expect(await res.text(), '通知沒有被接受：本機 .env 要設綠界測試商店的金鑰').toBe('1|OK');
}

/** 攔下送往綠界的表單 POST，回傳送出的欄位 */
async function captureEcpayPost(page: Page): Promise<() => Promise<Record<string, string>>> {
  let resolve!: (v: Record<string, string>) => void;
  const posted = new Promise<Record<string, string>>((r) => (resolve = r));
  await page.route(ECPAY_CASHIER, async (route) => {
    const req = route.request();
    expect(req.method()).toBe('POST');
    resolve(Object.fromEntries(new URLSearchParams(req.postData() ?? '')));
    await route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<p>綠界（測試攔截）</p>' });
  });
  return () => posted;
}

test('AC-22 結帳頁的「前往付款」下方有 LINE 提示', async ({ page, context }) => {
  await setCart(1);
  await login(context);
  await page.goto('/checkout');

  await expect(page.getByRole('button', { name: '前往付款' })).toBeVisible();
  await expect(page.getByText(LINE_HINT)).toBeVisible();
});

test('AC-22 待付款的明細頁有「前往付款」和 LINE 提示', async ({ page, context, baseURL }) => {
  await login(context);
  const orderNo = await placeOrder(context, baseURL!);

  await page.goto(`/orders/${orderNo}`);
  await expect(page.getByTestId('order-status')).toHaveText('待付款');
  await expect(page.getByRole('button', { name: '前往付款' })).toBeVisible();
  await expect(page.getByText(LINE_HINT)).toBeVisible();
});

test('AC-18 明細頁按「前往付款」→ 表單送往綠界，欄位有 CheckMacValue', async ({ page, context, baseURL }) => {
  await login(context);
  const orderNo = await placeOrder(context, baseURL!);
  const posted = await captureEcpayPost(page);

  await page.goto(`/orders/${orderNo}`);
  await page.getByRole('button', { name: '前往付款' }).click();

  const fields = await posted();
  expect(fields.CheckMacValue).toMatch(/^[0-9A-F]{64}$/);
  expect(fields.MerchantTradeNo).toMatch(/^CS\d{16}$/);
  expect(fields.TotalAmount).toBe('980');
  const rows = await query<{ n: string }>(
    'SELECT count(*) AS n FROM payments p JOIN orders o ON o.id = p.order_id WHERE o.order_no = $1 AND p.merchant_trade_no = $2',
    [orderNo, fields.MerchantTradeNo],
  );
  expect(Number(rows[0].n)).toBe(1);
});

test('AC-18 結果頁：確認中 → 收到付款通知 → 付款成功', async ({ page, context, baseURL }) => {
  await login(context);
  const orderNo = await placeOrder(context, baseURL!);
  const fields = await createPayment(context, baseURL!, orderNo);

  await page.goto(`/orders/${orderNo}/result`);
  await expect(page.getByText('付款確認中，請稍候')).toBeVisible();

  await sendNotify(context.request, { MerchantTradeNo: fields.MerchantTradeNo, TradeAmt: fields.TotalAmount });
  // 結果頁每 3 秒重讀一次
  await expect(page.getByText('付款成功')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('付款確認中，請稍候')).toHaveCount(0);
});

test('AC-18 結果頁：已付款 → 付款成功', async ({ page, context, baseURL }) => {
  await login(context);
  const orderNo = await placeOrder(context, baseURL!);
  const fields = await createPayment(context, baseURL!, orderNo);
  await sendNotify(context.request, { MerchantTradeNo: fields.MerchantTradeNo, TradeAmt: fields.TotalAmount });

  await page.goto(`/orders/${orderNo}/result`);
  await expect(page.getByText('付款成功')).toBeVisible();
  await expect(page.getByRole('button', { name: '前往付款' })).toHaveCount(0);
});

test('AC-18 結果頁：最新一筆付款失敗 → 付款沒有成功，可以再付一次 和「前往付款」', async ({ page, context, baseURL }) => {
  await login(context);
  const orderNo = await placeOrder(context, baseURL!);
  const fields = await createPayment(context, baseURL!, orderNo);
  await sendNotify(context.request, {
    MerchantTradeNo: fields.MerchantTradeNo,
    TradeAmt: fields.TotalAmount,
    RtnCode: '10100248',
    RtnMsg: '拒絕交易',
  });

  await page.goto(`/orders/${orderNo}/result`);
  await expect(page.getByText('付款沒有成功，可以再付一次')).toBeVisible();
  await expect(page.getByRole('button', { name: '前往付款' })).toBeVisible();

  // 再付一次：新的一筆送往綠界
  const posted = await captureEcpayPost(page);
  await page.getByRole('button', { name: '前往付款' }).click();
  const again = await posted();
  expect(again.CheckMacValue).toMatch(/^[0-9A-F]{64}$/);
  expect(again.MerchantTradeNo).not.toBe(fields.MerchantTradeNo);
});

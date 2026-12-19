// 登入（或註冊）後把訪客購物車合併進資料庫（003 R7；AC-09、AC-10；plan §3.3）。先跑 npx prisma db seed。
// - 每個測試用註冊 API 建自己的會員（不動 seed 會員的購物車），跑完刪掉；登入／註冊走畫面上的表單（Server Action），
//   合併由頁首的 <GuestCartMerger> 在登入後第一個頁面做。
// - AC-10 的「庫存 50」用 seed 的「耶加雪菲 濾掛 10 入」（DRIP-YIRG-10，庫存 50）；
//   「庫存 4」在 seed 的「招牌綜合 濾掛」底下多加一個 300 元、庫存 4 的規格（同 cart-member.spec.ts 的做法，列表的張數與起始價不變）。
//   合併不扣庫存，seed 的資料不會被改。
// - 用 pg 直接讀寫資料庫：Playwright 載不進 Prisma 產生的 ESM client（002 T8 的做法）。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { Client } from 'pg';

const GUEST_CART_KEY = 'cafe-shop.guest-cart.v1';
const PASSWORD = 'password123';
// RUN 最長 20 字（13 位毫秒 + "-" + 最多 6 位亂數）。用它組出來的貨號、規格名稱要在 30 字以內、商品名稱 50 字以內（006 T1 的 VARCHAR 上限）
const RUN = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const STOCK4_VARIANT = `E2E 合併 4 ${RUN}`;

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

async function withDb<T>(fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

type SeedVariant = { productId: number; variantId: number };

async function seedVariant(sku: string): Promise<SeedVariant> {
  return withDb(async (db) => {
    const { rows } = await db.query<{ id: number; product_id: number }>(
      'SELECT id, product_id FROM product_variants WHERE sku = $1 AND deleted_at IS NULL',
      [sku],
    );
    expect(rows, `找不到 seed 的 ${sku}，先跑 npx prisma db seed`).toHaveLength(1);
    return { productId: rows[0].product_id, variantId: rows[0].id };
  });
}

let stock4: SeedVariant | undefined;
const createdUsers: number[] = [];

test.beforeAll(async () => {
  stock4 = await withDb(async (db) => {
    const house = await db.query<{ id: number }>(`SELECT id FROM products WHERE name = '招牌綜合 濾掛' AND status = 'ON_SALE'`);
    expect(house.rows, '找不到 seed 的招牌綜合 濾掛，先跑 npx prisma db seed').toHaveLength(1);
    const v = await db.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, name, sku, price, stock, sort_order, updated_at)
       VALUES ($1, $2, $3, 300, 4, 99, now()) RETURNING id`,
      [house.rows[0].id, STOCK4_VARIANT, `E2E-MG4-${RUN}`],
    );
    return { productId: house.rows[0].id, variantId: v.rows[0].id };
  });
});

test.afterAll(async () => {
  await withDb(async (db) => {
    if (createdUsers.length > 0) await db.query('DELETE FROM users WHERE id = ANY($1)', [createdUsers]); // cart_items 跟著刪
    if (stock4) await db.query('DELETE FROM product_variants WHERE id = $1', [stock4.variantId]);
  });
});

let seq = 0;
const newEmail = () => `e2e-merge-${RUN}-${++seq}@cafe.test`;

async function userIdOf(email: string): Promise<number> {
  return withDb(async (db) => {
    const { rows } = await db.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [email]);
    expect(rows).toHaveLength(1);
    createdUsers.push(rows[0].id);
    return rows[0].id;
  });
}

/** 用註冊 API 建會員（另一個 request context，不影響瀏覽器的 cookie），回傳 { email, userId } */
async function createMember(context: BrowserContext): Promise<{ email: string; userId: number }> {
  const email = newEmail();
  const api = await context.browser()!.newContext();
  const res = await api.request.post(new URL('/api/auth/register', 'http://localhost:3000').href, {
    data: { name: 'E2E 合併', email, password: PASSWORD },
  });
  expect(res.status(), '註冊測試會員失敗').toBe(200);
  await api.close();
  return { email, userId: await userIdOf(email) };
}

async function setDbCart(userId: number, lines: { variantId: number; quantity: number }[]) {
  await withDb(async (db) => {
    await db.query('DELETE FROM cart_items WHERE user_id = $1', [userId]);
    for (const l of lines) {
      await db.query('INSERT INTO cart_items (user_id, variant_id, quantity, updated_at) VALUES ($1, $2, $3, now())', [
        userId,
        l.variantId,
        l.quantity,
      ]);
    }
  });
}

async function dbCart(userId: number): Promise<Record<number, number>> {
  return withDb(async (db) => {
    const { rows } = await db.query<{ variant_id: number; quantity: number }>(
      'SELECT variant_id, quantity FROM cart_items WHERE user_id = $1',
      [userId],
    );
    return Object.fromEntries(rows.map((r) => [r.variant_id, r.quantity]));
  });
}

function guestLine(v: SeedVariant, quantity: number, overrides: Partial<GuestLine> = {}): GuestLine {
  return {
    variantId: v.variantId,
    productId: v.productId,
    productName: '訪客商品',
    variantName: '規格',
    imageUrl: null,
    price: 1,
    stock: 50,
    quantity,
    ...overrides,
  };
}

/** 以訪客身分把購物車寫進 localStorage（先打開同源的頁面才寫得到） */
async function putGuestCart(page: Page, items: GuestLine[]) {
  await page.goto('/cart');
  await page.evaluate(([key, value]) => window.localStorage.setItem(key, value), [GUEST_CART_KEY, JSON.stringify(items)]);
}

const storedRaw = (page: Page) => page.evaluate((key) => window.localStorage.getItem(key), GUEST_CART_KEY);

async function loginByForm(page: Page, email: string, next = '/cart') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  const form = page.getByRole('main');
  await form.getByLabel('Email').fill(email);
  await form.getByLabel('密碼').fill(PASSWORD);
  await form.getByRole('button', { name: '登入' }).click();
  await expect(page.getByRole('banner').getByRole('button', { name: '登出' })).toBeVisible();
}

const line = (page: Page, text: string) => page.getByTestId('cart-line').filter({ hasText: text });

test('AC-09 訪客 × 3、資料庫原本 × 2 → 登入後數量 5，localStorage 清掉', async ({ page, context }) => {
  const yirg = await seedVariant('BEAN-YIRG-HALF');
  const { email, userId } = await createMember(context);
  await setDbCart(userId, [{ variantId: yirg.variantId, quantity: 2 }]);

  await putGuestCart(page, [guestLine(yirg, 3, { productName: '衣索比亞 耶加雪菲', price: 450, stock: 30 })]);
  await loginByForm(page, email);

  await expect.poll(() => storedRaw(page)).toBeNull();
  await expect.poll(() => dbCart(userId)).toEqual({ [yirg.variantId]: 5 });

  // 購物車頁（登入後的第一個頁面）重新拿資料庫的購物車：5 × 450 = 2250
  await expect(page.getByTestId('cart-line')).toHaveCount(1);
  await expect(line(page, '衣索比亞 耶加雪菲').getByLabel('數量')).toHaveValue('5');
  await expect(page.getByTestId('items-amount')).toHaveText('NT$ 2,250');
});

test('AC-10 合併超過時調整（7 + 6 庫存 50 → 10；6 庫存 4 → 4），畫面沒有錯誤訊息', async ({ page, context }) => {
  const drip = await seedVariant('DRIP-YIRG-10'); // 庫存 50
  const { email, userId } = await createMember(context);
  await setDbCart(userId, [{ variantId: drip.variantId, quantity: 7 }]);

  await putGuestCart(page, [
    guestLine(drip, 6, { stock: 50 }),
    guestLine(stock4!, 6, { stock: 10 }), // 瀏覽器存的庫存是舊的，以後端為準（R9）
  ]);
  await loginByForm(page, email);

  await expect.poll(() => storedRaw(page)).toBeNull();
  await expect.poll(() => dbCart(userId)).toEqual({ [drip.variantId]: 10, [stock4!.variantId]: 4 });

  await expect(page.getByTestId('cart-line')).toHaveCount(2);
  await expect(line(page, STOCK4_VARIANT).getByLabel('數量')).toHaveValue('4');
  // 不報錯：沒有任何錯誤訊息、也沒有標成不能買
  // （限定在 main：Next 的 route announcer 也是 role="alert"，那不是錯誤訊息）
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
  await expect(page.getByTestId('line-issue')).toHaveCount(0);
});

test('smoke: 註冊後也合併', async ({ page }) => {
  const yirg = await seedVariant('BEAN-YIRG-HALF');
  const email = newEmail();

  await putGuestCart(page, [guestLine(yirg, 2, { productName: '衣索比亞 耶加雪菲', price: 450, stock: 30 })]);
  await page.goto('/register?next=/cart');
  const form = page.getByRole('main');
  await form.getByLabel('姓名').fill('E2E 註冊合併');
  await form.getByLabel('Email').fill(email);
  await form.getByLabel('密碼').fill(PASSWORD);
  await form.getByRole('button', { name: '註冊' }).click();
  await expect(page.getByRole('banner').getByRole('button', { name: '登出' })).toBeVisible();
  const userId = await userIdOf(email);

  await expect.poll(() => storedRaw(page)).toBeNull();
  await expect.poll(() => dbCart(userId)).toEqual({ [yirg.variantId]: 2 });
  await expect(line(page, '衣索比亞 耶加雪菲').getByLabel('數量')).toHaveValue('2');
});

test('smoke: 合併 API 5xx 時 localStorage 保留', async ({ page, context }) => {
  const yirg = await seedVariant('BEAN-YIRG-HALF');
  const { email, userId } = await createMember(context);

  let mergeCalls = 0;
  await page.route('**/api/cart/merge', async (route) => {
    mergeCalls += 1;
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ code: 500, message: '系統忙碌中', data: null }),
    });
  });

  const items = [guestLine(yirg, 3, { productName: '衣索比亞 耶加雪菲', price: 450, stock: 30 })];
  await putGuestCart(page, items);
  await loginByForm(page, email);

  // 有送出合併請求，失敗後 localStorage 原封不動、資料庫沒有東西
  await expect.poll(() => mergeCalls).toBeGreaterThan(0);
  expect(JSON.parse((await storedRaw(page)) ?? 'null')).toEqual(items);
  expect(await dbCart(userId)).toEqual({});
});

test('smoke: 合併 API 403 時 localStorage 保留、畫面沒有錯誤訊息、換頁不再送', async ({ page, context }) => {
  const yirg = await seedVariant('BEAN-YIRG-HALF');
  const { email, userId } = await createMember(context);

  // 403 只會是 Origin 不符（網域或 proxy 設定），換頁再送也一樣會失敗（T15）
  let mergeCalls = 0;
  await page.route('**/api/cart/merge', async (route) => {
    mergeCalls += 1;
    await route.fulfill({
      status: 403,
      contentType: 'application/json',
      body: JSON.stringify({ code: 403, message: '沒有權限', data: null }),
    });
  });
  const mergerErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && msg.text().includes('GuestCartMerger')) mergerErrors.push(msg.text());
  });

  const items = [guestLine(yirg, 3, { productName: '衣索比亞 耶加雪菲', price: 450, stock: 30 })];
  await putGuestCart(page, items);
  await loginByForm(page, email);

  await expect.poll(() => mergeCalls).toBe(1);
  await expect.poll(() => mergerErrors.length).toBeGreaterThan(0); // 用 console.error 留紀錄
  expect(JSON.parse((await storedRaw(page)) ?? 'null')).toEqual(items);
  expect(await dbCart(userId)).toEqual({});
  // 畫面不顯示訊息（限定在 main：Next 的 route announcer 也是 role="alert"）
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('main')).not.toContainText('沒有權限');

  // 換頁（整頁重新載入，模組裡的狀態會重來，只剩 sessionStorage）：同一個分頁不再送
  for (const path of ['/', '/products', '/cart']) {
    await page.goto(path);
    await expect(page.getByRole('banner').getByRole('button', { name: '登出' })).toBeVisible();
    await page.waitForLoadState('networkidle');
  }
  expect(mergeCalls).toBe(1);
  expect(JSON.parse((await storedRaw(page)) ?? 'null')).toEqual(items);
});

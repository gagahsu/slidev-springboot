// 每個後台頁面的權限（006 AC-07：照 001 AC-06、AC-11；plan §3.5、§3.8.1）。
// 每一頁都自己第一行 requireAdminPage()，不靠 layout，所以每一頁都要測。
// - 先跑 npx prisma db seed：用 seed 的帳號（.env 的 SEED_ADMIN_*、SEED_USER_*）經 POST /api/auth/login 取得 cookie。
// - /admin/products/{id}、/admin/orders/{orderNo} 要有真的資料（ADMIN 才會是 200 不是 404）：
//   商品用 seed 的「招牌綜合 濾掛」；訂單是這個檔案用 pg 直接建在 seed 的 USER 名下，跑完刪掉。
//   用 pg 不用 Prisma 的原因同 orders.spec.ts。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { test, expect, type BrowserContext } from '@playwright/test';
import { Client } from 'pg';

const RUN6 = String(Math.floor(Math.random() * 1e6)).padStart(6, '0');
const ORDER_NO = `CS999999${RUN6}`; // CS + 12 碼數字（004 R10 的格式）；日期部分用 999999，不會跟真的訂單撞號

let productId: number;
let orderId: number | undefined;

async function withDb<T>(fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

function seedAccount(prefix: 'SEED_ADMIN' | 'SEED_USER') {
  const email = process.env[`${prefix}_EMAIL`]?.trim();
  const password = process.env[`${prefix}_PASSWORD`]?.trim();
  if (!email || !password) throw new Error(`請在 .env 設定 ${prefix}_EMAIL / ${prefix}_PASSWORD，並跑 npx prisma db seed`);
  return { email, password };
}

async function loginAs(context: BrowserContext, prefix: 'SEED_ADMIN' | 'SEED_USER') {
  const res = await context.request.post('/api/auth/login', { data: seedAccount(prefix) });
  expect(res.status(), `${prefix} 登入失敗（有沒有先跑 npx prisma db seed？）`).toBe(200);
}

test.beforeAll(async () => {
  await withDb(async (db) => {
    const user = await db.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [seedAccount('SEED_USER').email.toLowerCase()]);
    expect(user.rows, '找不到 seed 的 USER，先跑 npx prisma db seed').toHaveLength(1);
    const v = await db.query<{ product_id: number; variant_id: number; product_name: string; variant_name: string; price: number }>(
      `SELECT p.id AS product_id, v.id AS variant_id, p.name AS product_name, v.name AS variant_name, v.price
         FROM products p JOIN product_variants v ON v.product_id = p.id AND v.deleted_at IS NULL
        WHERE p.name = $1 ORDER BY v.id LIMIT 1`,
      ['招牌綜合 濾掛'],
    );
    expect(v.rows, '找不到 seed 的「招牌綜合 濾掛」，先跑 npx prisma db seed').toHaveLength(1);
    const item = v.rows[0];
    productId = item.product_id;

    const o = await db.query<{ id: number }>(
      `INSERT INTO orders (order_no, user_id, status, items_amount, shipping_fee, total_amount,
                           receiver_name, receiver_phone, receiver_address, updated_at)
       VALUES ($1, $2, 'PENDING_PAYMENT', $3, 80, $3 + 80, '王小明', '0912345678', '台北市大安區復興南路一段 1 號', now())
       RETURNING id`,
      [ORDER_NO, user.rows[0].id, item.price],
    );
    orderId = o.rows[0].id;
    await db.query(
      `INSERT INTO order_items (order_id, product_id, variant_id, product_name, variant_name, unit_price, quantity, subtotal)
       VALUES ($1, $2, $3, $4, $5, $6, 1, $6)`,
      [orderId, item.product_id, item.variant_id, item.product_name, item.variant_name, item.price],
    );
  });
});

test.afterAll(async () => {
  if (orderId === undefined) return;
  await withDb((db) => db.query('DELETE FROM orders WHERE id = $1', [orderId])); // order_items 跟著刪（Cascade）
});

const pages = () => [
  '/admin',
  '/admin/products',
  '/admin/products/new',
  `/admin/products/${productId}`,
  '/admin/categories',
  '/admin/orders',
  `/admin/orders/${ORDER_NO}`,
  '/admin/users',
  '/admin/reports',
];

// 頁面清單裡有 beforeAll 才知道的 id，所以每個測試跑過全部頁面，失敗時訊息寫出是哪一頁
test('AC-07 沒登入打開每一個後台頁面 → 轉到 /login?next=/admin', async ({ page }) => {
  for (const path of pages()) {
    await page.goto(path);
    const url = new URL(page.url());
    expect(url.pathname, `${path}：應該轉到 /login`).toBe('/login');
    expect(url.searchParams.get('next'), `${path}：next 應該是 /admin`).toBe('/admin');
  }
});

test('AC-07 USER 打開每一個後台頁面 → HTTP 403、顯示 沒有權限', async ({ page, context }) => {
  await loginAs(context, 'SEED_USER');
  for (const path of pages()) {
    const res = await page.goto(path);
    expect(res?.status(), `${path}：HTTP 狀態`).toBe(403);
    expect(new URL(page.url()).pathname, `${path}：不應該轉址`).toBe(path);
    await expect(page.getByText('沒有權限'), `${path}：要顯示 沒有權限`).toBeVisible();
  }
});

test('AC-07 ADMIN 打開每一個後台頁面 → HTTP 200、不是 403', async ({ page, context }) => {
  await loginAs(context, 'SEED_ADMIN');
  for (const path of pages()) {
    const res = await page.goto(path);
    expect(res?.status(), `${path}：HTTP 狀態`).toBe(200);
    expect(new URL(page.url()).pathname, `${path}：不應該轉址`).toBe(path);
    await expect(page.getByText('沒有權限'), `${path}：不應該顯示 沒有權限`).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 }), `${path}：要有頁面標題`).toBeVisible();
  }
});

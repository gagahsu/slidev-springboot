// 006 T7：後台上傳商品圖片前，瀏覽器先縮小（規格 R3、AC-14；plan §3.5.4）。
// - 測試圖片由 globalSetup（scripts/make-test-images.ts）產生在 tests/fixtures/images/。
// - 圖片存在本機（IMAGE_STORE=local，playwright.config.ts 的 webServer.env）：網址是 /uploads/...。
// - 先跑 npx prisma db seed：用 seed 的 ADMIN 登入；商品是這個檔案自己用 pg 建的（放在 seed 的「咖啡豆」分類），
//   跑完刪掉商品、規格和上傳的圖檔。用 pg 不用 Prisma 的原因同 orders.spec.ts。
// - 送出的請求：page.waitForRequest 確認有送出（帶 next-action 標頭的 POST）；檔案內容在頁面的 fetch 那一層攔下來
//   （Chromium 不把含檔案的請求內容交給 Playwright，見 captureActionFiles）。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { test, expect, type Page, type Request } from '@playwright/test';
import { Client } from 'pg';

const RUN = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const PRODUCT = `E2E 圖片 ${RUN}`;
const IMAGES = path.join(process.cwd(), 'tests', 'fixtures', 'images');
const MAX_BYTES = 2_097_152;
const TYPE_INVALID = '圖片只能是 jpg、png 或 webp';

let productId: number;

async function withDb<T>(fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

const imageUrlInDb = () =>
  withDb(async (db) => (await db.query<{ image_url: string | null }>('SELECT image_url FROM products WHERE id = $1', [productId])).rows[0].image_url);

function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim();
  const password = process.env.SEED_ADMIN_PASSWORD?.trim();
  if (!email || !password) throw new Error('請在 .env 設定 SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD，並跑 npx prisma db seed');
  return { email, password };
}

test.beforeAll(async () => {
  await withDb(async (db) => {
    const cat = await db.query<{ id: number }>('SELECT id FROM categories WHERE name = $1', ['咖啡豆']);
    expect(cat.rows, '找不到 seed 的「咖啡豆」分類，先跑 npx prisma db seed').toHaveLength(1);
    const p = await db.query<{ id: number }>(
      `INSERT INTO products (category_id, name, description, status, sort_order, min_price, updated_at)
       VALUES ($1, $2, 'e2e 上傳圖片用', 'ON_SALE', 999, 300, now()) RETURNING id`,
      [cat.rows[0].id, PRODUCT],
    );
    productId = p.rows[0].id;
    await db.query(
      `INSERT INTO product_variants (product_id, name, sku, price, stock, sort_order, updated_at)
       VALUES ($1, '半磅', $2, 300, 10, 0, now())`,
      [productId, `E2E-IMG-${RUN}`],
    );
  });
});

test.afterAll(async () => {
  if (!productId) return;
  await withDb(async (db) => {
    await db.query('DELETE FROM product_variants WHERE product_id = $1', [productId]);
    await db.query('DELETE FROM products WHERE id = $1', [productId]);
  });
  await rm(path.join(process.cwd(), 'public', 'uploads', 'products', String(productId)), { recursive: true, force: true });
});

test.beforeEach(async ({ context }) => {
  const login = await context.request.post('/api/auth/login', { data: seedAdmin() });
  expect(login.status(), 'ADMIN 登入失敗（有沒有先跑 npx prisma db seed？）').toBe(200);
});

const isActionPost = (req: Request) => req.method() === 'POST' && req.headers()['next-action'] !== undefined;

/**
 * 記下 Server Action 請求送出去的檔案。Chromium 不把含檔案的請求內容交給 Playwright（request.postDataBuffer() 是 null），
 * 所以在頁面上包一層 fetch：帶 next-action 標頭、body 是 FormData 的，把裡面的檔案存到 window.__sentFiles。
 */
async function captureActionFiles(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __sentFiles: Blob[] };
    w.__sentFiles = [];
    const original = window.fetch;
    window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
      if (init && new Headers(init.headers).has('next-action') && init.body instanceof FormData) {
        for (const v of init.body.values()) if (v instanceof Blob) w.__sentFiles.push(v);
      }
      return original.call(this, input, init);
    };
  });
}

/** 送出去的檔案：應該剛好一個 */
async function sentFile(page: Page): Promise<Uint8Array> {
  const files = await page.evaluate(async () => {
    const w = window as unknown as { __sentFiles: Blob[] };
    return Promise.all(
      w.__sentFiles.map(async (b) => {
        const bytes = new Uint8Array(await b.arrayBuffer());
        let s = '';
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(s);
      }),
    );
  });
  expect(files, '送出的請求裡應該剛好有一個檔案').toHaveLength(1);
  return new Uint8Array(Buffer.from(files[0], 'base64'));
}

/** 用瀏覽器解碼，回傳寬高 */
async function decodeSize(page: Page, bytes: Uint8Array): Promise<{ width: number; height: number }> {
  return page.evaluate(async (b64) => {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const bmp = await createImageBitmap(new Blob([arr]));
    return { width: bmp.width, height: bmp.height };
  }, Buffer.from(bytes).toString('base64'));
}

/** 選檔、按「上傳圖片」，回傳送出去的檔案內容 */
async function pickAndUpload(page: Page, file: string): Promise<Uint8Array> {
  await captureActionFiles(page);
  await page.goto(`/admin/products/${productId}`);
  await page.getByLabel('商品圖片').setInputFiles(path.join(IMAGES, file));
  await expect(page.getByAltText('上傳前預覽')).toBeVisible();
  const upload = page.getByRole('button', { name: '上傳圖片' });
  await expect(upload).toBeEnabled();
  await Promise.all([page.waitForRequest(isActionPost), upload.click()]);
  await expect(page.getByRole('status').filter({ hasText: '圖片已更新' })).toBeVisible();
  return sentFile(page);
}

test('AC-14 選 4000 × 3000、約 3.5 MB 的 jpg → 送出前縮到長邊 1600、2 MB 以內，上傳成功，商品頁看得到圖', async ({ page }) => {
  const original = await readFile(path.join(IMAGES, 'big.jpg'));
  expect(original.length).toBeGreaterThan(3_000_000);

  const sent = await pickAndUpload(page, 'big.jpg');
  expect(sent.length).toBeLessThanOrEqual(MAX_BYTES);
  expect(await decodeSize(page, sent)).toEqual({ width: 1600, height: 1200 });

  // 存下來的圖片：長邊 1600、2 MB 以內
  const url = await imageUrlInDb();
  expect(url).toMatch(new RegExp(`^/uploads/products/${productId}/[0-9a-f-]{36}\\.jpg$`));
  const stored = await page.request.get(url!);
  expect(stored.status()).toBe(200);
  const storedBytes = new Uint8Array(await stored.body());
  expect(storedBytes.length).toBeLessThanOrEqual(MAX_BYTES);
  expect(await decodeSize(page, storedBytes)).toEqual({ width: 1600, height: 1200 });

  // 前台商品頁看得到圖（真的載入成功）
  await page.goto(`/products/${productId}`);
  const img = page.getByRole('img', { name: PRODUCT });
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
});

for (const file of ['tiny.gif', 'fake.jpg']) {
  test(`AC-14 選 ${file === 'tiny.gif' ? '1 KB 的 gif' : '副檔名是 .jpg、內容是 gif 的檔案'} → 顯示「${TYPE_INVALID}」，沒有送出請求`, async ({ page }) => {
    const before = await imageUrlInDb();
    const posts: Request[] = [];
    page.on('request', (r) => {
      if (isActionPost(r)) posts.push(r);
    });
    await page.goto(`/admin/products/${productId}`);
    await page.getByLabel('商品圖片').setInputFiles(path.join(IMAGES, file));
    await expect(page.getByRole('alert').filter({ hasText: TYPE_INVALID })).toBeVisible();
    await expect(page.getByRole('button', { name: '上傳圖片' })).toBeDisabled();
    await expect(page.getByAltText('上傳前預覽')).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(posts).toHaveLength(0);
    expect(await imageUrlInDb()).toBe(before);
  });
}

test('smoke: 選 1200 × 800、約 200 KB 的 jpg → 不縮小，原檔送出（位元組數相同）', async ({ page }) => {
  const original = new Uint8Array(await readFile(path.join(IMAGES, 'small.jpg')));
  const before = await imageUrlInDb();
  const sent = await pickAndUpload(page, 'small.jpg');
  expect(sent.length).toBe(original.length);
  expect(Buffer.from(sent).equals(Buffer.from(original))).toBe(true);
  const after = await imageUrlInDb();
  expect(after).not.toBe(before);
  expect(after).toMatch(/^\/uploads\/products\/\d+\/[0-9a-f-]{36}\.jpg$/);
});

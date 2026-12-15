// 登入、註冊頁與登出（001 AC-22、AC-26～AC-28；R4、R9、R11；plan §3.6）。
// 先跑 npx prisma db seed：用 seed 的帳號（.env 的 SEED_ADMIN_*、SEED_USER_*）。
// 畫面沒有 AC 的部分用 smoke: 開頭。預期文字直接寫規格的字串，不引用常數。
// 註冊測試建立的帳號用獨一無二的 Email，跑完從資料庫刪掉。
import 'dotenv/config';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { Client } from 'pg';

type SeedPrefix = 'SEED_ADMIN' | 'SEED_USER';

function seedAccount(prefix: SeedPrefix) {
  const email = process.env[`${prefix}_EMAIL`]?.trim();
  const password = process.env[`${prefix}_PASSWORD`]?.trim();
  if (!email || !password) throw new Error(`請在 .env 設定 ${prefix}_EMAIL / ${prefix}_PASSWORD，並跑 npx prisma db seed`);
  return { email, password };
}

/** 經 POST /api/auth/login 取得 cookie（context.request 跟瀏覽器共用 cookie） */
async function loginByApi(context: BrowserContext, prefix: SeedPrefix) {
  const res = await context.request.post('/api/auth/login', { data: seedAccount(prefix) });
  expect(res.status(), `${prefix} 登入失敗（有沒有先跑 npx prisma db seed？）`).toBe(200);
}

/** 在登入頁的表單上登入 */
async function loginByForm(page: Page, prefix: SeedPrefix) {
  const { email, password } = seedAccount(prefix);
  const form = page.getByRole('main');
  await form.getByLabel('Email').fill(email);
  await form.getByLabel('密碼').fill(password);
  await form.getByRole('button', { name: '登入' }).click();
}

const header = (page: Page) => page.getByRole('banner');

const createdEmails: string[] = [];

test.afterAll(async () => {
  if (createdEmails.length === 0) return;
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    await db.query('DELETE FROM users WHERE email = ANY($1)', [createdEmails]);
  } finally {
    await db.end();
  }
});

test('smoke: 註冊後頁首顯示姓名', async ({ page }) => {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@cafe.test`;
  createdEmails.push(email);
  const name = 'E2E 測試員';

  await page.goto('/register');
  const form = page.getByRole('main');
  await form.getByLabel('姓名').fill(name);
  await form.getByLabel('Email').fill(email);
  await form.getByLabel('密碼').fill('password123');
  await form.getByRole('button', { name: '註冊' }).click();

  // 註冊成功等於登入（R4）；沒有 next 回首頁（R11）
  await expect(page).toHaveURL((url) => url.pathname === '/');
  await expect(header(page).getByText(name)).toBeVisible();
  await expect(header(page).getByRole('button', { name: '登出' })).toBeVisible();
  await expect(header(page).getByRole('link', { name: '登入' })).toHaveCount(0);
});

test('smoke: 登入失敗在表單上顯示 帳號或密碼錯誤', async ({ page }) => {
  await page.goto('/login');
  const form = page.getByRole('main');
  await form.getByLabel('Email').fill(seedAccount('SEED_USER').email);
  await form.getByLabel('密碼').fill('wrong-password-123');
  await form.getByRole('button', { name: '登入' }).click();

  await expect(form.getByRole('alert')).toHaveText('帳號或密碼錯誤');
  expect(new URL(page.url()).pathname).toBe('/login');
  await expect(header(page).getByRole('link', { name: '登入' })).toBeVisible();
});

test('smoke: 註冊格式錯誤在表單上顯示 請填寫姓名', async ({ page }) => {
  await page.goto('/register');
  const form = page.getByRole('main');
  await form.getByLabel('姓名').fill('   ');
  await form.getByLabel('Email').fill('abc');
  await form.getByLabel('密碼').fill('123');
  await form.getByRole('button', { name: '註冊' }).click();

  await expect(form.getByRole('alert')).toHaveText('請填寫姓名');
  expect(new URL(page.url()).pathname).toBe('/register');
});

test('AC-22 登出回到首頁、顯示登入連結、再開 /admin 轉到 /login?next=/admin', async ({ page, context }) => {
  await loginByApi(context, 'SEED_USER');
  await page.goto('/products');
  await expect(header(page).getByText('示範會員')).toBeVisible();

  await header(page).getByRole('button', { name: '登出' }).click();

  await expect(page).toHaveURL((url) => url.pathname === '/');
  await expect(header(page).getByRole('link', { name: '登入' })).toBeVisible();
  await expect(header(page).getByText('示範會員')).toHaveCount(0);
  expect((await context.cookies()).some((c) => c.name === 'session' && c.value !== '')).toBe(false);

  await page.goto('/admin');
  await expect(page).toHaveURL((url) => url.pathname === '/login' && url.searchParams.get('next') === '/admin');
});

test('AC-26 從 /admin 被轉去登入，登入後回到 /admin', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL((url) => url.pathname === '/login' && url.searchParams.get('next') === '/admin');

  await loginByForm(page, 'SEED_ADMIN');

  await expect(page).toHaveURL((url) => url.pathname === '/admin');
  await expect(page.getByRole('heading', { name: '後台' })).toBeVisible();
});

// '/\t/evil.example' 經 encodeURIComponent 後是 next=/%09/evil.example（T10，安全審查 F1）
for (const next of ['//evil.example', 'https://evil.example', '/\t/evil.example']) {
  test(`AC-27 next=${next} 登入後回首頁`, async ({ page, baseURL }) => {
    await page.goto(`/login?next=${encodeURIComponent(next)}`);

    await loginByForm(page, 'SEED_USER');

    await expect(page).toHaveURL((url) => url.origin === new URL(baseURL!).origin && url.pathname === '/');
    await expect(header(page).getByText('示範會員')).toBeVisible();
  });
}

test('AC-28 已登入開 /login、/register 轉到首頁', async ({ page, context }) => {
  await loginByApi(context, 'SEED_USER');

  await page.goto('/login');
  await expect(page).toHaveURL((url) => url.pathname === '/');

  await page.goto('/register');
  await expect(page).toHaveURL((url) => url.pathname === '/');
});

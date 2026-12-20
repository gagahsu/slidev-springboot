// 後台頁面的權限（001 AC-06、AC-07、AC-11；R6、R8；plan §3.5）。
// 先跑 npx prisma db seed：用 seed 的帳號（.env 的 SEED_ADMIN_*、SEED_USER_*）經 POST /api/auth/login 取得 cookie。
// context.request 跟瀏覽器共用 cookie，登入 API 設的 session cookie 之後開頁面會自動帶上。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { test, expect, type BrowserContext } from '@playwright/test';

function seedAccount(prefix: 'SEED_ADMIN' | 'SEED_USER') {
  const email = process.env[`${prefix}_EMAIL`]?.trim();
  const password = process.env[`${prefix}_PASSWORD`]?.trim();
  if (!email || !password) throw new Error(`請在 .env 設定 ${prefix}_EMAIL / ${prefix}_PASSWORD，並跑 npx prisma db seed`);
  return { email, password };
}

async function loginAs(context: BrowserContext, prefix: 'SEED_ADMIN' | 'SEED_USER') {
  const res = await context.request.post('/api/auth/login', { data: seedAccount(prefix) });
  expect(res.status(), `${prefix} 登入失敗（有沒有先跑 npx prisma db seed？）`).toBe(200);
  const cookies = await context.cookies();
  expect(cookies.some((c) => c.name === 'session')).toBe(true);
}

test('AC-11 沒登入打開 /admin → 轉到 /login?next=/admin', async ({ page }) => {
  await page.goto('/admin');
  // /login 頁面是 T8 才做；這裡只看轉址的網址
  await expect(page).toHaveURL(/\/login\?/);
  const url = new URL(page.url());
  expect(url.pathname).toBe('/login');
  expect(url.searchParams.get('next')).toBe('/admin');
});

test('AC-06 USER 打開 /admin → 403 頁面，顯示 沒有權限', async ({ page, context }) => {
  await loginAs(context, 'SEED_USER');

  const res = await page.goto('/admin');

  expect(res?.status()).toBe(403);
  expect(new URL(page.url()).pathname).toBe('/admin');
  await expect(page.getByText('沒有權限')).toBeVisible();
  await expect(page.getByRole('heading', { name: '後台' })).toHaveCount(0);
});

test('AC-07 ADMIN 打開 /admin → 正常顯示後台', async ({ page, context }) => {
  await loginAs(context, 'SEED_ADMIN');

  const res = await page.goto('/admin');

  expect(res?.status()).toBe(200);
  expect(new URL(page.url()).pathname).toBe('/admin');
  await expect(page.getByRole('heading', { name: '後台' })).toBeVisible();
  await expect(page.getByText('沒有權限')).toHaveCount(0);
});

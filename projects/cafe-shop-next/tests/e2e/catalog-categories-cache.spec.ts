// 002 AC-08（002 tasks T9，在 006 T3 完成）：後台改分類名稱 → 前台的分類快取被清掉，馬上看到新名稱。
// 'use cache' 只在 Next 的執行環境有作用，所以用 Playwright 對真的伺服器測（002 plan §3.5）。
// 先跑 npx prisma db seed：用 seed 的 ADMIN 帳號登入，改 seed 的「器材」分類；測完（不管成功失敗）改回「器材」。
// 預期文字直接寫規格的字串，不引用常數。
import 'dotenv/config';
import { test, expect, type Page } from '@playwright/test';

const ORIGINAL = '器材';

function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim();
  const password = process.env.SEED_ADMIN_PASSWORD?.trim();
  if (!email || !password) throw new Error('請在 .env 設定 SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD，並跑 npx prisma db seed');
  return { email, password };
}

async function categoryNames(page: Page): Promise<string[]> {
  const res = await page.request.get('/api/categories');
  expect(res.status()).toBe(200);
  const body = (await res.json()) as { data: { name: string }[] };
  return body.data.map((c) => c.name);
}

/** 在 /admin/categories 把名稱是 from 的分類改成 to，等到畫面顯示新名稱 */
async function renameInAdmin(page: Page, from: string, to: string) {
  await page.goto('/admin/categories');
  const row = page.getByTestId('category-row').filter({ has: page.locator(`input[name="name"][value="${from}"]`) });
  await expect(row, `後台找不到分類「${from}」（有沒有先跑 npx prisma db seed？）`).toHaveCount(1);
  await row.getByLabel('分類名稱').fill(to);
  await row.getByRole('button', { name: '改名' }).click();
  await expect(page.locator(`input[name="name"][value="${to}"]`)).toHaveCount(1);
  // Next.js 換頁時會放一個空的 role="alert"（next-route-announcer），只看有文字的錯誤訊息
  await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toHaveCount(0);
}

test('002 AC-08 後台改分類名稱 → 前台 /api/categories 和 /products 看到新名稱', async ({ page, context }) => {
  const login = await context.request.post('/api/auth/login', { data: seedAdmin() });
  expect(login.status(), 'ADMIN 登入失敗（有沒有先跑 npx prisma db seed？）').toBe(200);

  // 先讀一次，讓前台的分類進快取
  expect(await categoryNames(page)).toContain(ORIGINAL);
  await page.goto('/products');
  await expect(page.getByRole('link', { name: ORIGINAL, exact: true })).toBeVisible();

  const renamed = `器材E2E${Date.now() % 100000}`;
  try {
    await renameInAdmin(page, ORIGINAL, renamed);

    const names = await categoryNames(page);
    expect(names).toContain(renamed);
    expect(names).not.toContain(ORIGINAL);

    await page.goto('/products');
    await expect(page.getByRole('link', { name: renamed, exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: ORIGINAL, exact: true })).toHaveCount(0);
  } finally {
    // 還原 seed 的名稱，免得影響其他測試
    if (!(await categoryNames(page)).includes(ORIGINAL)) await renameInAdmin(page, renamed, ORIGINAL);
  }
  expect(await categoryNames(page)).toContain(ORIGINAL);
});

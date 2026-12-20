import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  // 產生 tests/fixtures/images/ 的測試圖片（006 T7，scripts/make-test-images.ts）
  globalSetup: './tests/e2e/global-setup.ts',
  use: { baseURL: 'http://localhost:3000', trace: 'off' },
  // IMAGE_STORE=local：e2e 上傳的商品圖片寫進 public/uploads/，不連 Vercel Blob（006 T7）
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120_000,
    env: { IMAGE_STORE: 'local' },
  },
});

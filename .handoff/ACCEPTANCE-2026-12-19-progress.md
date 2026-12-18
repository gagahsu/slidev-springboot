# 驗收進度（2026-12-19，接手 ACCEPTANCE-2026-12-18.md）

先讀這份，再讀 ACCEPTANCE-2026-12-18.md。

## 已完成
- 還原工作區（bundle → scratchpad、Postgres 18 docker、`.env`）。注意：專案的 Playwright 1.66 要 chromium_headless_shell-1259，
  容器預裝的是 1243 → `PLAYWRIGHT_BROWSERS_PATH=$W/pw npx playwright install chromium-headless-shell`，跑 e2e 時也帶同一個變數。
- 全部跑一次（cafe-shop `d7183e4`）：`npm test` 486、`npm run test:db` 500、seed、**完整 `npm run e2e` 54 全過**、`tsc`、`npm run build`。
- e2e 第一次 53/54：`catalog-categories-cache.spec.ts` 的 `getByRole('alert')` 抓到 Next.js 的空 `next-route-announcer`。
  只改定位器（`.filter({ hasText: /\S/ })`），預期不變；突變（拿掉 `updateTag`）確認仍會紅。沒有因欄位長度失敗的測試。
- 006 tasks.md 九處「完整 e2e 未跑…待補」改成實際結果，驗收紀錄加「2026-12-19 驗收」一條。
- 002 T9 打勾，驗收紀錄寫了突變結果。
- `claude -p` 在這個環境**可以用**（有登入）。

## 還沒做（照 ACCEPTANCE-2026-12-18.md 第 3、4、6、7 點與「之後」）

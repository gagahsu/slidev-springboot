<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# 轉角咖啡　專案守則

AI 每次開工前都會讀這份檔案。內容短、具體、可以檢查。
（上面那段 `nextjs-agent-rules` 是 create-next-app 產生的，`next dev` 會自動補回去，保留不要刪。）

## 專案是什麼

轉角咖啡的一頁式網站：菜單 + 線上訂位。Next.js（App Router）+ TypeScript + SQLite（better-sqlite3）+ Vitest。

## 規格在哪裡

- `specs/001-reservation/spec.md`：要做什麼、怎樣算做對（驗收條件 AC-01～AC-14）
- `specs/001-reservation/plan.md`：技術選擇、檔案結構
- `specs/001-reservation/tasks.md`：任務清單

## 做事的規矩

1. **規格優先**：規格沒寫的功能不要做；規格不清楚就停下來問，不要自己猜。
2. **一次只做一個任務**：做完跑該任務的「完成」檢查，回報結果，等我確認再做下一個。
3. **規則只寫一次**：訂位規則只能寫在 `lib/reservation-rules.ts`，前端和 API 都呼叫它。
4. **先測試再改**：改訂位規則前，先在 `tests/` 加一個會失敗的測試。
5. **不准為了讓測試通過而改測試的預期值**；測試和規格不一致時，回報給我。
6. 不加新套件；真的需要，先說明理由。
7. 錯誤訊息、畫面文字用繁體中文，跟 spec §7 一字不差。

## 指令

- `npm run dev`：開發伺服器 http://localhost:3000
- `npm test`：跑測試
- `npm run build`：檢查型別與建置

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

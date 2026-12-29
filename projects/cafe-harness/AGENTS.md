<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# 轉角咖啡　專案地圖

一頁式菜單 + 線上訂位。Next.js（App Router）+ TypeScript + SQLite（better-sqlite3）+ Vitest。

## 去哪裡找

| 想知道 | 看哪裡 |
| ---- | ---- |
| 要做什麼、怎樣算做對 | `specs/<編號>/spec.md` |
| 用什麼技術、檔案放哪 | `specs/<編號>/plan.md` |
| 現在做到哪 | `specs/<編號>/tasks.md`、`git log --oneline` |

## 指令

- `npm run check`：型別 + 結構檢查 + 測試，**說「做完了」之前一定要過**
- `npm test`：只跑測試

## 規矩（程式會檢查）

1. SQL 和資料庫連線只寫在 `lib/`；`app/` 不能 import `@/lib/db`。
2. 規則和錯誤訊息只寫一次，放在 `lib/*-rules.ts`，其他地方 import。
3. 既有的測試只能新增，不能改、不能刪。
4. `specs/`、`scripts/`、`loop/`、`.claude/`、設定檔只有人能改。

## 規矩（靠你自己遵守）

- 一次只做一個任務，規格沒寫的不要多做。
- 規格互相矛盾、或照規格做不到：不要猜，停下來，說明卡在哪裡。
- 不加新套件。畫面文字用繁體中文，跟規格一字不差。

# （專案名稱）　專案守則

AI 每次開工前都會讀這份檔案（opencode 讀 AGENTS.md；Claude Code 讀 CLAUDE.md，內容可以一樣）。
寫短、寫具體、寫得出來能不能檢查。
用 create-next-app 建的專案，AGENTS.md 最上面已經有一段 `nextjs-agent-rules`：保留它，把下面這些接在它後面。

## 專案是什麼
（一句話 + 技術：例如 Next.js + TypeScript + SQLite + Vitest）

## 規格在哪裡
- `specs/001-xxx/spec.md`：要做什麼、怎樣算做對
- `specs/001-xxx/plan.md`：技術與檔案結構
- `specs/001-xxx/tasks.md`：任務清單

## 做事的規矩
1. 規格優先：規格沒寫的功能不要做；不清楚就停下來問，不要猜。
2. 一次只做一個任務，做完回報檢查結果，等我確認再做下一個。
3. 同一條規則只寫在一個地方。
4. 改規則前，先加一個會失敗的測試。
5. 不准為了讓測試通過而改測試的預期值。
6. 不加新套件；真的需要，先說明理由。

## 指令
- 啟動：
- 測試：
- 建置：

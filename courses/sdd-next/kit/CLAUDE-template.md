# <專案名稱>（Next.js 版）

<一兩句話：做什麼、給誰用。> 一個人接的案子，客戶是 <客戶>。這是一個**規格驅動**的專案：先有規格，才有程式。

@AGENTS.md

## 先讀這些

- 專案原則（不能違反）：@specs/constitution.md
- 規格怎麼編號、怎麼改：`specs/README.md`
- 要做的功能：`specs/NNN-名稱/spec.md`；技術做法：同一個資料夾的 `plan.md`；工作清單：`tasks.md`
- API 契約：`specs/contracts/openapi.yaml`

## 技術

- Next.js 16（App Router）+ TypeScript
- PostgreSQL + Prisma 7（設定在 `prisma.config.ts`，連線用 `@prisma/adapter-pg`）
- Vitest（`npm test`）、Playwright（`npm run e2e`）
- 用到 Next.js 或 Prisma 的 API 前，先查 `node_modules/` 裡附的文件，不要憑記憶寫舊版的寫法

## 工作方式

1. 動手前先找到對應的規格與驗收條件（AC 編號）。找不到就**停下來問**，不要自己發明需求。
2. 規格寫得不清楚、互相矛盾，或跟現有程式不一致：先回報，**不要自己挑一個解釋**。
3. 一次只做 `tasks.md` 的一個任務；做完跑測試，在任務前面打勾，再停下來讓我檢查。
4. 新的行為一定要有測試；測試名稱以 AC 編號開頭，例如 `it('AC-03 …', …)`。
5. 不要為了讓測試通過而改測試的預期值；預期值來自規格。
6. commit 訊息格式：`feat(NNN-名稱): T3 … [AC-01..AC-05]`。

## 不可以做的事

- 改已經 commit 過的 migration（`prisma/migrations/`）：改 `schema.prisma` 再產生新的
- 把密碼、密鑰寫進程式或 commit 進 Git；伺服器的密鑰不能用 `NEXT_PUBLIC_` 開頭
- 為了讓程式或測試通過，去改規格或 `openapi.yaml`：先問我
- 被 hook 或權限擋下之後，換別的方法繞過去：**停下來**，回報被擋的原因和可以怎麼做

## 常用指令

- 開發：`npm run dev`
- 測試：`npm test`（不用資料庫）、`npm run test:db`（要資料庫）、`npm run e2e`
- 資料庫：`npx prisma migrate dev --name 說明`、`npx prisma db seed`
- 打包：`npm run build`

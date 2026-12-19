# 轉角咖啡線上商店（Next.js 版）

賣咖啡豆、濾掛包和器材的電商網站：前台 + 會員 + 管理後台 + 綠界金流（測試環境）。
一個人接的案子，客戶是轉角咖啡的林店長。這是一個**規格驅動**的專案：先有規格，才有程式。

@AGENTS.md

## 先讀這些

- 專案原則（不能違反）：@specs/constitution.md
- 規格怎麼編號、怎麼改：`specs/README.md`
- 要做的功能：`specs/NNN-名稱/spec.md`；技術做法：同一個資料夾的 `plan.md`；工作清單：`tasks.md`
- API 契約：`specs/contracts/openapi.yaml`

## 技術

- Next.js 16（App Router）+ TypeScript + Tailwind CSS 4
- PostgreSQL 18 + Prisma 7（`prisma/schema.prisma`；Prisma 7 的設定在 `prisma.config.ts`，連線用 `@prisma/adapter-pg`）
- Vitest（`npm test`）、Playwright（`npm run e2e`）
- 部署：Vercel + 雲端 PostgreSQL

## 工作方式

1. 動手前先找到對應的規格與驗收條件（AC 編號）。找不到就**停下來問**，不要自己發明需求。
2. 規格寫得不清楚、互相矛盾，或跟現有程式不一致：先回報，**不要自己挑一個解釋**。
3. 一次只做 `tasks.md` 的一個任務；做完跑測試，在任務前面打勾，再停下來讓我檢查。
4. 新的行為一定要有測試；測試名稱以 AC 編號開頭，例如 `it('AC-03 相加後超過 10 件', …)`。
5. 不要為了讓測試通過而改測試的預期值；預期值來自規格。
6. commit 訊息格式：`feat(003-cart): T3 加入購物車 [AC-01..AC-05]`。

## 不可以做的事

- 改已經 commit 過的 migration（`prisma/migrations/`）：要改資料表就改 `schema.prisma` 再產生新的 migration
- 把密碼、JWT 密鑰、綠界 HashKey / HashIV 寫進程式或 commit 進 Git；伺服器的密鑰不能用 `NEXT_PUBLIC_` 開頭
- 為了讓程式或測試通過，去改規格或 `openapi.yaml`：規格與契約要改，先問我
- 被 hook 或權限擋下之後，換別的方法繞過去：**停下來**，回報被擋的原因和可以怎麼做

## 常用指令

- 開發：`npm run dev`（http://localhost:3000；需要本機 PostgreSQL，連線字串在 `.env` 的 `DATABASE_URL`）
- 測試：`npm test`（不用資料庫）、`npm run test:db`（要資料庫）、`npm run e2e`（Playwright）
- 資料庫：`npx prisma migrate dev --name 說明`、`npx prisma db seed`、`npx prisma studio`
- 打包：`npm run build`

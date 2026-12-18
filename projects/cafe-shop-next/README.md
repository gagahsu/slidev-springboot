# 轉角咖啡線上商店（Next.js 版）

課程〈SDD × Claude Code：一個人加 AI 做出線上商城〉的參考解答。故事裡，接案工程師阿凱一個人加上小艾（AI）替林店長做出網路商店；這個資料夾就是做完的樣子，投影片引用的程式、規格和 AI 輸出都來自這裡。

## 堆疊

- Next.js 16（App Router、Server Actions、`'use cache'`）
- PostgreSQL 18 + Prisma 7（設定在 `prisma.config.ts`，連線用 `@prisma/adapter-pg`）
- 測試：Vitest（`unit`、`db` 兩個 project）、Playwright（e2e）
- 金流：綠界全方位金流**測試環境**
- 部署：Vercel + 雲端 PostgreSQL（步驟見 `docs/deploy.md`，課程沒有真的部署）

## 怎麼跑

1. 準備 PostgreSQL 18，建兩個資料庫：`cafe_shop`（開發）和 `cafe_shop_test`（測試，會被清空）。用 Docker 的話：
   ```bash
   docker run -d --name cafe-db -e POSTGRES_PASSWORD=cafe -p 5432:5432 postgres:18
   docker exec cafe-db createdb -U postgres cafe_shop
   docker exec cafe-db createdb -U postgres cafe_shop_test
   ```
2. 複製 `.env.example` 成 `.env`，照裡面的說明填 `JWT_SECRET`、`CRON_SECRET`、`SEED_ADMIN_PASSWORD`、`SEED_USER_PASSWORD`。`.env` 不 commit。
3. 安裝與建資料：
   ```bash
   npm ci
   npx prisma migrate deploy
   npx prisma db seed
   npm run test:db:prepare
   ```
4. 常用指令：

   | 指令 | 做什麼 |
   | ---- | ---- |
   | `npm run dev` | 開發伺服器，http://localhost:3000 |
   | `npm test` | 單元測試（不用資料庫） |
   | `npm run test:db` | 資料庫測試（用 `TEST_DATABASE_URL`） |
   | `npm run e2e` | Playwright e2e（要先 `npx playwright install`） |
   | `npm run contract:check` | 檢查 `lib/contract/openapi.d.ts` 跟 `specs/contracts/openapi.yaml` 一致 |
   | `npm run ecpay:notify` | 在本機模擬綠界付款通知（005 plan §5.2） |
   | `npm run build` | 正式建置 |

## 規格

規格放在 `specs/`，怎麼管寫在 `specs/README.md`，共同規則在 `specs/constitution.md`，API 欄位以 `specs/contracts/openapi.yaml` 為準。

| 規格 | 版本 | 狀態 |
| ---- | ---- | ---- |
| 001 會員與權限 | v1.6 | 完成 |
| 002 商品與分類 | v1.2 | T9（分類快取被清掉）等 006 的分類管理，還沒打勾 |
| 003 購物車 | v1.4 | 完成 |
| 004 訂單 | v1.5 | 完成 |
| 005 綠界金流 | v1.4 | T16（接綠界測試環境真的刷卡）是手動，還沒做；T17 等 T16 |
| 006 管理後台 | v2.0 | 進行中：T6、T7（商品圖片）、T12（權限掃描）、T13（手動實測）、T14（安全審查）還沒做 |

每份規格的 `tasks.md` 有打勾狀態和驗收紀錄。

## AI 執行紀錄

- `docs/ai-runs.md`：每一次用 Claude Code（`claude -p`）跑任務的紀錄，包含花了多少、停在哪裡、人工檢查發現什麼。投影片引用的 AI 輸出都從這裡來。
- `docs/git-log.txt`：專案的 commit 紀錄，看得出規格、程式、驗收的先後。

> 006 T4、T5、T8–T11 和 005 T18–T23 目前的程式是在沒有 `claude -p` 的環境補寫的，`docs/ai-runs.md` 有標記。驗收時會用 Claude Code 真的跑過一次，再決定要不要換成實錄。

# 安全審查清單

> 001-auth、005-ecpay 的相關程式，以及任何新的 `route.ts` / Server Action，上線前都要過一次。

| # | 檢查 | 怎麼看 |
| - | ---- | ------ |
| S1 | **權限**：新的 API / 頁面有沒有檢查登入與角色？`proxy.ts` 的路徑比對有沒有放太寬或漏掉 | `proxy.ts`、`lib/auth.ts` 的 `requireUser` / `requireAdmin` |
| S2 | **IDOR**：用 id / 編號查資料時，有沒有確認是登入者自己的？不是自己的回 404 | service 的 `where` 有沒有 `userId` |
| S3 | **大量指派**：有沒有把 request body 整包丟進 `prisma.*.create/update`（`role`、`status`、`price`、`userId`） | zod schema 只列允許的欄位 |
| S4 | **金額與數量**：有沒有相信瀏覽器送來的價格、運費、總額 | service 是否用資料庫的價格 |
| S5 | **密鑰**：密碼、JWT 密鑰、HashKey / HashIV 有沒有寫死在程式、測試、log 裡；`.env` 有沒有被 commit；有沒有用 `NEXT_PUBLIC_` 開頭（會被打包進瀏覽器）。**已知例外**：`tests/` 底下可以寫綠界文件公開的測試金鑰（`pwFHCqoQZGmho4w6` / `EkRm7iFT261dpevs`，官方檢查碼範例和測試商店 3002607 用的），檔案開頭要註明「綠界文件公開範例，不是本專案的密鑰」（005 plan §9 T-Q8）。同一組公開測試金鑰也可以出現在 `.env.example`、`docs/deploy.md`、`specs/005-ecpay/plan.md` 和這份清單自己（005 tasks T23，2026-12-15 決定 (b)）；**前提是 005 R15 擋住測試商店**（正式網站用測試商店 3002607 不開放結帳），拿掉 R15 時要重看這幾個例外。上面這些以外的地方出現就是問題；正式商店的金鑰在任何檔案出現都是問題 | `git grep -n -i "secret\|hashkey\|password"` |
| S6 | **登入狀態**：JWT 密鑰長度 ≥ 32 bytes；有到期時間；cookie 是 `httpOnly`、`sameSite`、正式環境 `secure`；驗證失敗當作沒登入 | `lib/auth.ts` |
| S7 | **外部通知**：綠界的通知先驗檢查碼、再核對金額、防重複 | `lib/services/payment.ts` |
| S8 | **注入**：Prisma 一般查詢是參數化的；`$queryRaw` 用標籤樣板，不用 `$queryRawUnsafe` | `git grep -n queryRaw` |
| S9 | **錯誤訊息**：不洩漏堆疊、SQL、帳號是否存在 | `handle()`、登入訊息 |
| S10 | **上傳**：檢查副檔名與大小、存檔名稱由伺服器產生（不用客人給的檔名） | 上傳的 route |
| S11 | **Server Action**：每一個 action 都自己檢查登入與角色（它是公開的 POST 端點，不能只靠頁面藏起來） | `'use server'` 的檔案 |
| S12 | **log**：不記錄密碼、token、完整的卡號或個資 | `console.log` |

# 專案原則（constitution）

> 這份文件比任何一份功能規格都優先。規格或程式跟它衝突時，以它為準，並回報衝突。
> 這是一個人接的案子：修改這份文件要寫進最下面的「修訂紀錄」，跟客戶（林店長）有關的部分要他同意。

## 1. 規格先行
- 沒有規格的功能不寫程式。規格放在 `specs/NNN-名稱/spec.md`，用驗收條件（AC）定義「怎樣算做對」。
- 規格只寫「做什麼、怎樣算對」，不寫技術；技術寫在 `plan.md`。
- 程式行為跟規格不同時，要嘛改程式，要嘛走規格變更流程（`specs/README.md`），不能兩邊各說各話。

## 2. 程式分層
- `app/api/**/route.ts`（API）和 Server Action 只負責：讀參數、用 zod 檢查格式、呼叫 `lib/services/`、包成 `AppResponse`。**不寫商業邏輯、不直接用 Prisma**。
- 商業規則（金額、庫存、狀態）只寫在 `lib/services/*.ts`。頁面（Server Component）要資料也呼叫 service，不直接查資料庫。
- API 回應一律 `{ code, message, data }`（`contracts/openapi.yaml` 的 `AppResponse`）；錯誤在 service 丟 `BizError(status, 訊息)`，由共用的 `handle()` 轉成回應。
- 回給前端的資料用明確的型別（`lib/types.ts`），不直接回 Prisma 的 model（不能把 `passwordHash` 送出去）。

## 3. 錢、庫存、狀態
- 金額一律整數（新台幣元），由伺服器用資料庫的價格**重新計算**，不相信瀏覽器送來的任何金額。
- 會改到兩張以上資料表的動作，整段包在一個 `prisma.$transaction` 裡。
- 扣庫存用條件式更新（`updateMany({ where: { id, stock: { gte: n } } })`），檢查影響筆數；不准「先查再扣」。
- 訂單狀態只能照 `004-orders` 的狀態圖走，用 `canChangeTo()` 檢查。

## 4. 安全
- 密碼存 bcrypt；JWT 密鑰、資料庫網址、綠界金鑰只放環境變數（`.env`，不 commit）。
- 每一支會員 API 都要確認「這筆資料是不是你的」；不是你的一律回 404（不透露存在）。
- `/admin` 頁面和後台的 Server Actions 限 `ADMIN`；前台註冊的帳號一律是 `USER`。
- 外部系統（綠界）送來的資料，先驗證檢查碼，再做任何事。

## 5. 測試
- 每條驗收條件至少一個測試，測試名稱以 AC 編號開頭（`it('AC-03 …')`）。
- 不准為了讓測試通過去改預期值；預期值來自規格。
- `npm test`（Vitest）不需要資料庫、一分鐘內跑完；需要資料庫的測試放 `tests/integration/`，用 `npm run test:db` 跑；畫面流程用 Playwright（`npm run e2e`）。

## 6. 資料庫
- 結構只用 Prisma Migrate 管理（`prisma/migrations/`）；已經 commit 的 migration 不能改，只能新增。
- 刪除商品用下架（`status = OFF_SHELF`），不真的刪。

## 修訂紀錄
| 日期 | 版本 | 內容 | 同意 |
| ---- | ---- | ---- | ---- |
| 2026-12-14 | 1.0 | 初版（由 B 線的團隊版改寫成一個人的 Next.js 版） | 林店長 |
| 2026-12-14 | 1.1 | §4：後台權限從「`/api/admin/**` 和 `/admin` 頁面」改成「`/admin` 頁面和後台的 Server Actions」（後台改用 Server Actions，見 006-admin v1.2、001-auth v1.1） | 接案工程師（不影響客戶） |

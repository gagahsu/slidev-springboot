# 任務：002 店長看訂位

> 一次只做一個。打勾由 `loop/loop.mjs` 或人來做，AI 不自己打勾。
> 「測試」列出的 AC，`tests/` 裡一定要有名稱含該編號的測試，`npm run check` 會檢查。

- [x] **S1 資料庫加狀態欄位**
  - 做：`lib/db.ts` 加 `status`，舊資料庫檔也能升級。
  - 測試：AC-213
- [x] **S2 店長的規則**
  - 做：`lib/staff-rules.ts` 的四個純函式和錯誤訊息，加單元測試。這個任務不做 API。
  - 測試：AC-202
- [x] **S3 查訂位 API**
  - 做：`GET /api/staff/reservations`。
  - 測試：AC-201、AC-203、AC-204、AC-205
- [x] **S4 取消 API**
  - 做：`POST /api/staff/reservations/{id}/cancel`。
  - 測試：AC-206、AC-207、AC-208、AC-209
- [x] **S5 時段客滿**
  - 做：訂位時檢查 R9，客人的表單顯示客滿訊息。
  - 測試：AC-210、AC-211、AC-212
- [x] **S6 店長頁面**
  - 做：`/staff` 頁面（spec §5）。
  - 測試：（AC-214 人工驗收）

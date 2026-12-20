# 任務：轉角咖啡　菜單與線上訂位

> 依 `plan.md` 拆成小任務，**一次只做一個**。做完一個：跑「怎樣算完成」→ 打勾 → Git commit。

- [x] **T1 專案骨架**
  - 做：專案已在第 2 集用 create-next-app 建好。裝 `better-sqlite3`、`vitest`，`package.json` 加 `"test": "vitest run"`；首頁先只顯示店名。
  - 完成：`npm run dev` 打開 http://localhost:3000 看到「轉角咖啡」。

- [x] **T2 資料庫與範例資料**
  - 做：`lib/db.ts` 建 `products`、`reservations` 兩張表，放 12 筆品項（spec §5）。
  - 完成：`npm run dev` 後專案多出 `data/cafe.db`；重開伺服器不會重複放資料。

- [x] **T3 菜單 API**（US-1）
  - 做：`lib/products.ts` 的 `listProducts()`、`app/api/products/route.ts`。
  - 完成：`curl http://localhost:3000/api/products` 回 11 筆，沒有「季節水果塔」，順序符合 spec §5。

- [x] **T4 菜單畫面**（US-1，AC-01）
  - 做：`app/components/Menu.tsx`，依分類分組顯示。
  - 完成：首頁看到 4 個分類、11 個品項，價格格式 `NT$ 120`。

- [x] **T5 訂位規則**（spec §7）
  - 做：`lib/today.ts`、`lib/reservation-rules.ts` 的 `validateReservation(input, today)`。
  - 完成：`npm test` 通過 AC-03～AC-11 的測試（T5 先寫測試，再寫程式）。

- [x] **T6 訂位 API**（US-2，AC-02、AC-12）
  - 做：`lib/reservations.ts`、`app/api/reservations/route.ts`，呼叫 `validateReservation`。
  - 完成：用 curl 送 AC-02 回 201；送 AC-03 的資料回 400 和 `fields.phone`。

- [x] **T7 訂位表單**（US-2、US-3，AC-02、AC-13）
  - 做：`app/components/ReservationForm.tsx`；送出前先用同一個 `validateReservation` 檢查。
  - 完成：瀏覽器照 AC-02、AC-11、AC-13 各操作一次，畫面符合 spec §4。

- [x] **T8 全部驗收**
  - 做：照 spec §8 從 AC-01 跑到 AC-13，結果記在下方。
  - 完成：13 條全部通過（v1.1 之後是 14 條）。

## v1.1 變更：週一公休（第 7 集）

- [x] **T9 改規格**：spec §7 加一條規則、§8 加 AC-14；原本 AC-06 的「今天 = 2026-12-14」剛好是週一，改成 12-15。
- [x] **T10 先寫會失敗的測試**：AC-14 的測試，`npm test` 看到它失敗。
- [x] **T11 改規則**：只改 `lib/reservation-rules.ts`；前端表單和 API 自動跟著生效。
  - 完成：`npm test` 全部通過；瀏覽器選一個星期一，欄位下方出現「週一公休，請選擇其他日期」。

## 驗收紀錄

| AC | 結果 | 方式 |
| -- | ---- | ---- |
| AC-01 | 通過 | 瀏覽器 |
| AC-02 | 通過 | 瀏覽器 + 資料庫 |
| AC-03～AC-11 | 通過 | `npm test` |
| AC-12 | 通過 | curl |
| AC-13 | 通過 | 關掉伺服器後在瀏覽器送出 |
| AC-14 | 通過 | `npm test` + 瀏覽器 |

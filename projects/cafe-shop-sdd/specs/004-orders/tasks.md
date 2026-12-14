# 004 訂單：工作清單

- [x] **T1 狀態機** — `OrderStatus.canChangeTo` + `OrderStatusTest`（25 種組合）。[AC-10]
- [x] **T2 防超賣的扣庫存** — `decreaseStock` / `increaseStock`。先寫 `OversellIT`（紅燈），再實作。[AC-05]
- [x] **T3 建立訂單** — `OrderServiceTest` AC-01～AC-04、AC-06 先寫，再實作 `create`；`OversellIT` 補 AC-04 的交易復原。[AC-01..AC-06]
- [x] **T4 我的訂單與權限** — 列表、明細、`findOwn`（別人的回 404）。[AC-09]
- [x] **T5 客人取消** — `cancelByCustomer`。[AC-07, AC-08]
- [x] **T6 逾時取消排程** — `OrderTimeoutScheduler` → `cancelExpired`。[AC-11]（手動驗證）
- [x] **T7 收件資料驗證** — `CheckoutRequest` 的 Bean Validation。[AC-12]

## 驗收紀錄
- 2026-12-14：`./gradlew test` 與 `./gradlew integrationTest` 全過。AC-11 手動驗證（bootRun 連 MySQL 9.7）：user3 下單 2 件（規格 2 庫存 12 → 10），把 `created_at` 改成 31 分鐘前，54 秒後排程記下「逾時取消 1 張訂單」，訂單變 `CANCELLED`，庫存回到 12。

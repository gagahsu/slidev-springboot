# 003 購物車：工作清單

> 一次做一個任務。做完：跑 `./gradlew test`、在任務前打勾、commit（`feat(003-cart): T? … [AC-..]`），然後停下來讓人檢查。

- [x] **T1 運費規則** — `ShippingPolicy` + `ShippingPolicyTest`（參數化：0、1、999、1000、1500）。[AC-06..AC-08]
- [x] **T2 購物車查詢** — `CartVO` / `CartItemVO`、`CartService.get`、`GET /api/cart`。[AC-06, AC-07]
- [x] **T3 加入購物車** — 先寫 `CartServiceTest` 的 AC-01～AC-05（紅燈），再實作 `CartService.add` 與 `POST /api/cart/items`。[AC-01..AC-05]
- [x] **T4 改數量、刪除** — `PUT` / `DELETE /api/cart/items/{variantId}`。[AC-13]
- [x] **T5 合併** — 先寫 AC-09～AC-11 的測試，再實作 `CartService.merge` 與 `POST /api/cart/merge`。[AC-09..AC-11]
- [x] **T6 權限與錯誤格式** — `SecurityRulesTest` 加上購物車的 401 與 400 格式。[AC-12, AC-13]
- [x] **T7 前端** — `CartService`（Signals）、訪客存 localStorage、登入後合併、購物車頁「再買 X 元免運」。（web/）

## v1.2
- [x] **T8 訪客改數量的檢查** — `CartService.update`（web）補上 1～10 與庫存檢查，`cart.service.spec.ts` 加 AC-14。[AC-14]
- [x] **T9 估算提示** — 購物車頁（web）訪客時顯示提示。[AC-15]（畫面檢查）

## v1.3
- [x] **T10 下架商品不能改數量** — `CartService.update` 補上 R4 的檢查，`CartServiceTest` 加 AC-16。[AC-16]

## 驗收紀錄
- 2026-12-14：`/acceptance 003-cart`（v1.1）找到前端訪客購物車的兩個落差，升 v1.2 處理。
- 2026-12-14：`./gradlew test` 全過（53）、`npm test` 全過（10）；AC-01～AC-15 都有對應的測試或畫面檢查。
- 2026-12-14：v1.3 的 T10 用 `/next-task 003-cart` 實作（紅燈 1 個失敗 → 綠燈 54 個全過）。

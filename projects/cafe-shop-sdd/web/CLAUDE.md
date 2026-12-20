# web/：Angular 前端

Angular 21（standalone、Signals）、Angular Material、Chart.js、Vitest。前台與後台在同一個專案，後台在 `/admin/**`。

## 結構
- `core/`：`models.ts`（所有 API 型別，跟 openapi.yaml 一致）、`shop-api.service.ts` / `admin-api.service.ts`（呼叫 API）、`auth.service.ts`、`cart.service.ts`（Signals）、`auth.interceptor.ts`（帶 JWT、401 導去登入）、`guards.ts`（登入、管理員）
- `pages/`：前台頁面；`admin/`：後台頁面；`shared/`：共用元件

## 規則
- 元件不直接用 `HttpClient`，一律透過 `core/*-api.service.ts`。
- 錯誤訊息顯示後端的 `message`；前端自己檢查的規則（數量上限、手機格式）訊息跟規格一字不差。
- 規則同時寫在前端與後端時（例如訪客購物車的運費），**兩邊都要有測試**，常數名稱一樣（`FREE_SHIPPING`、`SHIPPING_FEE`、`MAX_QUANTITY`）。

## 指令
- `npm start`（http://localhost:4200，API 在 http://localhost:8080）
- `npm test`（Vitest）、`npm run build`

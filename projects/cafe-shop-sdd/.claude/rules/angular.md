---
paths:
  - "web/src/**/*.ts"
  - "web/src/**/*.html"
---

# Angular 程式規則

- 只用 standalone 元件；狀態用 Signals（`signal`、`computed`），不要引入 NgRx。
- API 的型別只寫在 `core/models.ts`，欄位名稱與 `specs/contracts/openapi.yaml` 完全一樣。
- 呼叫 API 只寫在 `core/shop-api.service.ts` / `admin-api.service.ts`；元件不直接用 `HttpClient`。
- 錯誤訊息顯示後端回傳的 `message`（用 `core/error-message.ts`），不要自己另外寫一份。
- 表單驗證規則（長度、手機格式）跟規格一樣；後端還會再檢查一次，前端只是讓客人早點知道。

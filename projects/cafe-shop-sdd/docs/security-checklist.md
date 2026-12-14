# 安全審查清單（後端）

> 001-auth、005-ecpay 的相關程式，以及任何新的 Controller，合併前都要過一次。

| # | 檢查 | 怎麼看 |
| - | ---- | ------ |
| S1 | **權限表**：新的 API 有沒有放進 `SecurityConfig` 正確的位置？`permitAll` 有沒有放太寬（例如 `/api/**`） | `SecurityConfig.authorizeHttpRequests` |
| S2 | **IDOR**：用 id / 編號查資料時，有沒有確認是登入者自己的？不是自己的回 404 | `findOwn`、`auth.getName()` |
| S3 | **大量指派**：請求 DTO 有沒有使用者不該能改的欄位（`role`、`status`、`price`、`userId`） | `dto/*.java` |
| S4 | **金額與數量**：有沒有相信前端送來的價格、運費、總額 | Service 是否用資料庫的價格 |
| S5 | **密鑰**：密碼、JWT 密鑰、HashKey / HashIV 有沒有寫死在程式、測試、log 裡；`.env` 有沒有被 commit | `git grep -n -i "secret\|hashkey\|password"` |
| S6 | **JWT**：密鑰長度 ≥ 32 bytes；有到期時間；驗證失敗當作沒登入 | `JwtUtil`、`JwtAuthFilter` |
| S7 | **外部通知**：綠界的通知先驗檢查碼、再核對金額、防重複 | `PaymentService.handleNotify` |
| S8 | **注入**：JPQL / SQL 用參數；MyBatis 只用 `#{}` | `@Query`、`mapper/*.xml` |
| S9 | **錯誤訊息**：不洩漏堆疊、SQL、帳號是否存在 | `GlobalExceptionHandler`、登入訊息 |
| S10 | **上傳**：檢查副檔名與大小、存檔名稱由後端產生（不用客人給的檔名） | `UploadService` |
| S11 | **CORS**：只允許前端網址，不是 `*` | `SecurityConfig.corsConfigurationSource` |
| S12 | **log**：不記錄密碼、token、完整的卡號或個資 | `log.info` |

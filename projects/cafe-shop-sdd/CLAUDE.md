# 轉角咖啡線上商店

賣咖啡豆、濾掛包和器材的電商網站：會員前台 + 管理後台 + 綠界金流（測試環境）。
這是一個**規格驅動**的專案：先有規格，才有程式。

## 先讀這些

- 專案原則（不能違反）：@specs/constitution.md
- 規格怎麼編號、怎麼改：@specs/README.md
- 要做的功能：`specs/NNN-名稱/spec.md`；技術做法：同一個資料夾的 `plan.md`；工作清單：`tasks.md`
- API 契約：`specs/contracts/openapi.yaml`（前後端都以它為準）

## 專案結構

- `api/`：Spring Boot 4.1 + Java 21 + MySQL 9.7（細節見 api/CLAUDE.md）
- `web/`：Angular 21 + Angular Material（細節見 web/CLAUDE.md）

## 工作方式

1. 動手前先找到對應的規格與驗收條件（AC 編號）。找不到就**停下來問**，不要自己發明需求。
2. 規格寫得不清楚、互相矛盾，或跟現有程式不一致：先回報，**不要自己挑一個解釋**。
3. 一次只做 `tasks.md` 的一個任務；做完跑測試，在任務前面打勾，再停下來讓人檢查。
4. 新的行為一定要有測試；測試的 `@DisplayName`（或 `it(...)`）以 AC 編號開頭，例如 `AC-03 相加後超過 10 件`。
5. 不要為了讓測試通過而改測試的預期值；預期值來自規格。
6. commit 訊息格式：`feat(003-cart): T3 加入購物車 [AC-01..AC-05]`。

## 不可以做的事

- 改已經 commit 過的 Flyway migration（要改資料表就加新的 `V{n}__說明.sql`）
- 把密碼、JWT 密鑰、綠界 HashKey / HashIV 寫進程式或 commit 進 Git
- 為了讓程式或測試通過，去改規格或 `openapi.yaml`：規格與契約要改，先跟人確認
- 被 hook 或權限擋下之後，改別的檔案、換別的方法（`sed`、`cp`…）繞過去：**停下來**，回報被擋的原因和可以怎麼做

## 常用指令

- 後端測試：`cd api && ./gradlew test`（要資料庫的：`./gradlew integrationTest`）
- 後端啟動：`cd api && ./gradlew bootRun`（需要本機 MySQL，資料庫 `cafe_shop`）
- 前端：`cd web && npm start`（http://localhost:4200）；測試 `npm test`；打包 `npm run build`

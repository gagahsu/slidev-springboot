# 006 管理後台：工作清單

> 一次做一個任務。做完：跑測試、在任務前打勾、commit（`feat(006-admin): T? … [AC-..]`），然後停下來讓人檢查。
> 每個任務都寫對應的 AC；**先寫測試、跑一次看到紅燈，再實作**。紅燈要是「斷言失敗」或「還沒實作」的錯誤，不能只是打錯字的編譯錯誤；回報時貼紅燈那次的失敗訊息。
> **每個任務做完，`npm test`、`npm run test:db`（和這個任務動到的 `npm run e2e`）全部都要是綠的**，不能留到下一個任務修。會讓別的測試失敗的改動，要跟修好它的改動放在同一個任務。
> 標「手動，`/next-task` 不做」的任務由你自己做；`/next-task` 遇到它就跳過，做下一個。標「相依」的任務，相依的任務沒打勾就停下來回報，不要自己先做 005 的部分。
> 做法見 `plan.md`（對應規格 006 v2.0、002 v1.2；契約不變，1.6.0）。訊息一律照規格 006 的錯誤訊息表，一字不差。
> 畫面任務沒有新的 AC 時，Playwright 測試名稱以 `smoke:` 開頭；有 AC 的照 AC 編號開頭。
> 測試的預期值來自規格，不能為了通過而改（CLAUDE.md 工作方式 5）。
> 每個新的 Server Action 都要同時有「`USER` 呼叫 → 403 `沒有權限`、資料不變」的整合測試（AC-07，plan §3.1）。
> 寫 Server Action、頁面、快取的程式之前，先看 plan §3.7、§3.8 引用的 `node_modules/next/dist/docs/` 文件。

## 已決定（2026-12-15）
規格 006 升 **v2.0**、002 升 **v1.2**；契約不用改。plan 定稿（plan §6）。

林店長（plan §10 的問題）：
- **C-Q1** 後台錯誤訊息照建議（規格錯誤訊息表），含 `上傳失敗，請重新整理後再試`。
- **C-Q2** 選 (A)：直接填現在有幾包；送出時畫面上的數字跟目前不同 → 409 `庫存已經變動（目前 N 包），請重新整理後再改`（規格 R2b、AC-13）。
- **C-Q3** 欄位上限照建議：商品名稱 50、描述 2000、規格名稱 30、價格 1～100,000、庫存 0～9,999、貨號 30、分類名稱 20、物流單號 30、取消原因 100；剛好等於上限可以（規格 R2d、AC-34）。
- **C-Q4** 貨號建立後不能改、刪除的也不能再用、去空白轉大寫（規格 R2a、AC-11、AC-32）。
- **C-Q9** 已付款的取消原因後面加「（已付款，我們會盡快退款給您）」，客人看得到；原因最多 100 字、只有空白算沒填（規格 R5、AC-05、AC-18）。
- **C-Q10** 自己取消已付款的訂單顯示「已付款後取消，請到綠界後台退款」；意外收到付款的才顯示「訂單已取消但收到付款，請人工處理（退款）」；列表標 `需人工處理`（規格 R6、AC-21、AC-22）。
- **C-Q11** 一個商品一張圖（規格 R3）。
- **C-Q12** 圖片存 Vercel Blob；002 R6 照改（002 v1.2）。
- **C-Q13** 已出貨（還沒完成）可以改物流單號，記最後修改時間（規格 R4、AC-31）。
- **C-Q14** 分類名稱去前後空白比對、大小寫不同算不同、商品一定要有分類（規格 R2c、AC-15、AC-33）。
- **C-Q15** 報表區間含頭含尾、預設最近 30 天、最長 366 天；營業額含運費、分類與排行不含；排行依件數、同件數比金額、前 10 名（規格 R7、AC-23、AC-24、AC-37）。
- **C-Q16** 已付款後取消的不算營業額，報表另列「已付款後取消：N 張、X 元」（規格 R7、AC-23）。
- **C-Q17** 營運摘要的定義照建議（規格 R8、AC-25）。
- **C-Q18** 查詢失敗的三句訊息（規格 R9、AC-29）。
- **C-Q19** 我們 `PAID`、綠界說未付款 → `綠界查無這筆付款，請到綠界後台確認`；再按一次更新 → `這筆付款已經是已付款，不用更新`（規格 R9、AC-09、AC-30）。
- **C-Q21** 訂單列表、會員列表照建議；操作紀錄這一版不做（規格 R10、§1、AC-35、AC-36）。
- **C-Q26** 選 (2)：上傳前自動縮小到長邊 1600 像素。林店長：「我都用手機拍，能直接傳最好。」（規格 R3、AC-14）

接案工程師：
- **T-Q1** `npm ci --ignore-scripts` 之後讀了 Next 16.5.1 文件，plan §3.7、§3.8 已寫完。
- **T-Q2** Blob 的區域跟 Function 一致，部署時決定（T13）。
- **T-Q3** 新 migration 加 `VARCHAR` 上限（plan §3.9）。
- **T-Q4** 任務順序照下面。
- **T-Q5** 接受 experimental 的 `serverActions.bodySizeLimit: '2100kb'`（plan §3.7.1）。
- **T-Q6** preview 實測分類快取跨實例（T13）。
- 審查 (c) 類三項（#6、#22、#23）同意 plan §9 的看法。
- 欄位格式錯誤的訊息、`只有已出貨的訂單可以修改物流單號`、`需人工處理`、`找不到這個分類`、`找不到這筆付款`、日期區間的兩句：接案工程師比照 004 的句型寫進規格 v2.0（只有林店長在後台會看到）。

還沒定、不擋 006：iPhone 照片的格式與分類快取跨實例（T13 實測）；客戶確認截圖（`specs/006-admin/客戶確認/`）之後補。

## 相依
- **005 T8**（`applyPaymentResult` 真的改資料）、**005 T14**（`queryTrade`、`applyQueryResult`）：006 **T11** 要等這兩個打勾。T14 的回傳要分得出 plan §3.4.5 表裡的幾種結果（`ok`、`mac_error`、`rejected`、`network_error`、`unrecognized`；`applied`、`already`、`amount_mismatch`、`not_paid`）。005 T14 做的時候照這個介面；如果已經用別的形式做完，006 T11 加一層轉換，不改 005 的測試。
- **005 T5 已完成的 `paymentWarnings()`**：規格 006 v2.0 改了 R6，006 **T2** 改它和它的單元測試（plan §3.4.4）。
- **004 `cancelOrderTx`**（已完成）：006 T8 直接用，不改。
- **002 AC-08**（後台改分類 → 前台看到新名稱）：002 留下的 Playwright 測試在 006 T3 完成。

## 任務
- [x] **T1 基礎：migration、訊息、欄位檢查、`runAdminAction`** — `prisma/schema.prisma` + 新 migration `admin_limits`（plan §3.9：`VARCHAR` 上限、`price > 0` CHECK、`orders.tracking_no_updated_at`；不加庫存上限的 CHECK；產生的 SQL 人工看過，**不改 init migration**）；`lib/admin/messages.ts`（規格錯誤訊息表與 R9 的訊息）；`lib/validation/admin.ts`（plan §3.9 每個欄位、貨號整理、報表日期區間）；`lib/admin/action.ts` 的 `runAdminAction(formData, schema, fn)`（plan §3.1：先 `requireAdminAction()`，不是 ADMIN 就回 403、不讀 formData；zod 錯 → 400 第一個錯誤；`BizError` → 它的 code；其他 → 500；成功後 `refresh()`）；`lib/orders/time.ts` 補 `taipeiDayRange`、`taipeiDateKey`。先寫：`tests/unit/admin-validation.test.ts`（`AC-34` 每個欄位剛好等於上限可以、超過一個字回對應的訊息、只有空白算沒填、emoji 算 1 字、含 NUL → `資料格式不正確`；`AC-32` `  eth-251  ` → `ETH-251`、`ETH_251` → 貨號訊息；`AC-17` 物流單號 `""`、`"   "` → `請填寫物流單號`；`AC-18` 原因只有空白 → `請填寫取消原因`；`AC-37` 起日晚於迄日、`2026-02-30` → `日期區間不正確`、367 天 → `日期區間最多 366 天`、366 天可以、沒給 → 今天往前 30 天含今天）；`tests/unit/admin-action.test.ts`（`AC-07` 不是 ADMIN → `{ code: 403, message: '沒有權限', data: null }`，`formData.get` 和 service 都沒被呼叫；zod 錯 → 400；`BizError(409)` → 409；未預期錯誤 → 500；`redirect()` 的錯誤會再丟出去；`next/cache` 用 `vi.mock`）；`tests/unit/taipei-time.test.ts`（台北 12-01 的範圍是 UTC 11-30 16:00:00 ～ 12-01 16:00:00，不含尾）。migration 套到測試資料庫後跑一次全部的 `npm run test:db`，確認 001～005 的測試都還是綠的。[AC-07, AC-17, AC-18, AC-32, AC-34, AC-37, R2d]
- [x] **T2 付款警告改成規格 R6 v2.0（改 005 T5 的程式）** — `lib/ecpay/warnings.ts`：`paymentWarnings(order, payments)` 的 `order` 多 `paidAt`；三句、(1)／(2) 互斥、順序 (1)／(2) 在前（plan §3.4.4）。`PAYMENT_WARNINGS` 加 `cancelledAfterPaid: '已付款後取消，請到綠界後台退款'`。先改 `tests/unit/payment-warnings.test.ts`（預期值來自規格 v2.0，不是為了讓程式通過）：`AC-22` `CANCELLED` + `paidAt` 有值 + 一筆 `PAID` → 只有 `已付款後取消，請到綠界後台退款`；`AC-21`／`AC-28` `CANCELLED` + `paidAt` 是 `null` + 一筆 `PAID` → 只有 `訂單已取消但收到付款，請人工處理（退款）`；`AC-08` `PAID` 訂單、兩筆 `PAID` → `這張訂單收到 2 筆付款，請人工處理（退款重複的付款）`；(1)+(3)、(2)+(3) → 兩句、順序對；一筆 `PAID` 的正常訂單、`CANCELLED` 沒有付款 → 沒有警告。跑一次看到紅燈（舊程式對 (1) 的情況回的是舊句子）再改程式。`git grep paymentWarnings` 確認沒有別的呼叫端要跟著改。[AC-08, AC-21, AC-22, AC-28, R6]
- [ ] **T3 後台版面與分類管理** — `app/admin/layout.tsx`（導覽：摘要、商品、分類、訂單、會員、報表；**layout 不做權限**）；`app/admin/categories/page.tsx`（`export const instant = false`、第一行 `await requireAdminPage()`，plan §3.8.1）；`lib/services/admin-categories.ts`（`createCategory`、`renameCategory`、`deleteCategory`、`reorderCategories`；名稱存去空白後的值；`P2002` → 409 `分類名稱已經存在`；有商品（含下架）→ 409 `這個分類底下還有商品，不能刪除`；找不到 → 404 `找不到這個分類`）；`app/admin/_actions/categories.ts`（`'use server'`，每個都是 `export async function`，第一行 `return runAdminAction(...)`；成功後 `updateTag(CATEGORIES_TAG)`）。先寫：`tests/integration/admin-categories.test.ts`（`AC-15` 「器材」已存在再新增「器材」、「 器材 」→ 409；刪除底下有 1 個下架商品的分類 → 409、分類還在；`AC-33` 「Kettle」已存在新增「kettle」→ 成功；同時新增同一個名稱 → 一個成功、一個 409，沒有 500；`AC-07` 每個分類 action 用 `USER`、沒登入呼叫 → 403、分類表沒變）；`tests/unit/admin-actions-guard.test.ts`（plan §3.1：`import.meta.glob('app/admin/_actions/*.ts')` 的**每一個 export** 在「不是 ADMIN」「碰資料庫就丟錯」的 mock 下都回 403；載入到的 action 數量是 0 → 失敗）。002 的 `tests/e2e/catalog-categories-cache.spec.ts`：`002 AC-08` 用 ADMIN 登入後台改分類名稱 → 前台 `/api/categories` 和 `/products` 看到新名稱。做完 `npm run build`，確認 `/admin/categories` 沒有 blocking-route 錯誤、是動態的。[AC-07, AC-15, AC-33, R2c, 002 AC-08]
- [ ] **T4 商品與規格** — `lib/services/admin-products.ts` 的 `listAdminProducts`、`getAdminProduct`、`createProduct`、`updateProduct`、`setProductStatus`（plan §3.3：鎖商品列、規格清單的新增／更新／軟刪除、貨號整理與重複檢查、`P2002` 轉 409、`minPrice` 同一個交易重算、zod 沒有規格的 `stock` 欄位）；`app/admin/_actions/products.ts`；`app/admin/products/page.tsx`、`app/admin/products/new/page.tsx`、`app/admin/products/[id]/page.tsx`、`components/admin/ProductForm.tsx`（貨號欄位在已有的規格上唯讀）。先寫 `tests/integration/admin-products.test.ts`：`AC-01` 兩個規格都是 `ETH-250` → 409 `貨號 ETH-250 已經用過了`，商品和規格都沒有建立；`AC-11` 規格 A 刪除後新規格用 A 的貨號 → 409；`getProduct`（002）不列 A；含 A 的舊訂單用 `getOrder`（004）照常顯示；`AC-12` 2 個規格的商品送空清單 → 400 `每個商品至少要有一個規格`、2 個規格不變；`AC-32` `  eth-251  ` 存成 `ETH-251`；改已有規格的貨號 → 400 `資料格式不正確`、貨號不變；別的商品的規格 id → 400 `資料格式不正確`；同時兩個請求新增同一個貨號 → 一個成功、一個 409；`minPrice` = 沒刪除的規格裡最低價；`updateProduct` 送了 `stock` → 庫存不變；沒選分類 → `請選擇分類`、分類不存在 → 404 `找不到這個分類`；下架 → 前台列表沒有、明細 404（R1）；`AC-34` 透過 service 送 51 字的名稱 → 400 `商品名稱最多 50 字`；`AC-07` 每個商品 action 用 `USER` 呼叫 → 403、資料不變。[AC-01, AC-07, AC-11, AC-12, AC-32, AC-34, R1, R2, R2a]
- [ ] **T5 改庫存（不跟下單互相蓋掉）** — `setVariantStock`（plan §3.2：`updateMany where { id, productId, deletedAt: null, stock: seenStock }`；`count = 0` → 重新讀，不存在 → 404 `找不到這個商品`，否則 409 `庫存已經變動（目前 N 包），請重新整理後再改`）、對應的 action、商品編輯頁的庫存欄位（隱藏欄位帶 `seenStock`）。先寫 `tests/integration/admin-stock-concurrency.test.ts`：`AC-13` 庫存 10，管理員 `seenStock=10 → 20` 和客人下單買 3（004 `createOrder`）用 `Promise.all` 同時跑，**重複 20 次**（每次重設資料）：每一次的結果只能是「庫存 17、下單成功」或「庫存 7、下單成功、管理員 409 `庫存已經變動（目前 7 包），請重新整理後再改`」，不能是 10 或 20；兩個管理員同時改同一個規格 → 一個 409；管理員改庫存和逾時取消加回庫存同時 → 加回的數量沒有被蓋掉；`seenStock` 不對 → 409、訊息裡的 N 是目前的數字；已刪除的規格 → 404；`AC-34` 庫存 10,000 → 400 `庫存要是 0 到 9,999 的整數`；`AC-07` `USER` 呼叫 → 403。先確認測試的連線池至少 4 條。**測試會直接綠燈**：照 002 tasks.md 開頭的做法，暫時把 `stock: input.seenStock` 條件拿掉，確認 `AC-13` 會失敗，再改回來，回報時註明。[AC-07, AC-13, AC-34, R2b]
- [ ] **T6 圖片：伺服器（存 Vercel Blob）** — `npm install @vercel/blob`；`lib/images/limits.ts`（`MAX_IMAGE_BYTES = 2_097_152`、`ACTION_BODY_LIMIT = '2100kb'`）；`lib/images/sniff.ts`；`lib/images/store.ts`（`ImageStore` 介面、`BlobImageStore`（public、`addRandomSuffix` 不用，檔名自己產生）、`LocalImageStore`（`public/uploads/`）、記憶體版；`IMAGE_STORE` 選）；`setProductImage`（plan §3.5.3 的檢查順序；新圖存好 → 交易改 `image_url` → commit 後刪舊圖，刪失敗只記 log）；action `uploadProductImageAction`；`next.config.ts` 加 `experimental.serverActions.bodySizeLimit`（import `ACTION_BODY_LIMIT`）、`images.remotePatterns`（Blob 的主機名從環境變數來，plan §3.8.4）；`.env.example` 加 `IMAGE_STORE`、`BLOB_PUBLIC_HOST`（說明不用放 `BLOB_READ_WRITE_TOKEN`）。先寫：`tests/unit/image-sniff.test.ts`（jpg／png／webp 的檔頭 → 對的型別；gif、空檔、只有 3 個位元組、`RIFF` 但不是 `WEBP` → `null`）；`tests/integration/admin-images.test.ts`（記憶體版圖片空間）：`AC-02` 2,097,153 位元組的 png → 400 `圖片不能超過 2 MB`、`imageUrl` 不變、圖片空間沒有新檔；2,097,152 位元組的 png → 成功；`AC-14` gif、副檔名 `.jpg` 但內容是 gif → 400 `圖片只能是 jpg、png 或 webp`；`AC-38` 換圖 → `imageUrl` 是新的、舊的被刪；刪舊圖丟錯 → 還是成功；存檔的檔名是 `products/{id}/{uuid}.{副檔名}`，跟上傳的檔名無關；`AC-07` `USER` 呼叫 → 403、圖片空間沒有新檔。做完跑 `npm run build`（確認 `next.config.ts` 的設定被接受）。[AC-02, AC-07, AC-14, AC-38, R3]
- [ ] **T7 圖片：瀏覽器先縮小** — `lib/images/resize.ts`（純函式：`targetSize(w, h, max=1600)`、`chooseOutput(sourceType, encodedSize)`；瀏覽器函式：`prepareImage(file)` 照 plan §3.5.4 的步驟）、`components/admin/ImagePicker.tsx`（預覽、送出、`try/catch` 顯示 `上傳失敗，請重新整理後再試`）、放進商品編輯頁；`scripts/make-test-images.ts`（用 Playwright 的瀏覽器產生 4000 × 3000、約 3.5 MB 的 jpg 和一個 gif，寫進 `tests/fixtures/images/`，**不 commit 產生的大檔**，`.gitignore` 加這個資料夾，e2e 開始前自動產生）。先寫：`tests/unit/image-resize.test.ts`（4000 × 3000 → 1600 × 1200；3000 × 4000 → 1200 × 1600；1600 × 900 不變；jpg → jpg；png 縮小後超過 2 MB → jpg；png 沒超過 → png）；`tests/e2e/admin-image-upload.spec.ts`（`AC-14` 選 4000 × 3000 的 jpg → 攔截送出的請求，`image` ≤ 2,097,152 位元組，用瀏覽器解碼確認長邊 1600，上傳成功後商品頁看得到圖；選 gif、假 `.jpg` → 顯示 `圖片只能是 jpg、png 或 webp`，沒有送出請求；`smoke:` 1200 × 800、200 KB 的 jpg → 原檔送出、位元組數相同）。e2e 用 `IMAGE_STORE=local`。[AC-14, R3]
- [ ] **T8 訂單：出貨、改物流單號、完成、取消** — `lib/services/admin-orders.ts` 的 `shipOrder`、`updateTrackingNo`、`completeOrder`、`cancelByAdmin`（plan §3.4.1～§3.4.3：條件式更新；取消先 `FOR UPDATE` 再呼叫 004 的 `cancelOrderTx`，後綴照規格 R5）；`app/admin/_actions/orders.ts`；訂單明細頁上的這四個按鈕（明細頁本身在 T9，這個任務先做 `app/admin/orders/[orderNo]/page.tsx` 的骨架：狀態、明細、按鈕）。先寫 `tests/integration/admin-orders.test.ts`：`AC-03` `PENDING_PAYMENT` 出貨 → 409 `只有已付款的訂單可以出貨`；`AC-04` `PAID` 出貨 → `SHIPPED`、物流單號、`shippedAt`；`AC-17` 物流單號空白 → 400 `請填寫物流單號`、仍是 `PAID`；`AC-16` 完成 `PAID` → 409 `只有已出貨的訂單可以完成`、完成 `SHIPPED` → `COMPLETED`、`completedAt`；`AC-31` 改 `SHIPPED` 的物流單號 → 新單號、`trackingNoUpdatedAt`、`shippedAt` 不變；改 `COMPLETED` 的 → 409 `只有已出貨的訂單可以修改物流單號`；`AC-05` `PAID` 450 × 2 取消、原因「缺貨」→ `CANCELLED`、原因 `缺貨（已付款，我們會盡快退款給您）`、庫存 +2，客人用 004 `getOrder` 讀到同一個原因；`AC-18` `PENDING_PAYMENT` 取消、原因「客人來電」→ 沒有後綴、庫存加回；原因空白 → 400 `請填寫取消原因`；`AC-19` `SHIPPED` 取消 → 409 `只有待付款或已付款的訂單可以取消`、庫存不變；`AC-34` 原因 100 字可以、101 字 → `取消原因最多 100 字`；不存在的訂單 → 404 `找不到這張訂單`；`AC-07` 四個 action 用 `USER` 呼叫 → 403、訂單和庫存不變。`tests/integration/admin-orders-concurrency.test.ts`：`AC-20` 兩個管理員同時出貨（物流單號不同）→ 一個成功、一個 409 `只有已付款的訂單可以出貨`、只記一個單號；出貨和取消同時 → 只有一個成功；管理員取消和逾時排程（004 `expireOverdueOrders`）同時 → 庫存只加回一次；改物流單號和完成同時 → 不會變成「已完成但單號被改」。[AC-03..AC-05, AC-07, AC-16..AC-20, AC-31, AC-34, R4, R5]
- [ ] **T9 訂單列表、訂單明細（付款紀錄、警告）、會員列表** — `listAdminOrders`（plan §3.4.4：SQL 算 `需人工處理`；分頁 20、新的在前、狀態篩選、訂單編號或收件人部分符合）、`getAdminOrder`（付款紀錄 + `paymentWarnings`）、`lib/services/admin-users.ts` 的 `listUsers`（明確 select，沒有 `passwordHash`；訂單數；姓名或 Email 部分符合）；`app/admin/orders/page.tsx`、補完 `app/admin/orders/[orderNo]/page.tsx`（付款紀錄表、警告，「向綠界查詢」按鈕在 T11）、`app/admin/users/page.tsx`（都 `instant = false` + `requireAdminPage()`；`searchParams` 直接 await）。先寫：`tests/integration/admin-order-list.test.ts`（`AC-35` 25 張 → 第一頁 20 張、新的在前、第二頁 5 張；篩選 `PAID` 只有 `PAID`；搜尋收件人「王」只有含「王」的；搜尋訂單編號的一段；`AC-08` 兩筆 `PAID` 付款（測試資料直接建，不用等 005 T8）→ 明細有 `這張訂單收到 2 筆付款，請人工處理（退款重複的付款）`、列表標 `需人工處理`；`AC-22` 管理員取消 `PAID` 訂單（用 T8 的 `cancelByAdmin`）→ 明細只有 `已付款後取消，請到綠界後台退款`、列表標 `需人工處理`；`CANCELLED` + `paidAt` null + 一筆 `PAID` → 明細是 (2) 那句、列表也標；沒有問題的訂單 → 沒有標；列表和明細對同一組資料的判斷一致）；`tests/integration/admin-users.test.ts`（`AC-36` 回傳的每一筆 `Object.keys` 沒有 `passwordHash`、有訂單數；搜尋 Email 的一段；分頁 20）。[AC-08, AC-22, AC-35, AC-36, R6, R10]
- [ ] **T10 報表與營運摘要** — `lib/services/admin-reports.ts` 的 `salesReport(range)`、`dashboard(now)`（plan §3.6；`$queryRaw` 標籤樣板）；`app/admin/reports/page.tsx`（日期區間表單、每日營業額、分類銷售額與「分類銷售額不含運費，加起來跟營業額的差額是運費」、商品排行前 10、已付款後取消）、`app/admin/page.tsx`（換掉暫時的那頁，改成營運摘要；保留第一行 `requireAdminPage()` 和 `instant = false`）。先寫 `tests/integration/admin-reports.test.ts`：`AC-23` 規格的四張訂單 → 營業額 980、已付款後取消 1 張 450 元；`AC-06` 營業額 = 同區間 `PAID`／`SHIPPED`／`COMPLETED` 的 `total_amount` 加總（含運費）；`AC-24` 咖啡豆 450 × 2、運費 80 → 咖啡豆 900、營業額 980；商品改分類後報表用新的分類；排行：件數排、同件數比金額、再同依商品編號、只取 10 名；每日營業額依台北的付款日；`AC-37` 沒給區間 → 今天往前 30 天含今天；`AC-25` `now` = 台北 12-15 10:00，今天付款 980、500（`PAID`）、昨天付款 1 張 `PAID`、今天下單沒付款 1 張 → 今日營業額 1480、今日訂單數 2、待出貨 3；近 7 天包含今天和前 6 天（第 7 天前的不算）；Top 5 依件數。[AC-06, AC-23..AC-25, AC-37, R7, R8]
- [ ] **T11 向綠界查詢、照查詢結果更新** — **相依：005 T8、005 T14 都打勾才做**（沒有就停下來回報）。`queryPayment`、`applyPaymentQuery`（plan §3.4.5）、`app/admin/_actions/payments.ts`（action 只收 `paymentId`）、訂單明細的「向綠界查詢」、查詢結果、「照查詢結果更新」按鈕、紅字。先寫 `tests/integration/admin-payment-query.test.ts`（假的 `fetch`，回應用 `tests/helpers/ecpay.ts` 的測試金鑰簽；005 T17 確定格式之後用它的 fixture）：`AC-09` `PENDING` + 已付款、金額相同 → 付款 `PAID`、待付款的訂單 `PAID`；再按一次 → 409 `這筆付款已經是已付款，不用更新`、資料沒變、沒有呼叫綠界；`AC-10` 金額不同 → `查詢結果的金額跟付款紀錄不同，不能更新`、付款和訂單都沒變；`AC-26` 檢查碼不對 → `查詢結果驗證失敗`、回傳的資料沒有狀態和金額；`AC-27` 未付款、交易未成立 + 我們 `PENDING` → `canApply` 是 false、資料不變；`AC-28` `FAILED` + 已付款、980 相同、訂單已逾時取消 → 付款 `PAID`、訂單仍是 `CANCELLED`、明細是 `訂單已取消但收到付款，請人工處理（退款）`；`AC-29` 綠界回 403、連線逾時、回應看不懂 → 三句訊息、資料不變；`AC-30` 我們 `PAID` + 未付款 → `綠界查無這筆付款，請到綠界後台確認`、資料不變；按「更新」時重新查詢變成未付款 → 不改、回傳這次的結果；兩個請求同時按更新 → 只處理一次；`AC-21` 管理員取消待付款訂單後，用 005 `handleNotify` 送 980 元的真實成功通知 → 付款 `PAID`、訂單 `CANCELLED`、明細是 (2) 那句；不存在的付款 → 404 `找不到這筆付款`；`AC-07` 兩個 action 用 `USER` 呼叫 → 403、沒有呼叫綠界。[AC-07, AC-09, AC-10, AC-21, AC-26..AC-30, R9]
- [ ] **T12 每個後台頁面的權限、冒煙測試** — 只寫測試；要改程式的話代表前面的任務漏了，回報。`tests/e2e/admin-auth.spec.ts`：`AC-07` 對 `/admin`、`/admin/products`、`/admin/products/new`、`/admin/products/{id}`、`/admin/categories`、`/admin/orders`、`/admin/orders/{orderNo}`、`/admin/users`、`/admin/reports` 每一頁：沒登入 → 轉到 `/login?next=/admin`（001 AC-11）；`USER` → HTTP 403、顯示 `沒有權限`（001 AC-06）；`ADMIN` → 200。`tests/e2e/admin-smoke.spec.ts`：`smoke:` 新增分類 → 新增商品（含圖片）→ 前台列表和明細看得到；客人下單、測試資料改成已付款 → 後台出貨 → 客人的訂單頁顯示已出貨；報表頁、摘要頁打得開。做完 `npm run build`，看輸出確認每個 `/admin` 頁面都是動態的、沒有 blocking-route 錯誤；`npm run e2e` 全部綠。[AC-07]
- [ ] **T13 上線前的實測（手動，`/next-task` 不做）** — 你自己做，結果寫進下面的驗收紀錄：
  1. `npm run build && npm run start`（`IMAGE_STORE=local`）：上傳剛好 2,097,152 位元組的 png → 成功；用 `curl` 帶 ADMIN 的 cookie 直接送 2.2 MB 的 action 請求 → Next 回 413、資料沒變（plan §3.7.1）。
  2. 林店長的 iPhone 在後台選相簿裡的照片（HEIC）上傳 → 成功、圖片方向正確（plan §3.5.4、§5）。失敗的話記下訊息，先回報，不要自己改規格。
  3. Vercel：建 preview、production 兩個 Blob public store（區域跟 Function 一致，T-Q2），查那個區域的 Blob 價格；設 `IMAGE_STORE=blob`、`BLOB_PUBLIC_HOST`；preview 上傳一張圖，前台看得到（`next/image` 走得通）。
  4. preview 實測分類快取（T-Q6、plan §3.8.3）：改分類名稱，接著隔 1、5、10 分鐘用新的無痕視窗各看幾次 `/products` 和 `/api/categories`，記下有沒有看到舊名稱。看到的話開新任務改 `cacheLife` 或拿掉分類快取（002 的技術決定）。
  5. `docs/deploy.md` 補 Blob 的設定步驟、區域、價格，把 B2 改成已處理。
  [R3, R2c, 002 R5, 002 R6]
- [ ] **T14 安全審查** — 用 `security-reviewer` 審 `app/admin/**`、`lib/admin/**`、`lib/services/admin-*.ts`、`lib/images/**`、`lib/ecpay/warnings.ts`、`next.config.ts`（S1 每一頁和每一個 action 都有權限檢查、沒有 inline `'use server'`；S3 zod 只列允許的欄位，`stock`、`status`、金額、`userId` 不從表單收；S8 `$queryRaw` 都是標籤樣板；S9 錯誤訊息不洩漏；S10 上傳看檔案內容、檔名由伺服器產生、`remotePatterns` 寫完整主機名；S12 log 沒有會員個資；`bodySizeLimit` 只放寬到 `'2100kb'`）。發現的問題列成新任務，不在這個任務裡改。[全部]

## 交給其他規格的事（不在這份清單做）
- **005 T14**：`queryTrade`、`applyQueryResult` 的回傳要分得出 plan §3.4.5 的結果種類。要不要把這個介面寫進 005 tasks T14 的說明，由你決定（這份清單不改 005 的 tasks）。
- **002**：plan §5 的「Vercel 上的 `'use cache'`」依 T13 第 4 點的結果處理；`ProductCard`、明細頁的 `next/image` 不用改（`remotePatterns` 在 T6 加）。
- **部署**：`docs/deploy.md` 在 T13 更新。

## 驗收紀錄
- （`/acceptance 006-admin` 的結果、需要手動驗收的 AC 怎麼驗的、T13 的實測結果）

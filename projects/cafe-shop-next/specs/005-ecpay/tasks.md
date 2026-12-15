# 005 綠界金流（測試環境）：工作清單

> 一次做一個任務。做完：跑測試、在任務前打勾、commit（`feat(005-ecpay): T? … [AC-..]`），然後停下來讓人檢查。
> 每個任務都寫對應的 AC；**先寫測試、跑一次看到紅燈，再實作**。紅燈要是「斷言失敗」或「還沒實作」的錯誤，不能只是打錯字的編譯錯誤；回報時貼紅燈那次的失敗訊息。
> **每個任務做完，`npm test`、`npm run test:db`（和這個任務動到的 `npm run e2e`）全部都要是綠的**，不能留到下一個任務修。會讓別的測試失敗的改動，要跟修好它的改動放在同一個任務。
> 標「手動，`/next-task` 不做」的任務由你自己做；`/next-task` 遇到它就跳過，做下一個。
> 做法見 `plan.md`（對應規格 005 v1.3、004 v1.4、006 v1.3，契約 1.6.0）。
> 畫面任務沒有新的 AC 時，Playwright 測試名稱以 `smoke:` 開頭；有 AC 的照 AC 編號開頭。
> 測試的預期值來自規格和綠界官方文件，不能為了通過而改（CLAUDE.md 工作方式 5）。

## 已決定（2026-12-15）
plan §9 的問題都已回答（plan §8）。規格 005、006 升 **v1.3**，004 升 **v1.4**（R14），契約升 **1.6.0**，ADR-001 補註，`docs/security-checklist.md` S5 加例外。

客人看得到的（林店長）：
- **C-Q1** 付款 409 用三句：`這張訂單已經付款`、`這張訂單已取消，請重新下單`、`已超過付款期限，訂單已取消，請重新下單`（規格 R10、AC-10、AC-11）。
- **C-Q2** 結果頁照建議（確認中每 3 秒重讀、最多 30 秒；成功；失敗可再付）；契約 `OrderDetail.lastPaymentStatus` 讓客人看得到最新一筆付款的狀態（規格 R11、AC-18）。
- **C-Q3** `ItemName` 每一行 `名稱 規格 x 數量`，`N` 是總項數，第一項名稱截到 100 字（規格 R6、AC-19）。
- **C-Q4** 選 (a)：後台警告也涵蓋「同一張訂單兩筆以上 `PAID`」，人工退款（006 R6、006 AC-08）。006 新增的三句文字（「這張訂單收到 N 筆付款，請人工處理（退款重複的付款）」「查詢結果驗證失敗」「查詢結果的金額跟付款紀錄不同，不能更新」）林店長看過，同意。
- **C-Q5** 結帳頁、訂單頁加一行 LINE／Facebook 提示，不偵測 App（規格 R12、AC-22）。
- **C-Q6** 林店長：「我這週去申請綠界正式商店。申請下來之前，正式網站不開放結帳，首頁掛『線上購物即將開放』。」005 這一版只做測試環境，切換正式環境之後另開規格版本（005 R15、AC-20；004 R14、AC-20，兩份互相指到對方）。
- **C-Q7** `RtnCode = 10300066` 維持 `PENDING`，客人看到「付款確認中」，店長到後台查詢（規格 R3a、AC-13）。

技術的（接案工程師）：
- **T-Q1** 「已處理過」= `PAID`，或 `FAILED` 而這次不是真實的成功；`FAILED` 收到真實成功 → `PAID`（規格 R3、AC-12）。
- **T-Q2** 通知的回應：重複欄位、`MerchantID` 不符 → `0|CheckMacValue Error`；格式錯 → `0|Format Error`；找不到 → `0|Payment Not Found`；系統錯誤 → 500 `0|Error`（規格「通知的回應」表、AC-14、AC-15）。
- **T-Q3** 契約補建立付款表單的 404、notify 的 500（契約 1.6.0）。
- **T-Q4** 開發用模擬付款 = `npm run ecpay:notify` 指令，只能打本機（規格 R14、AC-21）。
- **T-Q5** `result` 要驗檢查碼，不符轉 `/orders`（規格 §3 第 4 步、AC-17）。
- **T-Q6** (1) 「照查詢結果更新」寫進 006 規格（006 R9、AC-09、AC-10）；(2) 查詢的回應格式由 T16 收集、T17 確定；(3) notify 不呼叫查詢 API。
- **T-Q7** (c) preview 不接綠界的通知。
- **T-Q8** 測試可以寫死綠界公開的測試金鑰，只限 `tests/`，檔案開頭註明。
- **T-Q9** 時區推定台灣時間，T16 確認；`orders.paid_at` 用 `PaymentDate`（規格 R4）。
- **T-Q10** `ItemName` 用 UTF-8 位元組算 400（規格 R6）。
- **T-Q11** `MerchantTradeNo` 用台北時間、4 碼數字（規格 R1）。
- **T-Q12** `UnionPay=2`，不顯示銀聯（規格 R13）。
- **T-Q13** 接案工程師寫信問綠界客服付款頁的時間限制；回覆前照 R5 人工處理；ADR-001 已註明前提還沒有官方依據。**不擋任何任務**。
- **T-Q14** 產生付款表單時 `FOR UPDATE` 鎖訂單。

工作方式（2026-12-15）：
- 每個任務做完全部測試都要綠：契約加 `lastPaymentStatus` 和 `getOrder` 等補欄位放在同一個任務（T2）。
- 接綠界測試環境、開 tunnel 是你自己做（T16，排在安全審查之後）；用它的結果改程式的部分是 T17。

還沒定、不擋 005：綠界客服的回覆（T-Q13）。客戶確認截圖（`specs/005-ecpay/客戶確認/`）之後補。

## 任務

- [x] **T1 檢查碼：官方範例先紅燈** — 只動 `lib/ecpay/checkmac.ts`（新）和 `tests/unit/ecpay-checkmac.test.ts`（新）。
  1. 先建 `lib/ecpay/checkmac.ts`，三個函式 `ecpayUrlEncode`、`computeCheckMacValue`、`verifyCheckMacValue` 的簽名都寫好，內容一律 `throw new Error('not implemented')`。
  2. 寫測試（檔案開頭註明「HashKey/HashIV 是綠界文件公開範例，不是本專案的密鑰」）：
     - `it('AC-01 官方檢查碼範例', …)`：參數照抄 https://developers.ecpay.com.tw/2902/ 的範例（plan §3.2 的表），預期 `6C51C9E6888DE861FD62FB1DD17029FC742634498FD813DC43D4243B5685B840`。
     - `AC-01` 的中間步驟：從 `/2902/` 頁面**逐字複製**排序後、加上 HashKey/HashIV、URL encode 後、轉小寫後的字串，各一個斷言（需要的話把排序、編碼拆成匯出的小函式來測，一樣先 `not implemented`）。
     - `R2 URLEncode 轉換表`：https://developers.ecpay.com.tw/2904/ 表上每個字元一個斷言，預期值抄「.NET URLEncode 結果」那一欄（`-`、`_`、`.`、`!`、`*`、`(`、`)` 不編碼；空白 → `+`；`~` → `%7e`；`'` → `%27`…）。
     - `R2`：欄位順序打亂結果相同；改一個字元結果不同；`CheckMacValue` 本身不參與計算；空字串欄位有參與計算；把產生訂單、付款通知、查詢訂單會用到的欄位名稱用「分大小寫」和「不分大小寫」各排一次，結果相同；`verifyCheckMacValue` 小寫的值也驗得過、不是 64 個十六進位字元 → false、長度不同 → false。
  3. 跑 `npm test -- tests/unit/ecpay-checkmac.test.ts`，**確認全部是紅燈**（`not implemented`），把失敗訊息留著回報。
  4. 再實作（plan §3.1：`encodeURIComponent` 後換 `%20`→`+`、`~`→`%7e`、`'`→`%27`，轉小寫，SHA256，轉大寫；不分大小寫排序；`timingSafeEqual`），跑到全綠，再跑一次 `npm test` 全部。**AC-01 的預期值不能改**；算不出來就停下來回報（可能是演算法理解錯或文件有變）。
  [AC-01, R2]
- [x] **T2 契約 1.6.0 與訂單明細的 `lastPaymentStatus`（同一個任務）** — 契約改型別會讓 004 的 `OrderDetail` 少欄位，所以型別、service、測試在這個任務一起完成，做完 004 的測試要全綠。
  1. 先寫測試：`tests/integration/orders-get.test.ts` 加 `R11` 沒有付款 → `lastPaymentStatus = null`；兩筆付款（先 `FAILED`、後 `PENDING`）→ `PENDING`；`orders-create.test.ts`、`orders-cancel.test.ts` 回傳的 `OrderDetail` 有 `lastPaymentStatus`（剛下單是 `null`）。跑一次看到紅燈。
  2. `npm run contract:types` 重新產生 `lib/contract/openapi.d.ts`（契約 1.6.0；順便確認 YAML 格式沒壞）；`lib/types.ts` 的 `OrderDetail` 帶出 `lastPaymentStatus`。
  3. `lib/services/orders.ts` 的 `getOrder`、`createOrder`、`cancelByCustomer` 補 `lastPaymentStatus`（最新一筆，`createdAt desc, id desc`；沒有 → `null`）；客人的 `payments`、`warning` 還是 `null`。
  4. `npx tsc --noEmit`、`npm test`、`npm run test:db` 全綠（`expectContract` 用 1.6.0 驗，004 的每個整合測試都要過）；`npm run contract:check` 在 commit 後要過。
  [R11]
- [x] **T3 設定、訊息、測試工具** — `lib/ecpay/config.ts`（plan §2；`isEcpayStage`）；`lib/ecpay/messages.ts`（規格錯誤訊息表、R11 四句、R12 提示、503）；`tests/helpers/ecpay.ts`（`TEST_ECPAY`、`signedNotify`、`signedBody`、`toFormBody`；檔案開頭註明公開測試金鑰）；`tests/integration/setup.ts` 設綠界測試商店的環境變數；`.env.example` 補 `ECPAY_QUERY_URL`、`PUBLIC_BASE_URL` 的 Quick Tunnel 說明（plan §5.2）。先寫 `tests/unit/ecpay-config.test.ts`：缺任何一個環境變數 → 丟錯，錯誤訊息有變數名稱、**沒有值**；`isEcpayStage` 對 `payment-stage.ecpay.com.tw` → true、`payment.ecpay.com.tw` → false；`tests/unit/ecpay-helpers.test.ts`：`signedNotify()` 產生的欄位 `verifyCheckMacValue` 驗得過（確認測試工具本身沒錯）。[R8, R10]
- [x] **T4 付款編號、ItemName、表單欄位** — `lib/ecpay/trade-no.ts`、`lib/ecpay/item-name.ts`、`lib/ecpay/form.ts`（plan §3.3）。先寫：`tests/unit/ecpay-trade-no.test.ts`（`^CS\d{16}$`；UTC 2026-12-14 15:59:59 → `CS261214235959…`、16:00:00 → `CS261215000000…`；亂數補零到 4 碼）；`tests/unit/ecpay-item-name.test.ts`（`AC-19` 三項超過 400 位元組 → `第一項名稱 等 3 項`；一般 → `名稱 規格 x 數量` 用 `#` 串；剛好 400 位元組不改、401 改；中文一字 3 位元組；名稱含 `#` → `＃`、`<`、`>` 拿掉；第一項名稱 150 字截到 100 字、不切壞 emoji）；`tests/unit/ecpay-form.test.ts`（欄位齊全、`PaymentType=aio`、`ChoosePayment=Credit`、`UnionPay=2`、`EncryptType=1`、`MerchantTradeDate` 是台北時間 `yyyy/MM/dd HH:mm:ss`、`ReturnURL` 和 `OrderResultURL` 不同、沒有 `NeedExtraPaidInfo`、`CheckMacValue` 用 `verifyCheckMacValue` 驗得過）。[AC-19, R1, R6, R13]
- [x] **T5 通知解析、警告、結帳開關（純函式）** — `lib/ecpay/notify.ts`（`parseFormBody`、`notifyFields`、`parsePaymentDate`、回應字串常數）、`lib/ecpay/warnings.ts`（`paymentWarnings`）、`lib/ecpay/checkout-gate.ts`（`isCheckoutOpen`、`assertCheckoutOpen`）。這個任務只寫函式，還不接到 route。先寫：`tests/unit/ecpay-notify.test.ts`（同一個欄位名稱出現兩次 → 拒絕；`+` 和 `%20` 都解成空白；`TradeAmt=abc` → 格式錯；`MerchantTradeNo` 不是 `^CS\d{16}$` → 格式錯；沒有 `SimulatePaid` 當 `0`；`PaymentDate` `2026/12/15 00:30:00` → UTC `2026-12-14T16:30:00Z`；格式不對 → `null`；回應字串跟規格的表一字不差）；`tests/unit/payment-warnings.test.ts`（`006 AC-08` 兩筆 `PAID` → `這張訂單收到 2 筆付款，請人工處理（退款重複的付款）`；已取消 + `PAID` → `訂單已取消但收到付款，請人工處理（退款）`；兩種都成立 → 兩句；一筆 `PAID` 的正常訂單 → 沒有）；`tests/unit/checkout-gate.test.ts`（`AC-20` production + 測試網址 → 關；production + 正式網址 → 開；preview、沒有 `VERCEL_ENV` → 開；`assertCheckoutOpen` 關閉時丟 503 `線上購物即將開放`）。[R3, R4, R15, 006 R6]
- [x] **T6 產生付款表單** — `createPayment`（plan §3.3：鎖訂單 `FOR UPDATE` → 狀態 → 逾時當場取消、**409 在交易外丟** → 新增付款 → 組欄位；撞號在交易外重試 3 次）、`app/api/orders/[orderNo]/payments/ecpay/route.ts`（`requireUser` → `assertCheckoutOpen` → `orderNoParam`，格式錯 → 404）。先寫 `tests/integration/payment-create.test.ts`：`AC-09` 兩次 → 兩筆、編號不同，`fields.CheckMacValue` 驗得過，`TotalAmount` = 訂單總額，`action` = `ECPAY_CASHIER_URL`；`AC-10` `PAID`／`SHIPPED`／`COMPLETED` → 409 `這張訂單已經付款`、`CANCELLED` → 409 `這張訂單已取消，請重新下單`，沒有新增付款；`AC-11` 31 分鐘 → 409 `已超過付款期限，訂單已取消，請重新下單`、沒有新增付款、訂單 `CANCELLED`、原因 `付款逾時，系統自動取消`、**庫存真的加回**；剛好 30 分鐘 → 200；`AC-16` 別人的、不存在、格式不對 → 404 `找不到這張訂單`；401；cookie 沒帶本站 Origin → 403；`AC-20` `VERCEL_ENV=production` + 測試網址 → 503 `線上購物即將開放`、沒有新增付款（測完還原環境變數）；撞號兩次後成功；`expectContract`。[AC-09..AC-11, AC-16, AC-20, R7, R10]
- [x] **T7 付款通知：檢查（還不改狀態）** — `handleNotify` 的第 1～7 步（plan §4.1）和 `app/api/payments/ecpay/notify/route.ts`（不用 `requireUser`、不用 `handle()`；純文字回應；未預期錯誤 → 500 `0|Error`）。第 8 步先接一個只回 `1|OK`、不改資料的 `applyPaymentResult`（T8 做）；這個任務的測試不測第 8 步的結果，所以做完一樣全綠。先寫 `tests/integration/payment-notify.test.ts` 的檢查部分：`AC-03` 改 `TradeAmt` 不重算 → `0|CheckMacValue Error`，付款、訂單、`raw_notify` 都沒變；沒有 `CheckMacValue`、body 不是表單 → 同一句；`AC-14` 別的 `MerchantID`（用測試金鑰簽）、同一個欄位名稱兩次 → `0|CheckMacValue Error`；`TradeAmt=abc`（簽好的）→ `0|Format Error`；`AC-15` 不存在的編號 → `0|Payment Not Found`；`AC-05` 金額不同（重簽）→ `0|Amount Error`、狀態不變；service 丟錯 → HTTP 500、`0|Error`；所有回應的 `Content-Type` 是 `text/plain`、內容沒有多餘的空白或換行；檢查碼錯的那幾個，用 spy 確認**沒有查資料庫**。[AC-03, AC-05, AC-14, AC-15]
- [x] **T8 付款通知：處理結果** — `applyPaymentResult(tx, payment, result, now)`（plan §4.2、§4.3：成功、模擬、`10300066`、失敗四種條件式更新；訂單 `PENDING_PAYMENT` 才改 `PAID`，`paidAt` = `PaymentDate`；R5 `console.warn`；commit 之後才回 `1|OK`）。先在 `payment-notify.test.ts` 加：`AC-02` 成功 → `1|OK`、付款 `PAID`、`ecpayTradeNo`、`rtnCode`、`raw_notify`、訂單 `PAID`、`paidAt` = `PaymentDate` 換成 UTC；`AC-04` 同一筆送兩次 → 都 `1|OK`、只處理一次（`updatedAt` 沒變）；訂單 `SHIPPED` 再送一次 → 還是 `SHIPPED`；`AC-06` 模擬 → `simulatePaid = true`、`PENDING`、訂單不變；之後真的成功 → `PAID`；`AC-07` `10100248` → `FAILED`、訂單待付款；之後 `POST …/payments/ecpay` 200（新的一筆）；`AC-08` 訂單已取消 → 付款 `PAID`、訂單 `CANCELLED`、有 `console.warn`；`AC-12` `FAILED` → 真的成功 → `PAID`、訂單 `PAID`；`FAILED` → 模擬 → 不變；`AC-13` `10300066` → `PENDING`、`rtnCode = 10300066`、訂單待付款；之後成功 → `PAID`。[AC-02, AC-04, AC-06..AC-08, AC-12, AC-13]
- [x] **T9 並行：通知重複、跟排程同時** — 只寫測試，不應該需要改程式（要改的話代表 T6／T8 有問題，回報）。`tests/integration/payment-concurrency.test.ts`：`AC-04` 同一筆成功通知同時送兩次（`Promise.all`）→ 都 `1|OK`、訂單只改一次；成功通知和逾時取消同時 → 要嘛訂單 `PAID`、要嘛 `CANCELLED` + 付款 `PAID`（R5），庫存只加回一次；產生付款表單和逾時取消同時 → 沒有「新付款指向已取消訂單」。先確認測試的連線池夠大。測試會直接綠燈：照 002 tasks.md 開頭的做法，暫時把 T8 付款更新的 `status` 條件拿掉，確認同時送兩次的測試會失敗，再改回來，回報時註明。[AC-04, R4, R5]
- [x] **T10 瀏覽器回來（result）** — `resolveResultRedirect`、`app/api/payments/ecpay/result/route.ts`（plan §3.4；不用登入；目的地只用資料庫的 `orderNo`）。先寫 `tests/integration/payment-result.test.ts`：`AC-17` 正確 → 302 `/orders/{orderNo}/result`；檢查碼錯、找不到、重複欄位、body 不是表單 → 302 `/orders`；付款和訂單都沒變。[AC-17]
- [x] **T11 正式網站不開放結帳（004 R14、005 R15）** — `app/api/orders/route.ts`（POST）在 `requireUser` 之後、讀 body 之前呼叫 `assertCheckoutOpen()`；`app/page.tsx` 首頁、`CartView`、`app/checkout/page.tsx`、訂單明細的「前往付款」照 plan §3.6 處理。寫之前先查 `node_modules/next/dist/docs/`（`cacheComponents` 下頁面讀環境變數怎麼不被 build 時固定）。先寫：`tests/integration/orders-create.test.ts` 加 `004 AC-20`（`VERCEL_ENV=production` + 測試網址 → 503 `線上購物即將開放`，沒有訂單、庫存不變、購物車不變，`expectContract`；測完把環境變數還原）。畫面用手動驗：`npm run build` 後 `VERCEL_ENV=production npm run start`，首頁有 `線上購物即將開放`、購物車沒有「前往結帳」、`/checkout` 只有這句；平常的 `npm run dev` 沒有這句。驗收紀錄寫怎麼驗的。[AC-20, 004 AC-20, R15, 004 R14]
- [x] **T12 畫面：前往付款、結果頁、提示** — `components/orders/start-payment.ts`（真的付款：建隱藏表單 submit；失敗轉明細頁並帶訊息）、`components/orders/PayButton.tsx`、訂單明細頁的「前往付款」、`app/orders/[orderNo]/result/page.tsx` + `components/orders/PaymentResult.tsx`（plan §3.4 的表；確認中每 3 秒 `GET /api/orders/{orderNo}`、最多 10 次）、`CheckoutForm` 和 `PayButton` 下方的 LINE 提示。寫之前先查 `node_modules/next/dist/docs/`。先寫 `tests/e2e/payment.spec.ts`：`AC-22` 結帳頁和待付款的明細頁有 `如果在 LINE 或 Facebook 裡開啟，請改用 Safari 或 Chrome 付款`；`AC-18` 結果頁：確認中 → 測試用 `signedNotify` 打 notify → 變 `付款成功`；最新一筆 `FAILED` → `付款沒有成功，可以再付一次` 和「前往付款」；明細頁按「前往付款」→ 攔截送往 `payment-stage.ecpay.com.tw` 的 POST（`page.route`），欄位有 `CheckMacValue`。`tests/e2e/orders.spec.ts` 加 004 的 `AC-19`（結帳按「前往付款」→ 攔截到送往綠界的表單，`TotalAmount` 對），把 004 先做的 `smoke:` 版本換掉。做完跑 `npm run build`、`npm run e2e` 全部。[AC-18, AC-22, 004 AC-19]
- [x] **T13 開發用模擬付款通知指令** — `scripts/ecpay-notify.ts`、`package.json` 加 `ecpay:notify`（plan §5.2 方式 A：`--fail`、`--pending`、`--simulate`、`--amount`、`--bad-mac`）。檢查抽成純函式 `checkNotifyTarget(url, merchantId)`。先寫 `tests/unit/ecpay-notify-script.test.ts`：`AC-21` `https://example.com/...` → 拒絕；`http://localhost:3000` + 商店代號不是 `3002607` → 拒絕；`http://localhost:3000`、`http://127.0.0.1:3000` + `3002607` → 允許。手動：本機下一張單、付款到綠界測試頁、回到結果頁「確認中」→ 跑指令 → 變「付款成功」，驗收紀錄寫結果。[AC-21, R14]
- [x] **T14 向綠界查詢、照查詢結果更新（service）** — `queryTrade(merchantTradeNo, now, deps)`、`applyQueryResult(paymentId, now, deps)`（plan §3.5；`fetch` 用注入的；`TimeStamp` Unix 秒；回應先試表單格式、再試 JSON；驗檢查碼；`TradeStatus=1` 才用 `applyPaymentResult`）。畫面在 006。先寫 `tests/integration/payment-query.test.ts`（假的 `fetch`，回應用測試金鑰簽）：`006 AC-09` `PENDING` + `TradeStatus=1`、金額相同 → `PAID`、訂單 `PAID`，再呼叫一次不重複；`FAILED` + `TradeStatus=1` → `PAID`；`006 AC-10` 金額不同 → `查詢結果的金額跟付款紀錄不同，不能更新`、都沒變；檢查碼錯 → `查詢結果驗證失敗`；`TradeStatus=0`、`10200095` → 都沒變；送出去的請求有 `MerchantID`、`MerchantTradeNo`、`TimeStamp`、`CheckMacValue` 且驗得過。[006 AC-09, 006 AC-10, 006 R9]
- [x] **T15 安全審查** — 用 `security-reviewer` 審 `app/api/payments/**`、`app/api/orders/[orderNo]/payments/**`、`app/api/orders/route.ts` 的結帳開關、`lib/ecpay/**`、`lib/services/payment.ts`、`scripts/ecpay-notify.ts`（S5 密鑰與測試金鑰的例外、S7 先驗檢查碼再碰資料庫、重複欄位、金額、防重複、S12 log 沒有 body／HashKey／CheckMacValue、轉址只用資料庫的 `orderNo`、R15 的開關）。發現的問題列成新任務，不在這個任務裡改。[全部]
  - T15 審查出來的問題列成 T18～T23，排在 T16 前面（T16 接真的綠界之前先修）。有 ★ 的要先改規格或請人決定，`/next-task` 遇到 ★ 沒決定就停下來問。
- [ ] **T18 notify、result 限制 body 大小（T15-F1，中）★** — `app/api/payments/ecpay/notify/route.ts:15`、`result/route.ts:14` 直接 `await req.text()`，不用登入就能一直送幾 MB、上萬個欄位的 body，吃掉函式的記憶體和 CPU（碰不到資料庫）。建議在讀 body 之前檢查 `Content-Length`，或串流讀到上限就停（例如 16KB；真的通知只有一、兩 KB）。超過上限時：notify 回 `0|CheckMacValue Error`，result 轉 `/orders`。★ 上限值和這兩種回應要先寫進規格「通知的回應」表和 §3 第 4 步。先寫測試：`payment-notify.test.ts`、`payment-result.test.ts` 各加一個超過上限的 body，用 spy 確認沒有算檢查碼、沒有查資料庫。[S7, AC-14, AC-17]
- [ ] **T19 結帳開關改成「確定是正式環境才開」（T15-F3，低）★** — `lib/ecpay/config.ts:44-49` 的 `isEcpayStage` 在網址沒設或格式錯時回 false，開關就會開著。實際例子：production 的 `ECPAY_CASHIER_URL` 沒設，訂單照建、庫存照扣，到付款才回 500；主機寫成 `payment-stage.ecpay.com.tw.`（結尾多一個點）也一樣開著。建議 production 只有主機剛好是 `payment.ecpay.com.tw`（比對前去掉結尾的點）才開，其他一律關。★ 這樣改會讓 005 R15／004 R14 的條件變嚴，要先改規格。先寫測試：`checkout-gate.test.ts` 加 production + 沒設、不是網址、`payment-stage.ecpay.com.tw.` → 關。[R15, AC-20, 004 R14]
- [ ] **T20 表單解析擋 `__proto__`（T15-F4，低）** — `lib/ecpay/notify.ts:27-31` 的 `parseFormBody` 用 `{}` 收欄位：`a=1&__proto__=x&__proto__=y` 解析後只剩 `a`，重複的 `__proto__` 沒被擋。驗檢查碼和處理用的是同一個物件，目前繞不過檢查碼，是防禦上的缺口。改用 `Object.create(null)`（或 `Map`）。先寫測試：`ecpay-notify.test.ts` 加 `__proto__` 出現兩次 → `null`；`__proto__` 出現一次 → 解析得到這個欄位（或拒絕，二選一寫進測試）。[R3]
- [ ] **T21 result 也核對 `MerchantID`（T15-F5，低）★** — `lib/services/payment.ts:259` 驗完檢查碼就去查資料庫，沒有像 notify 那樣核對 `MerchantID`。只有共用公開測試金鑰的別家商店才簽得出來，而且 result 不改資料，影響很小。建議驗完檢查碼後加上 `params.MerchantID !== config.merchantId → RESULT_FALLBACK`。★ 規格 §3 第 4 步只寫要驗檢查碼，要先補上這一條。先寫測試：`payment-result.test.ts` 加別的 `MerchantID`（用測試金鑰簽）→ 302 `/orders`、沒有查資料庫。[AC-17]
- [ ] **T22 模擬通知指令不跟著轉址（T15-F6，低）** — `scripts/ecpay-notify.ts:117` 的 `fetch` 會跟著 307/308 走，本機 3000 埠如果是別的程式而且轉到外部，簽好的通知會被送出去。加 `redirect: 'manual'`，收到 3xx 就印出來後 exit 1。不需要新的單元測試（`checkNotifyTarget` 不變）；手動驗收：起一個只回 307 的本機伺服器，指令不會跟著轉。[R14, AC-21]
- [ ] **T23 `.env.example` 的測試金鑰（T15-F2，低）★ 請人決定** — `.env.example:13-14`、`docs/deploy.md:162-163` 寫了綠界公開的測試 HashKey／HashIV，違反 S5「`tests/` 以外出現就是問題」。公開的測試金鑰本身不是外洩；風險是有人把 `.env.example` 原樣複製成正式環境的設定（目前有 R15 擋）。二選一：(a) `.env.example` 改成空值，註明去綠界文件 `/2856/` 查；(b) S5 的已知例外補上 `.env.example`、`docs/deploy.md`。不需要測試。[S5]
- [ ] **T16 接綠界測試環境（手動，`/next-task` 不做）** — 你自己做：開 Cloudflare Quick Tunnel、改 `.env` 的 `PUBLIC_BASE_URL`，照 plan §5.2 方式 B 做 7 項驗收。這個任務不改程式，只產出資料和紀錄：
  - 存檔：`tests/fixtures/ecpay/notify-paid.txt`、`notify-simulate.txt`（notify 收到的原始 body）、`query-paid.txt`（查詢回應原文）。
  - 驗收紀錄寫：7 項的結果；綠界重送的間隔；`PaymentDate` 是不是台灣時間（T-Q9）；查詢回應是表單格式還是 JSON；結果頁有沒有讀到登入狀態。
  - 跟文件或 plan 不一樣的地方記下來，不要直接改規格。
  [R2, AC-02, AC-06（在真的綠界上）]
- [ ] **T17 用 T16 的真實資料收尾** — 要等 T16 的檔案和紀錄都有了才做（沒有就停下來回報）。先寫 `tests/unit/ecpay-fixtures.test.ts`：`R2` T16 存的真實通知用測試金鑰驗得過、改一個字元驗不過；`R4` 真實通知的 `PaymentDate` 用 `parsePaymentDate` 解出來跟 T16 紀錄的時間一致。T14 的查詢解析依 T16 確認的格式只留一種，`payment-query.test.ts` 的假回應改用 `query-paid.txt` 的格式。T16 的紀錄如果跟 plan 不一致（例如時區不是台灣時間），先回報，不要自己改。plan §4.3、§3.5 的「推定」「查不到」改成實際結果。[R2, R4, 006 R9]

## 交給其他規格的事（不在這份清單做）
- **006-admin**：訂單明細顯示付款紀錄（含 `rtnCode`、`rtnMsg`、`simulatePaid`）和 `paymentWarnings()` 的警告（006 R6、AC-08）；「向綠界查詢」、「照查詢結果更新」按鈕呼叫 T14 的 `queryTrade`、`applyQueryResult`（006 R9、AC-09、AC-10）。這兩個函式本身不檢查權限，呼叫它們的每一個 Server Action 第一行都要 `requireAdmin`，006 的安全審查要看這一點（T15-Q1）；管理員取消已付款訂單照 004 `cancelOrderTx`。
- **004-orders**：v1.4 的 R14、AC-20 在 T11 做；AC-19 在 T12 補測試；004 tasks.md 的驗收紀錄在 T12 之後更新。
- **部署**：preview、production 設 `ECPAY_*`（測試環境那組）和 `PUBLIC_BASE_URL`；production 上線時確認 R15 生效（首頁有 `線上購物即將開放`、`POST /api/orders` 回 503）。
- **切換綠界正式環境**：林店長申請到正式商店之後，另開 005 的規格版本（plan §5.5），同時拿掉 005 R15 和 004 R14。
- **ADR-001**：綠界客服回覆付款頁的時間限制之後，寫回 ADR-001（T-Q13）。

## 驗收紀錄
- （`/acceptance 005-ecpay` 的結果、需要手動驗收的 AC 怎麼驗的）
- T1 紅燈的失敗訊息：`npm test -- tests/unit/ecpay-checkmac.test.ts` → `Tests 50 failed (50)`，18 組錯誤全部是 `Error: not implemented`（例：`AC-01 官方檢查碼範例` 在 `computeCheckMacValue lib/ecpay/checkmac.ts` 丟出）。實作後 50 passed，AC-01 預期值沒改。
- T2 紅燈的失敗訊息：`npm run test:db -- tests/integration/orders-{get,create,cancel}.test.ts` → `Tests 19 failed | 40 passed (59)`，全部是 `expectContract` 的 `/data must have required property 'lastPaymentStatus'`。實作後 `npm test` 248 passed、`npm run test:db` 284 passed。
- T3 紅燈的失敗訊息：`npx vitest run --project unit tests/unit/ecpay-config.test.ts tests/unit/ecpay-helpers.test.ts` → `Tests 27 failed (27)`，14 個 `Error: not implemented`、13 個 `AssertionError: expected 'not implemented' to contain 'ECPAY_…'`（測缺環境變數的那幾個，接到的是 stub 丟的錯）。實作後 27 passed；`npm test` 275 passed、`npm run test:db` 284 passed。
- T4 紅燈的失敗訊息：`npx vitest run --project unit tests/unit/ecpay-{trade-no,item-name,form}.test.ts` → `Tests 21 failed (21)`，全部是 `Error: not implemented`。實作後 21 passed；`npm test` 296 passed、`npm run test:db` 284 passed。
- T5 紅燈的失敗訊息：`npx vitest run --project unit tests/unit/ecpay-notify.test.ts tests/unit/payment-warnings.test.ts tests/unit/checkout-gate.test.ts` → `Tests 60 failed (60)`，都是 stub 造成的：`Error: not implemented`（含 `toThrow`、`toBeInstanceOf(BizError)` 接到的是 stub 丟的錯），以及回應字串那一個 `AssertionError: expected 'x' to be '1|OK'`（stub 的常數先放 `'x'`）。實作後 60 passed；`npm test` 356 passed、`npm run test:db` 284 passed。
- T6 紅燈的失敗訊息：`npm run test:db -- tests/integration/payment-create.test.ts` → `Tests 17 failed (17)`，16 個 `Error: not implemented`（route 和 `createPayment` 的 stub），1 個 `AssertionError: expected +0 to be 3`（撞號三次：stub 直接丟錯，編號產生器沒被呼叫）。實作後 17 passed；`npm test` 356 passed、`npm run test:db` 301 passed。
- T7 紅燈的失敗訊息：`npm run test:db -- tests/integration/payment-notify.test.ts` → `Tests 10 failed (10)`，全部是 `Error: not implemented`（notify route 的 stub）。實作後 10 passed；`npm test` 356 passed、`npm run test:db` 311 passed。
- T8 紅燈的失敗訊息：`npm run test:db -- tests/integration/payment-notify.test.ts` → `Tests 9 failed | 11 passed (20)`，新加的 10 個裡 9 個是斷言失敗（`applyPaymentResult` 的空殼什麼都不改），例：`AC-02` 的 `expected 'PENDING' to be 'PAID'`、`AC-13` 的 `expected null to be 10300066`。唯一直接綠燈的是「AC-04 訂單已出貨再送一次」：第 ⑥ 步在付款已經是 `PAID` 時就回 `1|OK`，空殼本來就不會改訂單。實作後 20 passed；`npm test` 356 passed、`npm run test:db` 321 passed。
- T9（只寫測試，程式已在 T6／T8 做好）：第一次跑 `npm run test:db -- tests/integration/payment-concurrency.test.ts` 就是 `Tests 6 passed (6)`，沒有改程式。照 002 的做法暫時改錯程式確認測得到：(1) 拿掉 T8 成功那段付款更新的 `status: { in: ['PENDING', 'FAILED'] }` → `AC-04 同時送兩次` 失敗 `AssertionError: expected 1 to be +0`（第二個請求又改了一次付款，走到 R5 的 log）；(2) 另外試拿掉 T6 `createPayment` 的 `FOR UPDATE` → `R4 固定先後` 失敗 `expected 'created' to be an instance of BizError`（訂單取消後還建了付款）。兩處都改回，`git diff lib/` 是空的；`npm test` 356 passed、`npm run test:db` 327 passed。「新付款指向已取消訂單」解讀為「訂單取消之後才建立的付款」；先建付款、之後逾時取消是 R5 的正常情境，不算。
- T11 紅燈的失敗訊息：`npm run test:db -- tests/integration/orders-create.test.ts` → `Tests 2 failed | 33 passed (35)`：`004 AC-20` 是 `HTTP 狀態碼是 200，預期 503`（還沒接開關，訂單照建）；「body 不是 JSON」那個是 `HTTP 狀態碼是 400，預期 503`。`004 R14 preview → 200` 直接綠燈（開關沒擋本來就會過）。實作後 35 passed；`npm test` 356 passed、`npm run test:db` 338 passed；`npx tsc --noEmit`、`npx eslint app components lib` 沒有錯誤。
- T11 `npm run build`：`/`、`/cart`、`/checkout` 都是 `◐ (Partial Prerender)`。開關在 `<Suspense>` 裡、`checkoutOpenAtRequest()` 先 `await connection()` 才讀環境變數，所以不會在 build 時固定。
- T11 畫面：訂單明細還沒有「前往付款」（T12 才做），這個任務只在註解寫明 T12 要用 `checkoutOpenAtRequest()` 擋。首頁目前還是 Next.js 範本，只在最上面加一行橫幅。
- AC-20／004 AC-20 的畫面（T11，**還沒驗**，`/next-task` 沒有權限在背景開伺服器）：`npm run build` 後 `VERCEL_ENV=production npm run start`，看首頁有 `線上購物即將開放`、`/cart`（有商品）沒有「前往結帳」、只有這句、`/checkout` 只有這句；平常的 `npm run dev` 沒有這句。結果：
- T12：程式和測試在 run 7 已經寫好並 commit（`597f5ef`），但當時沒打勾、沒有紅燈／綠燈紀錄。run 8 補驗證：**這次沒有看到紅燈**。要看紅燈得先把畫面程式暫時改回 `597f5ef~1`，這一步用的 `git checkout`／`mv` 被權限擋下，照 CLAUDE.md 沒有換別的方法繞過去。run 7 有沒有跑過紅燈，沒有紀錄可以確認。綠燈：`npx playwright test tests/e2e/payment.spec.ts` → 6 passed；第一次跑 `npm run e2e` → 52 passed、1 failed：004 `AC-02` 出現 `page.goto: Navigation … is interrupted by another navigation to "https://payment-stage.ecpay.com.tw/…"`。這是測試本身的競態：`posted()` 在攔截一開始就 resolve，轉頁還沒完成。修法是先等攔截頁顯示再 `goto`（同檔 `AC-19` 的做法），預期值沒改。修完 `--repeat-each=5` 5 passed，`npm run e2e` 53 passed；`npm test` 356 passed、`npm run test:db` 338 passed；`npm run build` 成功（`/orders/[orderNo]/result` 是 `◐`）；`npx tsc --noEmit`、`npx eslint app components lib tests/e2e` 沒有錯誤。
- T13 紅燈的失敗訊息：`npx vitest run --project unit tests/unit/ecpay-notify-script.test.ts` → `Tests 9 failed (9)`，全部是 `Error: not implemented`（`checkNotifyTarget` 的 stub）。實作後 9 passed；`npm test` 365 passed、`npm run test:db` 338 passed；`npx tsc --noEmit`、`npx eslint scripts` 沒有錯誤。`checkNotifyTarget` 放在 `scripts/ecpay-notify-target.ts`（跟 `prisma/seed-password.ts` 一樣拆出純函式，單元測試 import 時不連資料庫）；指令多一個 `--url`（預設 `http://localhost:3000`），讓檢查真的擋得到東西。指令實際跑過：`--url https://example.com` → `拒絕執行：目標不是本機…`、exit 1、沒有送出；不存在的編號 → `找不到付款編號…`、exit 1。
- T13 的手動流程（**還沒驗**，`/next-task` 不開 dev server）：本機下一張單 → 付款到綠界測試頁 → 回到結果頁「確認中」→ `npm run ecpay:notify -- <付款編號>` → 變「付款成功」。結果：
- T15（審查，不寫測試）：`security-reviewer` 沒有找到高嚴重度問題；中 1（F1 body 大小）、低 5（F2～F6），列成 T18～T23；接手前已對照程式確認 F1、F3、F4、F5、F6 跟原始碼一致。審查確認沒問題的項目：S5 金鑰只從環境變數讀、沒有 `NEXT_PUBLIC_`；S7 notify 先驗檢查碼、`MerchantID`、格式，才碰資料庫，用 `timingSafeEqual` 比對，金額和防重複都是條件式更新；查詢 API 也驗檢查碼；S12 log 沒有 body、金鑰、CheckMacValue；result 轉址只用資料庫的 `orderNo`；付款表單的權限、IDOR 和 Origin 檢查都有；`$queryRaw` 用標籤樣板；R15 開關擺的位置對，不會在 build 時固定；`ecpay:notify` 只能打本機、只能用 3002607。需要人確認：Q1 寫進「交給其他規格的事」的 006；**Q2 T16 要順便確認**：在綠界測試環境按「模擬付款」之後，查詢 API 回的 `TradeStatus` 是多少。如果是 `1`，「照查詢結果更新」會把模擬付款改成 `PAID`，違反 R9，到時列新任務。`npm test` 365 passed、`npm run test:db` 352 passed。
- T16（手動）的 7 項、重送間隔、`PaymentDate` 時區、查詢回應格式、結果頁登入狀態：

# 005 綠界金流（測試環境）：技術計畫

> 對應規格 **v1.4**（004-orders v1.5、006-admin v1.3）。v1.4 的改動（T15 審查後的決定）見 tasks.md「已決定（2026-12-15，T15 審查後的決定）」和本文 §2、§3.4、§3.6、§4.1、§7、§8。規格寫「做什麼」，這份寫「怎麼做」。不可以違反 `specs/constitution.md`。
> API 欄位以 `specs/contracts/openapi.yaml`（**1.6.0**；tasks T19 只改 503 的描述，升 1.6.1）為準（`POST /api/orders/{orderNo}/payments/ecpay`、`POST /api/payments/ecpay/notify`、`POST /api/payments/ecpay/result`；`POST /api/orders` 的 503、`OrderDetail.lastPaymentStatus`）。
> 狀態：**定稿**（2026-12-15）。§9 的問題都已回答，決定見 §8；只剩 T-Q13（綠界付款頁的時間限制）等綠界客服回覆，不擋實作。
> 綠界的規則全部來自綠界官方技術文件（2026-12-15 查閱，網址見 §10）。文件頁面**沒有標示更新日期**，上線前要再核對一次。

## 1. 做法摘要
付款紀錄已經有資料表（`payments`，init migration），**不用新的 migration**。客人按「前往付款」時，後端在一個交易裡鎖住訂單、檢查狀態和 30 分鐘期限、新增一筆 `payments`（新的 `MerchantTradeNo`），回傳簽好檢查碼的表單欄位，前端用隱藏表單 POST 到綠界（§3.3）。
檢查碼是一個**純函式**（`lib/ecpay/checkmac.ts`），**先寫測試、再寫程式**：第一個測試就是綠界官方文件的範例，結果要跟 AC-01 一模一樣（§3.1、§3.2）。
付款通知（notify）是**任何人都能打**的公開 API：**在碰資料庫之前**先驗檢查碼，接著核對商店代號、找付款紀錄、判斷是否處理過、核對金額，最後在**一個交易**裡用條件式更新改付款和訂單。同一筆通知送兩次（綠界重送、網路重送、同時到達）靠「狀態還能被改才改」的條件式更新，只會處理一次（§4）。後台「照查詢結果更新」（006 R9）用**同一個函式**（§3.5）。
瀏覽器回來的 `result` 驗檢查碼後只轉址、不改資料；結果頁看訂單狀態和最新一筆付款的狀態（R11、§3.4）。
綠界打不到 `localhost`：單元、整合測試**不連綠界**（自己簽通知）；本機用「開發用模擬通知指令」或 Cloudflare Quick Tunnel；preview 不接綠界的通知（§5.4）；正式網站在確定接上綠界正式環境之前**不開放結帳**（R15、§3.6）。

## 2. 檔案
| 層 | 檔案 | 做什麼 |
| -- | ---- | ------ |
| 資料庫 | 不新增 migration | `payments`（`merchant_trade_no` unique、`amount`、`status`、`ecpay_trade_no`、`rtn_code`、`rtn_msg`、`payment_type`、`payment_date`、`simulate_paid`、`raw_notify`、`notified_at`）在 `20261214182312_init` 就有了 |
| 契約 | `lib/contract/openapi.d.ts` | 契約 1.6.0 之後重新產生：`npm run contract:types` |
| 檢查碼 | `lib/ecpay/checkmac.ts` | 純函式：`ecpayUrlEncode(s)`、`computeCheckMacValue(params, hashKey, hashIV)`、`verifyCheckMacValue(params, hashKey, hashIV)`（§3.1）。不讀環境變數，金鑰由呼叫端傳入，測試才能用官方範例的金鑰 |
| 設定 | `lib/ecpay/config.ts` | `getEcpayConfig()`：讀 `ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV`、`ECPAY_CASHIER_URL`、`ECPAY_QUERY_URL`（新的）、`PUBLIC_BASE_URL`；缺任何一個就丟一般 Error（500、log 寫哪個沒設，不印值）。不用 `NEXT_PUBLIC_` 開頭（constitution §4、R8）。`isEcpayProduction({ cashierUrl, merchantId })`（v1.4，取代原本的 `isEcpayStage`）：確定接的是綠界正式環境才回 true（R15、§3.6）；測試商店代號常數 `ECPAY_TEST_MERCHANT_ID = '3002607'` |
| 結帳開關 | `lib/ecpay/checkout-gate.ts` | `isCheckoutOpen(env)`：`VERCEL_ENV === 'production'` 而且**不是確定接上**綠界正式環境 → `false`；其他 → `true`（R15、§3.6）。純函式，環境變數由呼叫端傳入。`assertCheckoutOpen()`：讀 `process.env` 呼叫上面那個，關閉時丟 `BizError(503, 線上購物即將開放)`，給兩支 route 在讀 body 之前呼叫 |
| 付款編號 | `lib/ecpay/trade-no.ts` | `newMerchantTradeNo(now, rand)`：`CS` + 台北時間 `yyMMddHHmmss` + `crypto.randomInt` 4 碼數字（R1）；時區算法沿用 `lib/orders/time.ts` |
| 商品名稱 | `lib/ecpay/item-name.ts` | `buildItemName(items)`（R6、§3.3） |
| 表單欄位 | `lib/ecpay/form.ts` | `buildCheckoutFields(...)`：組出送綠界的欄位並加上 `CheckMacValue`（§3.3） |
| 讀 body | `lib/ecpay/body.ts`（新，v1.4） | `ECPAY_BODY_LIMIT = 16384`；`readBodyLimited(req, limit)`：`Content-Length` 超過上限就不讀（取消串流）回 `null`；沒寫或寫小了就邊讀邊算位元組，超過就停、回 `null`；沒超過才用 UTF-8 解成字串（規格 R3 ①、§3 第 4 步；T18） |
| 通知解析 | `lib/ecpay/notify.ts` | 純函式：`parseFormBody(text)`（拒絕重複的欄位名稱；用 `Object.create(null)` 收欄位，`__proto__` 跟一般欄位一樣，出現兩次 → `null`，T20）、`notifyFields`（zod）、`parsePaymentDate(s)`（台灣時間 → `Date`）；回應字串常數 `NOTIFY_OK`、`NOTIFY_MAC_ERROR`、`NOTIFY_FORMAT_ERROR`、`NOTIFY_NOT_FOUND`、`NOTIFY_AMOUNT_ERROR`、`NOTIFY_SYSTEM_ERROR`（規格「通知的回應」表） |
| 訊息 | `lib/ecpay/messages.ts` | `PAYMENT_MESSAGES`：規格錯誤訊息表的 409 三句、503 `線上購物即將開放`、結果頁四句（R11）、LINE 提示（R12）；`找不到這張訂單` 引用 `ORDER_MESSAGES` |
| 型別 | `lib/types.ts` | `OrderDetail` 補 `lastPaymentStatus`（從 `lib/contract/openapi.d.ts` 取）；`CreatePaymentResult` |
| service | `lib/services/payment.ts` | `createPayment(userId, orderNo, now)`（§3.3）、`handleNotify(bodyText, now)`（§4）、`applyPaymentResult(tx, payment, result, now)`（notify 和 006 共用，§4.2）、`resolveResultRedirect(bodyText)`（§3.4）、`queryTrade(merchantTradeNo, now)`、`applyQueryResult(paymentId, now)`（給 006 用，§3.5）。檔名跟 `docs/security-checklist.md` S7 一致 |
| service | `lib/services/orders.ts` | `getOrder`、`createOrder`、`cancelByCustomer` 回傳的 `OrderDetail` 補 `lastPaymentStatus`（最新一筆付款，`createdAt desc, id desc`） |
| API | `app/api/orders/[orderNo]/payments/ecpay/route.ts`（POST） | `requireUser(req)` → 結帳開關（503）→ `orderNoParam`（格式錯 → 404）→ `createPayment` → `ok({ action, fields })`，包在 `handle()` |
| API | `app/api/orders/route.ts`（POST） | `requireUser` 之後、讀 body 之前呼叫 `assertCheckoutOpen()`（503） |
| API | `app/api/payments/ecpay/notify/route.ts`（POST） | **不用** `requireUser`、**不用** `handle()`（回應是純文字，不是 `AppResponse`）：`readBodyLimited(req, ECPAY_BODY_LIMIT)`（超過上限 → `0|CheckMacValue Error`，不呼叫 `handleNotify`，T18）→ `handleNotify` → `new Response(字串, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })`（§4） |
| API | `app/api/payments/ecpay/result/route.ts`（POST） | 不用登入：`readBodyLimited(req, ECPAY_BODY_LIMIT)`（超過上限 → 302 `/orders`，不呼叫 `resolveResultRedirect`，T18）→ `resolveResultRedirect` → 302（§3.4） |
| 頁面 | `app/orders/[orderNo]/result/page.tsx`、`components/orders/PaymentResult.tsx`（client） | 付款結果頁（R11、§3.4） |
| 頁面 | `components/orders/start-payment.ts` | 換成真的付款：`POST /api/orders/{orderNo}/payments/ecpay` → 建隱藏表單（欄位原封不動）→ `form.submit()`；失敗（網路、404、409、503）轉到訂單明細頁並帶訊息（004 plan §3.8） |
| 頁面 | `app/orders/[orderNo]/page.tsx`、`components/orders/PayButton.tsx`（新） | 待付款訂單顯示「前往付款」和 LINE 提示（R12）；結帳關閉時不顯示（R15）；顯示 `startPayment` 帶回來的錯誤訊息 |
| 頁面 | `components/orders/CheckoutForm.tsx` | 「前往付款」下方的 LINE 提示（R12） |
| 頁面 | `app/page.tsx`、`components/cart/CartView.tsx`、`app/checkout/page.tsx` | 結帳關閉時：首頁顯示 `線上購物即將開放`；購物車不顯示「前往結帳」、改顯示同一句；結帳頁只顯示這句（R15、§3.6） |
| 開發工具 | `scripts/ecpay-notify.ts`（新）+ `package.json` 的 `ecpay:notify` | 開發用模擬付款通知（R14、§5.2）。**不是 API，不會部署** |
| 環境變數 | `.env.example` | 補 `ECPAY_QUERY_URL`；`PUBLIC_BASE_URL` 的說明補 Quick Tunnel 的用法（§5.2） |
| 測試工具 | `tests/helpers/ecpay.ts`（新） | `TEST_ECPAY`（綠界公開的測試金鑰，開頭註明，T-Q8）、`signedNotify(overrides)`、`signedBody(params)`、`toFormBody(params, { duplicate })` |
| 測試資料 | `tests/fixtures/ecpay/*.txt`（新） | 從綠界測試環境實際收到的通知原文、查詢回應原文（§3.2 第 3 層、§3.5） |

006 的畫面（付款紀錄、警告、「向綠界查詢」、「照查詢結果更新」按鈕）在 006 的 plan 和 tasks 做；005 提供 `queryTrade`、`applyQueryResult` 和警告的判斷函式 `paymentWarnings(order, payments)`（§4.5）。

## 3. 關鍵設計

### 3.1 檢查碼 CheckMacValue（R2、AC-01）

**官方演算法**（`https://developers.ecpay.com.tw/2902/` 檢查碼機制說明，原文步驟）：
1. 將傳遞參數依照第一個英文字母，由 A 到 Z 的順序來排序（遇到第一個英文字母相同時，以第二個英文字母來比較，以此類推），並且以 `&` 方式將所有參數串連。
2. 參數最前面加上 `HashKey`、最後面加上 `HashIV`。
3. 將整串字串進行 URL encode。
4. 轉為小寫。
5. 以 SHA256 加密方式來產生雜湊值。
6. 再轉大寫產生 CheckMacValue。

同一頁：「除了檢查碼[CheckMacValue]，其餘所有傳遞給綠界的參數皆需要加入檢查碼計算」。產生訂單時 `EncryptType` 固定帶 `1`（= SHA256，`/2862/`）。

**URL encode 要跟綠界的「.NET 編碼」一樣**（`https://developers.ecpay.com.tw/2904/` URLEncode 轉換表）。表上跟一般 URL encode 不同的只有這幾個字元：

| 字元 | .NET（綠界要的） |
| ---- | ---- |
| `-` `_` `.` `!` `*` `(` `)` | **不編碼**，保留原字元 |
| 空白 | `+` |
| `~` | `%7e` |
| 其他符號（`@ # $ % ^ & = + ; ? / \ > < `` ` `` [ ] { } : ' " , \|`） | 照一般的 `%XX` |

用 JavaScript 的 `encodeURIComponent` 時：它本來就不編碼 `- _ . ! ~ * ' ( )`，所以要**另外**把 `%20` 換成 `+`、`~` 換成 `%7e`、`'` 換成 `%27`，其他剛好一致。整串最後再 `toLowerCase()`（第 4 步）。

**實作重點**：
- `computeCheckMacValue(params, hashKey, hashIV)`：去掉 `CheckMacValue` 之後的**所有**欄位都要算，包含值是空字串的（綠界的通知會送 `CustomField1=` 這種空欄位）。
- **排序**：官方只寫「由 A 到 Z」，**沒有寫大小寫怎麼比**（查不到）。這次會用到的欄位名稱（產生訂單、付款通知、查詢訂單）在「同一個位置」不會出現一大一小，所以分不分大小寫排出來一樣。實作用**不分大小寫**，並加一個測試把實際的欄位名稱用兩種排法比對；以後綠界加了新欄位讓兩種排法不同時，這個測試會先失敗。
- `verifyCheckMacValue`：重算後跟收到的值（轉大寫）用 `crypto.timingSafeEqual` 比；收到的值不是 64 個十六進位字元直接當不符。
- 純函式，不讀環境變數、不碰資料庫：通知 API 在碰資料庫之前就能擋掉假通知（§4.1）。

### 3.2 檢查碼的測試：先寫測試、再寫程式（AC-01）
tasks.md 的 T1：先只寫測試（函式內容是 `throw new Error('not implemented')`），跑一次確認**紅燈**，再寫程式讓它變綠。測試的預期值不能為了通過而改（CLAUDE.md 工作方式 5）。

**第 1 層：官方範例**（`tests/unit/ecpay-checkmac.test.ts`，`it('AC-01 官方檢查碼範例', …)`）。資料照抄 `/2902/` 的範例：

| 參數 | 值 |
| ---- | ---- |
| `TradeDesc` | `促銷方案` |
| `PaymentType` | `aio` |
| `MerchantTradeDate` | `2023/03/12 15:30:23` |
| `MerchantTradeNo` | `ecpay20230312153023` |
| `MerchantID` | `3002607` |
| `ReturnURL` | `https://www.ecpay.com.tw/receive.php` |
| `ItemName` | `Apple iphone 15` |
| `TotalAmount` | `30000` |
| `ChoosePayment` | `ALL` |
| `EncryptType` | `1` |
| HashKey / HashIV | `pwFHCqoQZGmho4w6` / `EkRm7iFT261dpevs` |

預期：`6C51C9E6888DE861FD62FB1DD17029FC742634498FD813DC43D4243B5685B840`（跟規格 AC-01 一模一樣；官方頁面第 5 步的小寫雜湊值也對得上）。
- 官方頁面還列出每一步的中間字串（排序後、加上 HashKey/HashIV、URL encode 後、轉小寫後）。寫測試時**從頁面逐字複製**進測試，各一個斷言：最後的雜湊值錯的時候，看得出是哪一步錯。
- 這個範例裡有空白、`/`、`:`、中文，涵蓋了最常出錯的編碼。
- 寫 plan 時沒有在本機先算過（執行指令沒有被允許），T1 是第一次驗證。

**第 2 層：轉換表**（同一個檔案，名稱用 `R2 …`）：`ecpayUrlEncode` 對 `/2904/` 表上的每一個字元各一個斷言，預期值抄轉換表的「.NET URLEncode 結果」那一欄。官方沒有給這些字元放進整串之後的雜湊值，**不自己算一個當預期值**（那等於拿自己的程式測自己）。

**第 3 層：綠界測試環境的真實資料**（`tests/fixtures/ecpay/`）：T16（手動，你自己做）用 Quick Tunnel（§5.2）真的付一次款、按一次「模擬付款」，把 notify 收到的**原始 body** 存成檔案；T17 寫測試：`verifyCheckMacValue` 要回 true，改一個字元要回 false。這些檔案只有測試商店 3002607 的資料、沒有個資；卡號只用官方測試卡。

**其他單元測試**：欄位順序打亂結果相同；少一個欄位、改一個字元結果不同；`CheckMacValue` 本身不參與計算；空字串欄位有參與計算；收到的值是小寫也驗得過；不是 64 個十六進位字元 → false。

測試寫死官方範例的 HashKey / HashIV：**已決定允許，只限 `tests/`**，檔案開頭註明「綠界文件公開範例，不是本專案的密鑰」；`docs/security-checklist.md` S5 已列為已知例外（T-Q8）。v1.4（T23 (b)）：S5 的已知例外再加 `.env.example`、`docs/deploy.md`、這份 plan.md、`docs/security-checklist.md` 自己，前提是 R15 擋住測試商店，拿掉 R15 時要重看。

### 3.3 產生付款表單（`createPayment`，R1、R6、R7、R10、AC-09～AC-11、AC-16）
```
route：requireUser → isCheckoutOpen 否 → 503（R15）→ orderNoParam 格式錯 → 404
prisma.$transaction(async (tx) => {
  order = 找 orderNo + userId 的訂單；沒有 → 404 找不到這張訂單（constitution §4）
  SELECT id FROM orders WHERE id = ${order.id} FOR UPDATE   // 鎖住這張訂單，跟逾時取消、付款通知排隊（T-Q14）
  重新讀狀態；不是 PENDING_PAYMENT → return { kind: 'notPayable', status }
  isOverdue(createdAt, now) → cancelOrderTx(tx, id, ['PENDING_PAYMENT'], CANCEL_REASONS.timeout, now)
                              return { kind: 'expired' }   // 不在交易裡丟錯！
  payment = 新增 payments（merchantTradeNo = newMerchantTradeNo(now)，amount = order.totalAmount，PENDING）
  return { kind: 'ok', payment, items }
})
交易外：notPayable → 409（PAID／SHIPPED／COMPLETED → 這張訂單已經付款；CANCELLED → 這張訂單已取消，請重新下單）
        expired → 409 已超過付款期限，訂單已取消，請重新下單
        ok → 組表單欄位
```
- **AC-11 的陷阱**：在交易裡 `throw new BizError(409)` 會讓 Prisma rollback 整個交易，**剛剛的取消和加回庫存也會一起消失**。所以交易只回傳結果，409 在交易**外面**丟。整合測試要確認 409 之後訂單真的是 `CANCELLED`、庫存真的加回。
- **`FOR UPDATE`**：不鎖的話，「讀到待付款 → 排程剛好取消 → 我們新增付款」會成立一筆指向已取消訂單的付款。用 `$queryRaw` 標籤樣板寫（security-checklist S8）。
- **編號撞號**：`merchant_trade_no` unique，撞到（`P2002`）就在交易外整段重跑，最多 3 次，跟 004 的 `createOrder` 一樣。
- **金額**：`TotalAmount = order.totalAmount`，從資料庫讀（constitution §3）。這支 API 沒有 body。
- **同一張訂單付兩次**（AC-09）：每次都新增一筆、編號不同。兩筆都付成功的由 006 R6 警告（§4.5）。

**送給綠界的欄位**（`/2862/` 產生訂單、`/2866/` 信用卡一次付清）：

| 欄位 | 值 | 依據 |
| ---- | ---- | ---- |
| `MerchantID` | `ECPAY_MERCHANT_ID` | 必填 |
| `MerchantTradeNo` | `payments.merchant_trade_no`（18 碼；綠界上限 20 碼、不可重複使用） | 必填、R1 |
| `MerchantTradeDate` | 建立時間，台北時間 `yyyy/MM/dd HH:mm:ss` | 必填。文件沒有寫時區，推定台灣時間；T16 用通知的 `PaymentDate` 對照確認（T-Q9） |
| `PaymentType` | `aio` | 必填，固定值 |
| `TotalAmount` | 訂單總額（整數） | 必填，只能整數、新台幣 |
| `TradeDesc` | `轉角咖啡線上商店` | 必填，≤200，「請勿帶入特殊字元」 |
| `ItemName` | `buildItemName(order.items)` | 必填，≤400，多項用 `#` 分隔；超過會被截斷而掉單 |
| `ReturnURL` | `${PUBLIC_BASE_URL}/api/payments/ecpay/notify` | 必填；不能跟 `OrderResultURL` 一樣 |
| `OrderResultURL` | `${PUBLIC_BASE_URL}/api/payments/ecpay/result` | 選填；有設時優先於 `ClientBackURL`；銀聯卡不支援 |
| `ChoosePayment` | `Credit` | 必填；R13 只做信用卡一次付清 |
| `EncryptType` | `1` | 必填，SHA256 |
| `UnionPay` | `2`（不顯示銀聯） | R13、T-Q12 |
| `CheckMacValue` | §3.1 | 必填 |

不帶 `NeedExtraPaidInfo`（預設不回額外資訊），通知裡就不會有卡號相關欄位（security-checklist S12）。不帶 `ClientBackURL`。

**`ItemName`**（R6、AC-19）：
- 每一項 `商品名稱 規格名稱 x 數量`，用 `#` 串起來。名稱裡的 `#` 換成全形 `＃`，`<`、`>` 拿掉（`/2858/`：參數不能有 HTML 標籤）。
- 長度用 **UTF-8 位元組**算（`Buffer.byteLength(s, 'utf8')`）：官方寫 `String(400)` 沒說中文怎麼算，用位元組算最保守，保證不被截斷（T-Q10）。
- 超過 400 位元組 → `第一項名稱 等 N 項`，`N` 是總項數；第一項名稱（`商品名稱 規格名稱`）超過 100 字先截到 100 字（`[...s].slice(0, 100)`，不切壞中文或 emoji）。100 個中文字 = 300 位元組，加上「 等 NN 項」還在 400 以內。
- `/2858/` 列了一串會被綠界 CDN 擋下的字（`echo`、`cmd`、`ping`、`python`…，主要是指令加上符號的組合）。T16 手動驗收試一個含英文的長名稱（§7）。

**前端送出**（`/2862/`：要「透過前端網頁導轉(Submit)」，不要用 iframe）：`startPayment` 建一個 `<form method="post" action={action}>`，每個欄位一個 `<input type="hidden">`，值原封不動，然後 `form.submit()`。**不能**自己先 encode。

### 3.4 瀏覽器回來（`result`）與結果頁（R11、AC-17、AC-18）
- 綠界讓客人的瀏覽器 POST 到 `OrderResultURL`。這一步**不改任何資料**；付款結果只認 notify（`/2862/`）。
- route 先用 `readBodyLimited` 讀 body，超過 16KB → 302 `/orders`，不呼叫 service（規格 §3 第 4 步，T18）。
- `resolveResultRedirect(bodyText)`：解析表單（重複欄位當不符）→ 驗檢查碼 → `MerchantID` 是本店（v1.4，T21）→ 用 `MerchantTradeNo` 找付款紀錄 → 302 到 `/orders/{orderNo}/result`；任何一步不符 → 302 到 `/orders`（T-Q5）。`MerchantID` 不符時**不查資料庫**。目的地**只用資料庫查出來的 `orderNo`** 組，不會變成任意轉址。設定沒填（缺環境變數）也轉 `/orders`，log 記錄。
- 跨站 POST 不會帶 `SameSite=Lax` 的登入 cookie，所以這支不要求登入。302 之後瀏覽器用 GET 打結果頁，Lax cookie 在最上層的 GET 轉頁會送出，結果頁應該讀得到登入狀態。**沒實測**，T16 手動確認。
- **結果頁**（R11）：Server Component 用 `getOrder(userId, orderNo)` 讀（不是自己的 → 404），交給 client 元件 `PaymentResult`：
  | 訂單 | `lastPaymentStatus` | 顯示 |
  | ---- | ---- | ---- |
  | `PAID`／`SHIPPED`／`COMPLETED` | 任何 | `付款成功` |
  | `PENDING_PAYMENT` | `FAILED` | `付款沒有成功，可以再付一次` + 「前往付款」（`PayButton`） |
  | `PENDING_PAYMENT` | `PENDING` 或 `null` | `付款確認中，請稍候`；每 3 秒 `GET /api/orders/{orderNo}`，最多 10 次；還是一樣 → `還沒收到付款結果。如果已經付款，幾分鐘內會更新；也可以稍後到我的訂單查看` |
  | `CANCELLED` | 任何 | `已取消`（`STATUS_LABELS`） |
- 綠界說 `ReturnURL` 和 `OrderResultURL` 誰先到不一定（`/2878/`），所以「確認中」是常態，不是錯誤。`10300066`（R3a）也會落在「確認中」。

### 3.5 後台向綠界查詢（`queryTrade`、`applyQueryResult`；006 R9、AC-09、AC-10）
- `/2890/` 查詢訂單：POST `ECPAY_QUERY_URL`，`application/x-www-form-urlencoded`，帶 `MerchantID`、`MerchantTradeNo`、`TimeStamp`（Unix 秒數，**3 分鐘內有效**）、`CheckMacValue`。回傳 `TradeStatus`（`0` 未付款、`1` 已付款、`10200095` 交易未成立）、`TradeAmt`、`TradeNo`、`PaymentDate`、`CheckMacValue` 等。
- **回應格式查不到**（頁面沒有回應範例，只標 `text/html`）。T14 先寫一個「格式未確認」的解析：先試 `URLSearchParams`，有 `TradeStatus` 就用，否則試 JSON，兩種都不是 → 丟錯「查詢結果格式無法辨識」。T16（手動）打一次真的，把原文存進 `tests/fixtures/ecpay/query-*.txt`；T17 依實際格式把另一種拿掉、測試改用 fixture。
- 回應的檢查碼**要驗**；不符 → 「查詢結果驗證失敗」（006 R9）。
- `applyQueryResult(paymentId, now)`：重新查一次（不相信畫面送來的結果）→ 驗檢查碼 → `TradeStatus` 是 `1` → 組成跟通知一樣的結果（`RtnCode = 1`、`SimulatePaid = 0`、`TradeAmt`、`TradeNo`、`PaymentDate`）→ 核對金額（不符 → `查詢結果的金額跟付款紀錄不同，不能更新`）→ `applyPaymentResult`（§4.2，同一個函式、同一套條件式更新）。`TradeStatus` 不是 `1` → 不改。
- 文件建議信用卡付款後 10 分鐘再查；查太快會回 403，要等 30 分鐘。這是後台人工按的，**不放進 notify 的流程**（T-Q6 (3)）。
- 查詢是伺服器**往外**連綠界，本機也能用。
- 自動測試不連綠界：`queryTrade` 的 HTTP 呼叫用注入的 `fetch`，測試給一個假的回應（用測試金鑰簽）。

### 3.6 正式網站在確定接上綠界正式環境之前不開放結帳（R15、AC-20；004-orders R14、AC-20）
- `isCheckoutOpen({ vercelEnv: process.env.VERCEL_ENV, cashierUrl: process.env.ECPAY_CASHIER_URL, merchantId: process.env.ECPAY_MERCHANT_ID })`：`vercelEnv !== 'production'` → 開（本機沒有 `VERCEL_ENV`、preview 都是開的）；`production` 只有 `isEcpayProduction` 是 true 才開。
- `isEcpayProduction({ cashierUrl, merchantId })`（v1.4，T19；取代 v1.3 的「主機是 `payment-stage.ecpay.com.tw` 才關」）：`new URL(cashierUrl)` 解得出來、`protocol === 'https:'`、沒有指定埠號（寫 `:443` 也算指定，一律關；`URL` 會把 `:443` 正規化成空字串，所以要看原本的字串，主機後面不能有 `:`）、`hostname` 去掉結尾的點之後剛好是 `payment.ecpay.com.tw`；而且 `merchantId` 有設（不是空字串）、不是 `3002607`。其他一律 false（沒設、不是網址、別的主機、`payment-stage.ecpay.com.tw.`、`http`、帶埠號、商店代號沒設或是測試商店）。原因：v1.3 只在「確定是測試網址」時關，網址沒設、打錯、結尾多一個點時開關是開的（T15-F3）；正式網址配上測試商店代號也不能收錢。
- 關閉時：`POST /api/orders`、`POST /api/orders/{orderNo}/payments/ecpay` 在 `requireUser` 之後、讀 body 之前回 503 `線上購物即將開放`（不建立訂單、不扣庫存）；首頁頂端顯示 `線上購物即將開放`；`CartView` 的「前往結帳」換成同一句；`/checkout` 只顯示這句；訂單明細不顯示「前往付款」。逛商品、購物車照常。
- 用付款網址判斷，而不是另外一個開關：正式網站「接測試環境」本身就是不能收錢的狀態，兩件事綁在一起不會忘了關。切換正式環境的那一版規格會拿掉這條（規格「待釐清」）。
- 頁面讀環境變數要在 runtime 讀（`cacheComponents: true` 下不能被 build 時預先產生成固定結果）；T11 做完看 `npm run build` 的輸出，並用 `VERCEL_ENV=production` 跑一次 `npm run start` 確認首頁有那句。

## 4. 付款通知 notify：任何人都能打的 API（R3～R5、R9、AC-02～AC-08、AC-12～AC-15）

### 4.1 收到通知時依序檢查什麼、失敗回什麼
規格 R3 的順序。**每一步失敗就停，後面不做**。

| # | 檢查 | 失敗時回 | 失敗時做什麼 |
| - | ---- | ---- | ---- |
| 0 | 只收 POST | Next 自動回 405 | — |
| 1 | body 不超過 16KB（16384 bytes，route 用 `readBodyLimited` 讀，T18）；能解析成表單；**同一個欄位名稱不能出現兩次**（含 `__proto__`，T20） | `0|CheckMacValue Error`（AC-14） | 什麼都不寫進資料庫；log 一行原因。超過上限時不算檢查碼、不呼叫 `handleNotify` |
| 2 | 有 `CheckMacValue`，而且用**我們的** HashKey/HashIV 重算後相同（§3.1，timing-safe） | `0|CheckMacValue Error`（AC-03） | 同上。**這一步之前完全不碰資料庫** |
| 3 | `MerchantID` 等於我們的商店代號 | `0|CheckMacValue Error`（AC-14，不透露原因） | 同上 |
| 4 | 欄位格式（zod）：`MerchantTradeNo` 符合 `^CS\d{16}$`、`RtnCode`、`TradeAmt` 是整數、`SimulatePaid` 是 `0` 或 `1`（沒有這個欄位當 `0`） | `0|Format Error` | 同上 |
| 5 | 用 `MerchantTradeNo` 找得到付款紀錄 | `0|Payment Not Found`（AC-15） | 同上 |
| 6 | 已經處理過（§4.2 的表） | **`1|OK`**（AC-04） | 什麼都不改 |
| 7 | `TradeAmt` 等於 `payments.amount` | `0|Amount Error`（AC-05） | 不改狀態；`console.error` 記付款編號、兩個金額 |
| 8 | 記錄結果、模擬通知只記錄、`10300066` 維持 `PENDING`、`RtnCode = 1` 才算成功 | `1|OK` | §4.2、§4.3 的交易 |
| — | 任何未預期的錯誤（資料庫斷線…） | HTTP 500、`0|Error` | 交易 rollback；綠界沒收到 `1|OK` 會重送 |

- **一定要等交易 commit 之後才回 `1|OK`**。`1|OK` 只是告訴綠界「收到了」（`/2878/`），回了之後綠界就不再送。
- **第 2 步在最前面**：constitution §4。第 3～5 步雖然只是讀，放在驗檢查碼之後，沒有金鑰的人連「這個付款編號存不存在」都問不出來。
- **擋重複的欄位名稱**：`URLSearchParams` 允許 `TradeAmt=1&TradeAmt=999`；算檢查碼取一個、處理取另一個就能繞過。直接拒絕。
- **不用 IP 白名單**：綠界的 IP 不固定（`/2858/`）。安全完全靠檢查碼，HashKey/HashIV 一定不能外洩（S5）。
- **測試環境的金鑰是公開的**（`/2856/`）：接測試環境時任何人都能簽出「正確」的通知。測試環境沒有真的錢；正式網站接測試環境時不開放結帳（R15），所以不會有真的訂單被假通知改成已付款。
- **log**：只記 `MerchantTradeNo`、失敗的步驟、`RtnCode`；不印整個 body、不印 HashKey、不印收到的 `CheckMacValue`（S5、S12）。
- **回應**：一律 `Content-Type: text/plain; charset=utf-8`，內容就是那幾個字，不能多空白或換行。

### 4.2 同一筆通知送兩次怎麼辦
**會發生的情況**：
- 綠界沒收到正確的 `1|OK`：「隔 5～15 分鐘後重發，當天重複發送四次」（`/2858/`、`/2878/`）。隔天之後會不會再送，文件**沒寫**。
- 我們回了 `1|OK`，但回應在網路上掉了：綠界會再送一次。
- 兩次同時到（重送剛好撞上、或有人重放截到的通知）。重放的通知檢查碼是對的，所以**不能靠檢查碼防重放**，只能靠狀態判斷。

**付款紀錄的狀態怎麼走**（規格 R3、R3a、R9；已決定 T-Q1、C-Q7）：

| 目前 | 收到 `SimulatePaid=1` | 收到 `RtnCode=1`（真的） | 收到 `RtnCode=10300066` | 收到其他 `RtnCode` |
| ---- | ---- | ---- | ---- | ---- |
| `PENDING` | `simulatePaid = true`，維持 `PENDING`（AC-06） | → `PAID`，訂單照 §4.3（AC-02） | 維持 `PENDING`，記代碼（AC-13） | → `FAILED`（AC-07） |
| `PAID` | 處理過，`1|OK` | 處理過，`1|OK`（AC-04） | 處理過，`1|OK` | 處理過，`1|OK` |
| `FAILED` | 處理過，`1|OK` | → `PAID`，訂單照 §4.3（AC-12） | 處理過，`1|OK` | 處理過，`1|OK` |

- 模擬通知的 `RtnCode` 也是 `1`（`/2878/`），所以**先判斷 `SimulatePaid` 再判斷 `RtnCode`**。
- 金額核對（第 7 步）在「處理過」之後：已經處理過的重送不會因為任何原因回 `0|…`。

**做法：`applyPaymentResult(tx, payment, result, now)`，用條件式更新保證只處理一次**（notify 和 006 的「照查詢結果更新」共用）：
```
成功（RtnCode=1、SimulatePaid=0）：
  count = tx.payment.updateMany({ where: { id, status: { in: ['PENDING', 'FAILED'] } }, data: { status: 'PAID', … } })
  count = 0 → 'already'（別人先處理了）
  tx.order.updateMany({ where: { id: orderId, status: 'PENDING_PAYMENT' }, data: { status: 'PAID', paidAt } })
  訂單 count = 0 → console.warn（R5、AC-08）
模擬：updateMany({ where: { id, status: 'PENDING' }, data: { simulatePaid: true, … } })
待確認（10300066）：updateMany({ where: { id, status: 'PENDING' }, data: { rtnCode, rtnMsg, … } })
失敗：updateMany({ where: { id, status: 'PENDING' }, data: { status: 'FAILED', … } })
```
- 兩個請求同時進來：PostgreSQL 的列鎖讓第二個 UPDATE 等第一個 commit，再用**最新的狀態**重新判斷條件 → `count = 0` → `1|OK`。跟 004 扣庫存同一個道理（004 plan §3.1）。
- 訂單也是條件式（`PENDING_PAYMENT` 才改）：同一筆通知送幾次，**已出貨、已完成的訂單都不會被改回 `PAID`**（AC-04）；跟逾時取消同時發生時只有一邊改得到（004 plan §3.4.3）。
- 第 6 步先用讀的判斷（快速回 `1|OK`），真正保證只處理一次的是交易裡的條件式更新。

### 4.3 付款成功的那個交易（R4、R5、AC-02、AC-08、AC-12）
- 付款和訂單在**同一個** `$transaction` 裡改（R4、constitution §3）。
- `payments.payment_date` 和 `orders.paid_at`：綠界的 `PaymentDate`（`yyyy/MM/dd HH:mm:ss`），當作台灣時間（UTC+8）換成 UTC；格式不對才用收到通知的時間（R4、T-Q9）。時區是推定的，T16 用真的通知對照。
- `ecpay_trade_no` = `TradeNo`；`rtn_code`、`rtn_msg`、`payment_type`、`raw_notify`（整包，只在通過檢查後才寫）、`notified_at`。
- 訂單已經不是待付款（逾時取消、客人取消、另一筆付款已經付過）：付款照樣 `PAID`，訂單不動，`console.warn`（R5）。

### 4.4 失敗的通知（AC-07）
- 其他 `RtnCode` → 付款 `FAILED`，記 `RtnCode`、`RtnMsg`；訂單不動，客人可以再付（新的一筆）。回 `1|OK`。

### 4.5 後台警告（006 R6、AC-08；006 AC-08）
- 不另外加欄位，**看資料算出來**：`paymentWarnings(order, payments)`（純函式，放 `lib/ecpay/warnings.ts`，006 呼叫）：
  - 訂單 `CANCELLED` 而且有 `PAID` 的付款 → `訂單已取消但收到付款，請人工處理（退款）`
  - `PAID` 的付款兩筆以上 → `這張訂單收到 N 筆付款，請人工處理（退款重複的付款）`
- 另外 `console.warn` 一行，部署後在 Vercel 的 log 看得到。

## 5. 本機打不到：開發、測試、上線各怎麼驗證

**問題**：notify 是綠界的伺服器連進來，`ReturnURL` 必須是外面連得到的網址，只支援 80、443 port、不能指定 port、要合法的網域（`/2858/`）。
**但**：付款頁和 `OrderResultURL` 是**客人的瀏覽器**在走，連得到 `localhost`；後台「查詢訂單」是我們往外連，也沒問題。只有 notify 需要特別處理。

### 5.1 總表
| 階段 | 連綠界嗎 | notify 從哪裡來 | 驗證什麼 |
| ---- | ---- | ---- | ---- |
| 單元測試 `npm test` | 不連 | 不需要 | 檢查碼（官方範例、轉換表、真實 fixture）、付款編號、`ItemName`、表單欄位、通知解析、結帳開關、警告 |
| 整合測試 `npm run test:db` | 不連 | 測試用測試金鑰簽，**直接呼叫 route handler 的 `POST`** | AC-02～AC-17、AC-20 的 API 部分，含同時送兩次 |
| 畫面測試 `npm run e2e` | 不連 | 測試自己簽 | 結帳按一次 → 攔截送往綠界的表單（004 AC-19）；結果頁（AC-18）；LINE 提示（AC-22） |
| 本機開發（沒有通道） | 付款頁連（瀏覽器） | `npm run ecpay:notify`（R14） | 畫面流程、結果頁、notify 的行為 |
| 本機開發 + Quick Tunnel | 連測試環境 | **綠界測試環境真的送** | 綠界真的接受我們的檢查碼、真的通知格式、模擬付款、查詢、收集 fixture（T16） |
| Vercel preview | 付款頁連（瀏覽器） | **不接**（T-Q7 (c)） | 部署後頁面正常；notify 被部署保護擋下是預期的 |
| 正式網站 | 這一版接測試環境 → **不開放結帳**（R15） | — | 首頁顯示 `線上購物即將開放`、`POST /api/orders` 回 503（§5.5） |

### 5.2 本機開發
**方式 A：模擬通知指令**（R14，不用通道，最常用）
- `npm run ecpay:notify -- CS2612151430001234`（成功）、`-- … --fail`（`RtnCode=10100248`）、`-- … --pending`（`10300066`）、`-- … --simulate`（`SimulatePaid=1`）、`-- … --amount 1`（金額不符）、`-- … --bad-mac`（檢查碼錯）。
- 從資料庫讀這筆付款的金額，用 `.env` 的 HashKey/HashIV 簽好，POST 到 `http://localhost:3000/api/payments/ecpay/notify`，印出回應。`fetch` 用 `redirect: 'manual'`：收到 3xx 不跟著轉，印出狀態碼和 `Location` 後 exit 1（T22；本機 3000 埠如果是別的程式而且轉到外部，簽好的通知不會被送出去）。
- 拒絕執行（AC-21）：目標網址的主機不是 `localhost`／`127.0.0.1`；`ECPAY_MERCHANT_ID` 不是測試商店 `3002607`。檢查寫成純函式 `checkNotifyTarget(url, merchantId)`，單元測試測它。
- 一般流程：結帳 → 綠界測試付款頁 → 測試卡付款 → 瀏覽器回到 `localhost` 的結果頁（「付款確認中」，因為 notify 沒來）→ 跑指令 → 結果頁變「付款成功」。

**方式 B：Cloudflare Quick Tunnel**（要驗證「綠界真的接受」時，T16）
- `cloudflared tunnel --url http://localhost:3000` 給一個 `https://xxx.trycloudflare.com` 網址，443 port、合法網域，符合 `/2858/`。
- Cloudflare 文件：Quick Tunnel 只給測試和開發用、沒有可用性保證；網址每次啟動都不一樣；同時處理中的請求上限 200（https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/ ）。
- 步驟：啟動通道 → `.env` 的 `PUBLIC_BASE_URL` 改成通道網址（`.env` 由你自己改）→ 重啟 `npm run dev` → **瀏覽器也用通道網址開網站**（`OrderResultURL` 會回到通道網址，在 `localhost` 登入的 cookie 在那個網域沒有）。
- 綠界測試資料（`/2856/`）：商店代號 `3002607`、測試卡 `4311-9522-2222-2222`（安全碼任意三碼、有效期限填未來的月年）、3D 驗證簡訊碼固定 `1234`；測試後台 `https://vendor-stage.ecpay.com.tw/` 的「一般訂單查詢 → 全方位金流訂單」可以按「模擬付款」。
- T16 的手動驗收清單：
  1. 綠界付款頁沒有出現 `CheckMacValue Error`；沒有銀聯選項。
  2. 測試卡付款 → notify 回 `1|OK`、訂單 `PAID`；原始 body 存成 fixture；`PaymentDate` 跟付款當下的台灣時間一致（T-Q9）。
  3. 測試後台按「模擬付款」→ `simulatePaid = true`、狀態 `PENDING`。
  4. 讓 notify 暫時回 `0|…` → 記下綠界多久重送。
  5. 很長的 `ItemName`、含 `~ ' ( ) *` 和英文單字的商品名稱各下一次單 → 付款頁正常、品名沒有亂碼。
  6. 打一次查詢訂單，存下回傳原文，確定格式（§3.5）。
  7. 結果頁讀得到登入狀態（§3.4）。

### 5.3 自動測試（不連綠界）
- 整合測試用 `tests/helpers/ecpay.ts` 的 `signedNotify()`；**直接呼叫** notify、result 的 route handler 匯出的 `POST`（傳 `new Request(...)`），驗回應字串和資料庫。
- 測試環境變數（`tests/integration/setup.ts`）設成綠界公開的測試商店那組，不讀 `.env` 的值，測試結果不受個人設定影響。
- CI 不連綠界測試環境：外部服務不穩會讓測試隨機失敗。綠界改格式靠 T16 的手動驗收和 fixture。

### 5.4 Vercel preview（已決定 T-Q7 (c)）
- preview **不接綠界的通知**：Vercel 預設的部署保護會擋下綠界的 POST（https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection ，只查了文件、沒有實測），不開例外、不把 bypass 密鑰放進網址。
- preview 照常可以打開綠界測試付款頁；付款後狀態不會更新是預期的。要測通知用本機的方式 A／B。

### 5.5 正式上線（已決定 C-Q6）
- 這一版正式網站接綠界測試環境 → **不開放結帳**（R15、§3.6）。上線時確認：首頁有 `線上購物即將開放`、購物車沒有「前往結帳」、`POST /api/orders` 回 503。
- 林店長 2026-12-15 開始申請綠界正式商店。申請下來之後**另開規格版本**，內容至少有：正式金鑰只設在 Vercel 的 Production 環境變數；`ECPAY_CASHIER_URL` 換成 `https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5`、`ECPAY_QUERY_URL` 換成 `https://payment.ecpay.com.tw/Cashier/QueryTradeInfo/V5`（換了網址、商店代號換成正式的，R15 的開關才會打開；只換其中一個還是關的）；用林店長的卡付一筆小金額 → notify 收到 → 綠界後台人工退款；Vercel 的防火牆／機器人防護沒有擋 `postgate.ecpay.com.tw`；正式網址如果有轉址，`ReturnURL` 用最後的網址。申請流程和要多久**沒有查**。

## 6. 測試計畫
| AC | 測試檔 | 種類 |
| -- | ------ | ---- |
| AC-01 | `tests/unit/ecpay-checkmac.test.ts` | 單元：官方範例 → `6C51…B840`；每一步的中間字串。**第一個寫、第一個跑紅**（T1） |
| R2 | 同上 | 單元：轉換表每個字元；順序打亂相同；空字串欄位有算；兩種排序相同；小寫的檢查碼驗得過；不是 64 個十六進位字元 → false |
| R2 | `tests/unit/ecpay-fixtures.test.ts` | 單元：測試環境收到的真實通知驗得過、改一個字元驗不過（T17，用 T16 收集的 fixture） |
| R1 | `tests/unit/ecpay-trade-no.test.ts` | 單元：`^CS\d{16}$`；台北 2026-12-14 23:59:59 / 2026-12-15 00:00:00（UTC 15:59:59 / 16:00:00）；亂數補零 |
| AC-19、R6 | `tests/unit/ecpay-item-name.test.ts` | 單元：一般 → `#` 串起來；三項超過 400 位元組 → `第一項名稱 等 3 項`；剛好 400 位元組不改；中文按 3 位元組算；名稱含 `#`、`<`、`>`；第一項名稱 150 字截到 100 字 |
| R13 | `tests/unit/ecpay-form.test.ts` | 單元：欄位齊全、`ChoosePayment=Credit`、`UnionPay=2`、`EncryptType=1`、`MerchantTradeDate` 台北時間、`CheckMacValue` 驗得過 |
| R3 | `tests/unit/ecpay-notify.test.ts` | 單元：重複的欄位名稱 → 拒絕（含 `__proto__` 出現兩次，T20）；`__proto__` 出現一次 → 當成一般欄位；zod 格式；`PaymentDate` 台灣時間 → UTC；沒有 `SimulatePaid` 當 `0` |
| AC-20、R15 | `tests/unit/checkout-gate.test.ts` | 單元：production + 測試網址 → 關；production + 沒設、不是網址、`payment-stage.ecpay.com.tw.`、`http`、帶埠號 → 關；production + 正式網址 + 商店代號 `3002607`／沒設 → 關；production + 正式網址（含結尾的點）+ 非 `3002607` 的商店代號 → 開；preview、本機 → 開（T19） |
| 006 AC-08、006 R6 | `tests/unit/payment-warnings.test.ts` | 單元：已取消 + `PAID` → 第一句；兩筆 `PAID` → `收到 2 筆付款`；兩種都成立 → 兩句 |
| AC-21 | `tests/unit/ecpay-notify-script.test.ts` | 單元：`checkNotifyTarget` 不是本機 → 拒絕；商店代號不是 3002607 → 拒絕；`http://localhost:3000` + 3002607 → 允許 |
| AC-02 | `tests/integration/payment-notify.test.ts` | 資料庫：成功 → `1|OK`；付款 `PAID`、`ecpayTradeNo`；訂單 `PAID`、`paidAt` = `PaymentDate` |
| AC-03 | 同上 | 資料庫：改 `TradeAmt` 不重算 → `0|CheckMacValue Error`；沒有 `CheckMacValue`；body 不是表單；資料庫都沒變 |
| AC-04 | 同上 | 資料庫：送兩次 → 都 `1|OK`、只處理一次；**同時送兩次**（`Promise.all`）；訂單 `SHIPPED` 再送 → 還是 `SHIPPED` |
| AC-05 | 同上 | 資料庫：重簽一個金額不同的 → `0|Amount Error`；狀態不變 |
| AC-06 | 同上 | 資料庫：模擬 → `simulatePaid`、`PENDING`；之後真的成功 → `PAID` |
| AC-07 | 同上 | 資料庫：`10100248` → `FAILED`；訂單待付款 |
| AC-08 | 同上 | 資料庫：訂單已取消 → 付款 `PAID`、訂單 `CANCELLED`；`console.warn` |
| AC-12 | 同上 | 資料庫：`FAILED` → 真的成功 → `PAID`、訂單 `PAID`；`FAILED` → 模擬 → 不變 |
| AC-13 | 同上 | 資料庫：`10300066` → `PENDING`、`rtnCode = 10300066`；訂單待付款；之後成功 → `PAID` |
| AC-14 | 同上 | 資料庫：別的 `MerchantID`（用測試金鑰簽）、重複欄位名稱 → `0|CheckMacValue Error`；body 超過 16KB（`Content-Length` 超過、沒寫 `Content-Length`）→ 同一句，spy 確認沒有算檢查碼、沒有查資料庫（T18） |
| AC-15 | 同上 | 資料庫：不存在的 `MerchantTradeNo` → `0|Payment Not Found` |
| 格式、500 | 同上 | 資料庫：`TradeAmt=abc`（簽好的）→ `0|Format Error`；service 丟錯 → 500 `0|Error` |
| AC-09 | `tests/integration/payment-create.test.ts` | 資料庫：呼叫兩次 → 兩筆、編號不同；`fields.CheckMacValue` 驗得過；`TotalAmount` = 總額；`expectContract` |
| AC-10 | 同上 | 資料庫：`PAID`／`SHIPPED`／`COMPLETED` → 409 `這張訂單已經付款`；`CANCELLED` → 409 `這張訂單已取消，請重新下單`；沒有新增付款 |
| AC-11 | 同上 | 資料庫：31 分鐘 → 409 `已超過付款期限，訂單已取消，請重新下單`；沒有新增付款；訂單 `CANCELLED`、原因、**庫存真的加回**；剛好 30 分鐘 → 200 |
| AC-16 | 同上 | 資料庫：別人的、不存在、格式不對 → 404 `找不到這張訂單`；沒登入 → 401；cookie 沒帶本站 Origin → 403 |
| AC-20 | 同上、`orders-create.test.ts` | 資料庫：`VERCEL_ENV=production` + 測試網址 → 兩支都 503 `線上購物即將開放`；沒有訂單、庫存不變；`expectContract` |
| 撞號 | `payment-create.test.ts` | 資料庫：注入編號產生器讓前兩次撞號 → 第三次成功 |
| 跟排程同時 | `tests/integration/payment-concurrency.test.ts` | 資料庫：產生付款表單和逾時取消同時 → 沒有「付款指向已取消訂單」；成功通知和逾時取消同時 → 要嘛 `PAID`、要嘛走 R5，庫存只加回一次 |
| AC-17 | `tests/integration/payment-result.test.ts` | 資料庫：正確 → 302 `/orders/{orderNo}/result`；檢查碼錯、找不到、重複欄位 → 302 `/orders`；資料都沒變；body 超過 16KB → 302 `/orders`、沒有算檢查碼、沒有查資料庫（T18）；別的 `MerchantID`（用測試金鑰簽）→ 302 `/orders`、沒有查資料庫（T21） |
| R11 | `orders-get.test.ts` | 資料庫：沒有付款 → `lastPaymentStatus = null`；兩筆（先 `FAILED` 後 `PENDING`）→ `PENDING`；`expectContract` |
| 006 AC-09、AC-10 | `tests/integration/payment-query.test.ts` | 資料庫（假的 `fetch`）：`TradeStatus=1`、金額相同 → `PAID`、訂單 `PAID`、再呼叫一次不重複；金額不同 → 錯誤訊息、沒變；檢查碼錯 → `查詢結果驗證失敗`；`TradeStatus=0` → 沒變 |
| 004 AC-19 | `tests/e2e/orders.spec.ts` | Playwright：結帳按「前往付款」→ 攔截送往 `payment-stage.ecpay.com.tw` 的表單 POST（`page.route`），欄位有 `CheckMacValue`、`TotalAmount` 對 |
| AC-18、AC-22 | `tests/e2e/payment.spec.ts` | Playwright：結帳頁和明細頁有 LINE 提示；結果頁「確認中」→ 打 notify（`signedNotify`）→ 變 `付款成功`；失敗的付款 → `付款沒有成功，可以再付一次` 和按鈕 |
| 手動 | tasks T16（你自己做，`/next-task` 不做） | §5.2 方式 B 的 7 項 |
| 手動 | tasks T11 | AC-20 的畫面用 `VERCEL_ENV=production npm run start` 看一次 |

## 7. 風險
- **HashKey/HashIV 外洩 = 任何人都能把訂單改成已付款**：notify 的安全只靠它。只放環境變數、不進 log、不用 `NEXT_PUBLIC_`；T15 跑 security-reviewer（S5、S7）。
- **漏接通知**：綠界當天只重送四次（`/2878/`）。補救靠後台查詢（006 R9）；切換正式環境後第一週每天對一次綠界後台和我們的訂單。
- **`ItemName` 被截斷或被 CDN 擋下會掉單**（`/2862/`、`/2858/`）：R6 用位元組算、T16 手動驗收。
- **iOS 的 Facebook、LINE 內建瀏覽器付不了款**（`/2862/`）：只有提示（R12），沒有偵測。
- **結果頁讀不到登入狀態**（§3.4）：沒實測，T16 確認；讀不到的話結果頁會要求登入（不會出錯）。
- **綠界付款頁的時間限制查不到**：ADR-001 已補註，等綠界客服回覆（T-Q13）。
- **查詢訂單的回應格式查不到**（§3.5）：T14 先兩種都接，T16 收集原文，T17 確定。
- **綠界文件沒有更新日期**，而且會改。切換正式環境的那一版再核對一次 §10 的頁面。
- （**已決定 2026-12-15，T19**）**R15 的開關**靠 `VERCEL_ENV`、付款網址和商店代號。v1.3 只有「付款網址確定是測試環境」才關，`ECPAY_CASHIER_URL` 沒設、打錯、結尾多一個點時開關會是開的（T15-F3）。v1.4 改成反過來：production 只有付款網址是 `https`、沒有埠號、主機去掉結尾的點後剛好是 `payment.ecpay.com.tw`，而且商店代號有設、不是 `3002607` 才開，其他一律關（規格 R15、AC-20；§3.6）。剩下的風險：有人把正式網址和正式商店代號都設好、但 HashKey/HashIV 還是測試那組 → 開關會開，綠界付款頁會回檢查碼錯誤，收不到錢但不會被假通知改成已付款（測試金鑰簽不出正式商店的通知）。

## 8. 已決定（2026-12-15）
林店長決定（規格 005 升 v1.3、004 升 v1.4、006 升 v1.3、契約 1.6.0；006 新增的三句警告文字林店長看過同意）：
- **C-Q1**：409 用三句：`這張訂單已經付款`、`這張訂單已取消，請重新下單`、`已超過付款期限，訂單已取消，請重新下單`（規格 R10 錯誤訊息表、AC-10、AC-11；§3.3）。
- **C-Q2**：結果頁照建議；契約 `OrderDetail.lastPaymentStatus` 讓客人看得到最新一筆付款的狀態（規格 R11、AC-18；§3.4）。
- **C-Q3**：`ItemName` 每一行 `名稱 規格 x 數量`、`N` 是總項數、第一項名稱截到 100 字（規格 R6、AC-19；§3.3）。
- **C-Q4**：(a) 後台警告也涵蓋「兩筆以上 `PAID`」，人工退款（006 R6、006 AC-08；§4.5）。
- **C-Q5**：加一行 LINE／Facebook 提示，不偵測 App（規格 R12、AC-22）。
- **C-Q6**：林店長這週申請綠界正式商店；申請下來之前正式網站不開放結帳，首頁掛「線上購物即將開放」。005 這一版只做測試環境，切換正式環境另開規格版本（規格 R15、AC-20；004-orders v1.4 R14、AC-20；§3.6、§5.5）。
- **C-Q7**：`10300066` 維持 `PENDING`，客人看到「付款確認中」，店長到後台查詢（規格 R3a、AC-13；§4.2）。

接案工程師決定：
- **T-Q1**：「已處理過」= `PAID`，或 `FAILED` 而這次不是真實的成功；`FAILED` 收到真實成功 → `PAID`（規格 R3、AC-12；§4.2）。
- **T-Q2**：通知的回應照建議（規格「通知的回應」表、AC-14、AC-15；契約 1.6.0；§4.1）。
- **T-Q3**：契約補建立付款表單的 404、notify 的 500（契約 1.6.0）。
- **T-Q4**：開發用模擬付款 = `scripts/ecpay-notify.ts` 指令，只能打本機（規格 R14、AC-21；§5.2）。
- **T-Q5**：`result` 要驗檢查碼，不符轉 `/orders`（規格 §3 第 4 步、AC-17；§3.4）。
- **T-Q6**：(1) 「照查詢結果更新」寫進 006 規格（006 R9、AC-09、AC-10）；(2) 查詢的回應格式 T16 確認；(3) notify 不呼叫查詢 API（§3.5）。
- **T-Q7**：(c) preview 不接綠界的通知（§5.4）。
- **T-Q8**：測試可以寫死綠界公開的測試金鑰，只限 `tests/`；`docs/security-checklist.md` S5 已加例外（§3.2）。
- **T-Q9**：時區推定台灣時間，T16 確認；`orders.paid_at` 用 `PaymentDate`（規格 R4；§4.3）。
- **T-Q10**：`ItemName` 用 UTF-8 位元組算 400（規格 R6；§3.3）。
- **T-Q11**：`MerchantTradeNo` 用台北時間、4 碼數字（規格 R1）。
- **T-Q12**：`UnionPay=2`，不顯示銀聯（規格 R13）。
- **T-Q13**：接案工程師寫信問綠界客服；回覆前照 R5 人工處理；ADR-001 已補註前提還沒有官方依據（規格「待釐清」）。
- **T-Q14**：產生付款表單時 `FOR UPDATE` 鎖訂單（§3.3）。

T15 安全審查後的決定（2026-12-15，接案工程師；規格 005 升 v1.4、004 升 v1.5；詳細見 tasks.md「已決定（2026-12-15，T15 審查後的決定）」）：
- **T18**：notify、result 的 body 上限 16KB（16384 bytes），用位元組算；超過 → notify `0|CheckMacValue Error`、result 302 `/orders`（規格 R3 ①、「通知的回應」表、§3 第 4 步；§2、§3.4、§4.1）。
- **T19**：R15 改成確定接上綠界正式環境才開（https、沒有埠號、主機去掉結尾的點後剛好是 `payment.ecpay.com.tw`、商店代號有設而且不是 `3002607`）；契約 503 的描述跟著改，升 1.6.1（規格 R15、AC-20；004 v1.5 R14；§3.6、§7）。
- **T20**：`parseFormBody` 用 `Object.create(null)`；`__proto__` 出現兩次 → `null`，出現一次 → 一般欄位（§2、§4.1）。
- **T21**：`result` 驗完檢查碼後核對 `MerchantID`，不符 → 302 `/orders`、不查資料庫（規格 §3 第 4 步、AC-17；§3.4）。
- **T22**：模擬通知指令的 `fetch` 加 `redirect: 'manual'`，3xx 印出來、exit 1（§5.2）。
- **T23**：(b) 綠界公開的測試金鑰可以出現在 `.env.example`、`docs/deploy.md`、這份 plan.md、`docs/security-checklist.md`，S5 已知例外補上，註明前提是 R15 擋住測試商店、拿掉 R15 時要重看（§3.2）。

## 9. 問題原文（2026-12-15 已回答，決定見 §8）

### 客人看得到的
- **C-Q1 付款相關 409 的訊息**（規格「待釐清」）。建議依情況分開說：已付款、已出貨、已完成 → `這張訂單已經付款`；已取消 → `這張訂單已取消，請重新下單`；下單超過 30 分鐘、當場取消 → `已超過付款期限，訂單已取消，請重新下單`；別人的訂單或不存在沿用 `找不到這張訂單`（404）。
- **C-Q2 結果頁要顯示什麼？** 綠界說瀏覽器回來和付款通知誰先到不一定。建議：待付款時顯示「付款確認中，請稍候」，每 3 秒重新讀、最多 30 秒，之後顯示「還沒收到付款結果。如果已經付款，幾分鐘內會更新；也可以稍後到我的訂單查看」；已付款顯示「付款成功」；最新一筆付款失敗顯示「付款沒有成功，可以再付一次」加按鈕。最後這項要改契約讓客人讀到付款狀態。
- **C-Q3 綠界付款頁上的商品名稱怎麼寫？** 建議每一行 `衣索比亞 耶加雪菲 半磅/淺焙 x 2`；`N` 是總項數；第一項名稱很長時截到 100 字。
- **C-Q4 客人同一張訂單付了兩次錢怎麼辦？** (a) 後台警告也涵蓋「兩筆以上 `PAID`」，人工退款；(b) N 分鐘內不讓再建一筆。建議 (a)，要改 006 R6。
- **C-Q5 iOS 的 LINE、Facebook 內建瀏覽器付不了款**（`/2862/`）。建議結帳頁加一行小字提示。
- **C-Q6 上線要接綠界正式環境嗎？** 規格寫「不做：正式環境」，但測試環境不會真的收錢。建議 005 這一版只做測試環境；收真的訂單之前另開規格版本切換正式環境，在那之前正式網站不開放結帳。
- **C-Q7 `RtnCode=10300066`（付款結果待確認）怎麼辦？** 照規格記成失敗會讓客人再付一次，之後確認成功就重複扣款。建議維持 `PENDING`、客人看到「付款確認中」、店長到後台查詢。

### 技術的
- **T-Q1 「已處理過」的定義**：`FAILED` 之後又收到真實成功通知要不要改 `PAID`？官方文件查不到會不會發生。建議要。
- **T-Q2 規格沒定的 notify 回應**：重複欄位、`MerchantID` 不符 → `0|CheckMacValue Error`；格式錯 → `0|Format Error`；找不到 → `0|Payment Not Found`；系統錯誤 → 500 `0|Error`。
- **T-Q3 契約要補**：建立付款表單的 404；notify 的 500。
- **T-Q4 「開發用模擬付款」是什麼？** 建議做成只能打本機的腳本，不做成 API 或按鈕。
- **T-Q5 `result` 要不要驗檢查碼？** 建議要，驗不過轉 `/orders`。
- **T-Q6 後台查詢**：(1) 查到已付款而我們還是 `PENDING`，要不要讓管理員照 notify 同一套規則更新？(2) 回應格式查不到；(3) notify 要不要呼叫查詢？建議 (1) 要、(3) 不要。
- **T-Q7 Vercel preview 怎麼讓綠界打進來？** (a) 例外網域；(b) bypass 密鑰放網址；(c) preview 不接。建議 (c)。
- **T-Q8 測試裡寫死官方範例的 HashKey/HashIV**：建議允許，只限 `tests/`。
- **T-Q9 時區與付款時間**：時區官方沒寫，推定台灣時間；`paid_at` 建議用 `PaymentDate`。
- **T-Q10 `ItemName` 的 400 是字元還是位元組？** 官方沒說。建議用 UTF-8 位元組。
- **T-Q11 `MerchantTradeNo` 的時區**：建議台北時間、數字亂數。
- **T-Q12 銀聯卡**：建議 `UnionPay=2`。
- **T-Q13 綠界信用卡付款頁的時間限制查不到**：建議問綠界客服，答案寫回 ADR-001。
- **T-Q14 產生付款表單時鎖訂單**：建議要。

## 10. 參考（2026-12-15 查閱）
綠界官方技術文件（全方位金流）：
- 檢查碼機制說明（演算法、官方範例）：https://developers.ecpay.com.tw/2902/
- URLEncode 轉換表（.NET 編碼）：https://developers.ecpay.com.tw/2904/
- 產生訂單（欄位、`ItemName` 截斷、前端送出、iOS App 內建瀏覽器）：https://developers.ecpay.com.tw/2862/
- 全方位金流付款（欄位表）：https://developers.ecpay.com.tw/2864/
- 信用卡一次付清（`ChoosePayment=Credit`、`UnionPay`）：https://developers.ecpay.com.tw/2866/
- 付款結果通知（通知欄位、`RtnCode`、`SimulatePaid`、`1|OK`、重送）：https://developers.ecpay.com.tw/2878/
- 介接注意事項（只支援 80/443、要外部連得到、防火牆網域、TLS 1.2、CDN 擋字）：https://developers.ecpay.com.tw/2858/
- 測試介接資訊（測試商店、金鑰、測試卡、3D 驗證碼、測試後台、模擬付款）：https://developers.ecpay.com.tw/2856/
- 查詢訂單（`QueryTradeInfo`、`TimeStamp` 3 分鐘、`TradeStatus`）：https://developers.ecpay.com.tw/2890/
- 更新歷程：https://developers.ecpay.com.tw/35196/

其他：
- Cloudflare Quick Tunnels：https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/
- Vercel 部署保護的繞過方式：https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection

**查不到／沒有查的**（不當作事實）：
- 檢查碼排序是否分大小寫（§3.1）。
- 查詢訂單 API 的回應格式（§3.5，T16 確認）。
- `MerchantTradeDate`、`PaymentDate` 的時區（T16 確認）。
- `ItemName` 400 是字元還是位元組（已決定用位元組，保守）。
- 信用卡付款頁的時間限制（等綠界客服）。
- 同一個 `MerchantTradeNo` 會不會先失敗再成功；`10300066` 之後會不會再送最終結果。
- 通知重送「當天四次」之後隔天還會不會送。
- 綠界正式商店的申請流程與時間：沒有查。
- 官方範例沒有在本機重算過，T1 第一次驗證。

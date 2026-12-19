# 004 訂單：工作清單

> 一次做一個任務。做完：跑測試、在任務前打勾、commit（`feat(004-orders): T? … [AC-..]`），然後停下來讓人檢查。
> 每個任務都寫對應的 AC；先寫測試看到紅燈，再實作。做法見 `plan.md`（對應規格 v1.2、005-ecpay v1.2、契約 1.5.0）。
> 畫面任務沒有新的 AC 時，Playwright 測試名稱以 `smoke:` 開頭；有 AC 的照 AC 編號開頭。
> 冒煙測試要測的功能如果已經實作好，照 002 tasks.md 開頭的做法（記錄實際結果、暫時改錯一個預期值確認會失敗、再改回來，回報時註明）。
>
> **已決定（2026-12-15）**：plan §7 的 C-Q1～C-Q11（林店長）、T-Q1～T-Q7（接案工程師）都已回答，見 plan §6。規格 004、005 升 v1.2，契約 1.5.0。
> **已決定（2026-12-15，T10 安全審查）**：
> - F1 → T11 要做。規格 004 的錯誤訊息表比照 001 v1.6，補一行「收件人姓名、地址或備註含 NUL 字元 → 400 `資料格式不正確`」，規格升 **v1.3**（林店長）。契約 1.5.0 不用改：`CheckoutRequest` 寫的是「以 004 的錯誤訊息表為準」。
> - N1 不處理：排程密鑰先比長度，從回應時間理論上能推出長度。密鑰是 32 字元以上的亂數，知道長度對破解沒幫助（林店長同意）。
> - N2 不列任務：反覆下單不付款佔住庫存，記在規格 §7 待釐清，標為已知風險、暫不處理，也寫了觸發條件（林店長：「目前一天十幾張單，先不限制。上線後如果發現有人一直下單不付款，再加規則。」）。
> 還沒定、不擋 004：付款相關 409 的訊息文字（005 規格「待釐清」）。客戶確認截圖（`specs/004-orders/客戶確認/`）之後補。

- [x] **T1 狀態規則、訂單編號** — `lib/orders/status.ts`（`canChangeTo`、`STATUS_LABELS`、`CANCEL_REASONS`、`PAYMENT_TIMEOUT_MINUTES`、`paymentDeadline`、`isOverdue`）、`lib/orders/order-no.ts`（`newOrderNo(now)`，台北日期 + `crypto.randomInt` 6 碼）。先寫 `tests/unit/order-status.test.ts`：25 種組合只有 5 個 true；五個狀態中文；`paymentDeadline` 14:05 → `14:35`、23:50 → `00:20`（台北時間）；`isOverdue` 30:00 → false、30:00.001 → true。`tests/unit/order-no.test.ts`：UTC 2026-12-14 15:59 → `CS261214…`、16:00 → `CS261215…`；亂數補零到 6 碼；格式 `^CS\d{12}$`。[AC-10, AC-16, AC-18 的計算]
- [x] **T2 訊息、契約型別、請求檢查** — `npm run contract:types` 重新產生 `lib/contract/openapi.d.ts`（契約 1.5.0），`npm run contract:check` 要過；`lib/orders/messages.ts`（規格錯誤訊息表 11 句）、`lib/types.ts` 補訂單型別與 `ExpireOrdersResult`、`lib/validation/orders.ts`（plan §3.6，字數用 `[...str].length`）、`tests/integration/helpers/order-fixtures.ts`。先寫 `tests/unit/order-validation.test.ts`：`0212345678` → `手機格式不正確`；姓名只有空格 → `請填寫收件人姓名`；姓名 21 字 → `收件人姓名最多 20 字`；地址空白 → `請填寫收件地址`；地址 201 字 → `收件地址最多 200 字`；備註 201 字 → `備註最多 200 字`；emoji 算 1 字（20 個 emoji 的姓名通過）；前後空白被去掉；備註空白 → `null`；多個欄位錯時回姓名的；多送的 `totalAmount` 被丟掉；姓名是數字 → `資料格式不正確`；`orderNo` 格式不對 → 不合格。[AC-12, AC-15]
- [x] **T3 共用購物車鎖** — 把 `lib/services/cart.ts` 的 `lockCart` 匯出（或搬到 `lib/services/locks.ts`），購物車的行為不變。跑 `npm run test:db` 確認 003 的測試全綠。[003 AC-03、AC-10 不能壞]
- [x] **T4 下單** — `createOrder`（plan §3.1、§3.2：購物車鎖 → 下架檢查 → 依 `variantId` 條件式扣庫存 → 扣完讀價格 → 建訂單 → 清購物車；撞號在交易外重試 3 次）、`app/api/orders/route.ts`（POST）。先寫 `tests/integration/orders-create.test.ts`：AC-01、AC-02（含 `orderNo` 格式、台北日期）、AC-03（下單後改名改價，讀明細確認沒變）、AC-04（第一項庫存不變、沒有訂單、購物車不變）、AC-06、AC-12、AC-13（商品下架、規格已刪除各一個；沒扣庫存、購物車不變）、AC-14（兩項都不足 → 只有一項的訊息）、AC-15；撞號兩次後成功、庫存只扣一次；401；cookie 登入沒帶本站 Origin → 403；`expectContract`。[AC-01..AC-04, AC-06, AC-12..AC-15]
- [x] **T5 並行：不超賣** — 只寫測試，不應該需要改程式（如果要改，代表 T4 有問題，回報）。`tests/integration/orders-concurrency.test.ts`：`AC-05` 兩位會員同時買庫存 1 → 一個 200、一個 409、庫存 0、一張訂單；`AC-05` 10 位會員搶庫存 3 → 剛好 3 張；`AC-05` A 買（甲、乙）、B 買（乙、甲）同時 → 不死結；`AC-06` 同一位會員同時送兩次 → 一張訂單、另一個 400 `購物車是空的`。先確認測試的連線池夠大。測試會直接綠燈：照 002 tasks.md 開頭的做法，暫時把 T4 條件式更新的 `stock: { gte }` 拿掉，確認 AC-05 會失敗（或被 CHECK 擋成 500），再改回來，回報時註明。[AC-05, AC-06]
- [x] **T6 我的訂單、明細** — `listOrders`、`getOrder`、`app/api/orders/route.ts`（GET）、`app/api/orders/[orderNo]/route.ts`。先寫 `tests/integration/orders-get.test.ts`：新的在前、全部回傳（不分頁）；`itemCount` = 數量加總（×2、×3 → 5）；`statusLabel` 是中文；時間是台北本地時間格式；別人的、不存在的、格式不對的 → 404 `找不到這張訂單`；`payments`、`warning` 是 `null`；401；`expectContract`。[AC-09, AC-16, R11]
- [x] **T7 客人取消** — `cancelOrderTx(tx, orderId, fromStatuses, reason)`（條件式更新狀態 → 依 `variantId` 加回庫存）、`cancelByCustomer`、`app/api/orders/[orderNo]/cancel/route.ts`。先寫 `tests/integration/orders-cancel.test.ts`：AC-07（狀態、原因、`cancelledAt`、庫存加回）；AC-08（`PAID` → 409、庫存不變）；別人的 → 404 且沒被改；同一張同時取消兩次 → 一個 200、一個 409、庫存只加回一次；cookie 沒帶 Origin → 403；`expectContract`。[AC-07..AC-09]
- [x] **T8 逾時取消** — `expireOverdueOrders(now, 200)`（plan §3.4.2）、`app/api/cron/expire-orders/route.ts`（plan §3.4.4：`timingSafeEqual`、沒設定或太短的 `CRON_SECRET` → 500、不符 → 401 `沒有權限`）、`vercel.json`（`* * * * *`）、`.env.example` 加 `CRON_SECRET`。先寫 `tests/integration/orders-expire.test.ts`：`AC-11` 31 分鐘 → 取消、原因 `付款逾時，系統自動取消`、庫存加回；29 分鐘、剛好 30 分鐘、`PAID` 的不動；同時跑兩次 → 只加回一次；排程和客人取消同時 → 只加回一次；超過 200 張時只處理最舊的 200 張。`tests/integration/cron-expire.test.ts`：沒帶／錯的密鑰 → 401 `沒有權限` 且沒有被取消；`CRON_SECRET` 沒設定 → 500 且沒有被取消；對的 → 200 `{ cancelled: N }`；`expectContract`。做完跑 `npm run build`，確認 `/api/cron/expire-orders` 是動態（`ƒ`），不是 build 時產生的。[AC-11]
- [x] **T9 畫面：結帳、我的訂單、明細** — `app/checkout/page.tsx`（姓名、手機帶入會員資料，plan §3.8；001 沒有讀會員資料的 service 就補一個只回姓名、手機的）、`components/orders/CheckoutForm.tsx`（按「前往付款」→ `POST /api/orders` → `startPayment(orderNo)`；005 之前 `startPayment` 只轉到明細頁；送出後停用按鈕）、`app/orders/page.tsx`、`app/orders/[orderNo]/page.tsx`（狀態中文；待付款顯示 `請在 HH:MM 前付款` 和「取消訂單」）、`CartView` 加「前往結帳」（有不能買的行時停用）、頁首加「我的訂單」。寫之前先查 `node_modules/next/dist/docs/`（Server Component 讀 session、`<Suspense>`、`cacheComponents`）。先寫 `tests/e2e/orders.spec.ts`：`AC-17` 結帳頁已填好姓名、手機，地址空白；`AC-02` 結帳成功 → 訂單明細、金額 980；`AC-16` 列表和明細顯示 `待付款`；`AC-18` 待付款顯示付款期限、取消後不顯示；`AC-07` 明細頁取消 → `已取消`；`AC-12` 手機填 `0212345678` → 畫面顯示 `手機格式不正確`；`smoke: 我的訂單列表`；`smoke: 有不能買的行時不能結帳`。做完跑 `npm run build`。[AC-02, AC-07, AC-12, AC-16..AC-18]
- [x] **T10 安全審查** — 用 `security-reviewer` 審 `app/api/orders/**`、`app/api/cron/**`、`lib/services/orders.ts`、結帳頁讀會員資料的部分（IDOR／R9、CSRF、排程密鑰的比對與沒設定時的行為、金額只用資料庫價格、log 有沒有印出收件人資料）。發現的問題列成新任務，不在這個任務裡改。[全部]
  - 審查結果（2026-12-15，審 commit `3e69628`）：沒有高、中嚴重度問題。IDOR／R9、CSRF、排程密鑰、金額、log、結帳頁只送出姓名和手機，這幾項都檢查過，沒有問題。低嚴重度問題 1 個，列成 T11。另有 2 點備註：
    - N1（資訊，**已決定不處理**，見開頭「已決定」）：`lib/auth/cron.ts:20` 先比長度，從回應時間理論上能推出密鑰長度。密鑰是 32 字元以上的亂數，可以接受。想消除的話，可以兩邊先做 SHA-256 再用 `timingSafeEqual` 比。
    - N2（**已決定暫不處理**，記在規格 §7 待釐清，是已知風險）：有人反覆下單不付款，就能每 30 分鐘佔住最後幾包庫存。
- [x] **T11 收件資料含 NUL 字元回 400** — 目前 `receiverName`、`receiverAddress`、`note` 含 `\u0000` 時，PostgreSQL 存不進去，會回 500。比照 001 R8a v1.6（`lib/validation/auth.ts` 的 `noNul`），在 `lib/validation/orders.ts` 的 `text()` 和 `note` 加檢查，回 `資料格式不正確`（規格 v1.3 錯誤訊息表的最後一行）。plan §3.6 的表也要補這一行，plan 開頭「對應規格」改成 v1.3。先在 `tests/unit/order-validation.test.ts` 加姓名、地址、備註各一個含 NUL 的案例，在 `tests/integration/orders-create.test.ts` 加一個 400 且沒建立訂單、庫存不變的案例。[AC-15；T10 F1，對應 security-checklist S9]

## 交給其他規格的事（不在這份清單做）
- **005-ecpay**：
  - 付款通知把訂單改成 `PAID` 要用條件式更新（`where: { status: 'PENDING_PAYMENT' }`），才不會跟逾時取消互相蓋掉（plan §3.4.3）。
  - 產生付款表單時用 `isOverdue()` 檢查，超過 30 分鐘就用 `cancelOrderTx` 當場取消並回 409（005 R7、AC-11；plan §3.4.5）。
  - 把 004 的 `startPayment(orderNo)` 換成真的付款（建付款表單 → 送到綠界），並補 004 `AC-19` 的 Playwright 測試（結帳按一次到綠界；plan §3.8）。
  - 付款 409 的訊息文字（005「待釐清」）寫 plan 時問林店長。
- **006-admin**：管理員取消呼叫 `cancelOrderTx(tx, orderId, ['PENDING_PAYMENT', 'PAID'], 原因)`；plan 要定「SKU 不能改」（004 plan §6 T-Q6）。
- **部署**：Vercel Pro；production 設 `CRON_SECRET`（32 字元以上），preview 不設、接獨立的資料庫（T-Q5）；資料庫連線池（plan §5）；部署後確認 cron 紀錄是 200（網址有轉址會一直失敗）。

## 驗收紀錄
- （`/acceptance 004-orders` 的結果、需要手動驗收的 AC 怎麼驗的）
- AC-19 要等 005 完成才能驗收。

# 004 訂單：技術計畫

> 對應規格 **v1.3**（005-ecpay v1.2）。規格寫「做什麼」，這份寫「怎麼做」。不可以違反 `specs/constitution.md`。
> API 欄位以 `specs/contracts/openapi.yaml`（1.5.0）為準（`POST /api/orders`、`GET /api/orders`、`GET /api/orders/{orderNo}`、`POST /api/orders/{orderNo}/cancel`、`GET /api/cron/expire-orders`）。
> 狀態：**定稿**（2026-12-15）。§7 的問題都已回答，決定見 §6。
> **§8 是上線後的變更：到店自取**（規格 v2.2、006-admin v3.1、003-cart v1.5、契約 1.7.1、ADR-003；2026-12-20）。§1～§7 是 v1.x 的設計，除了 §8 寫明要改的地方，其他照舊。

## 1. 做法摘要
下單是**一個交易**：先拿這位會員的購物車鎖（跟 003 同一把 advisory lock），讀資料庫的購物車，檢查下架，再**一項一項用條件式更新扣庫存**（`stock >= 數量` 才扣），扣完讀目前售價寫快照、建訂單、清購物車。任何一步失敗就整個交易復原（R4、AC-04）。
防超賣靠 PostgreSQL 的列鎖：兩個人同時扣最後一包時，第二個人的 UPDATE 會等第一個人的交易結束，再用**最新的庫存**重新判斷條件，所以只會有一個人扣成功（§3.1）。
訂單明細存下單當時的名稱、規格、單價、數量、小計；訂單存金額與收件資料。之後商品改名、改價、下架、刪規格都不影響舊訂單（§3.3）。
逾時取消由 Vercel Cron 每分鐘呼叫 `/api/cron/expire-orders`；**每分鐘只有 Pro 方案可以，Hobby 一天只能一次，而且 Hobby 不能用在商業用途**，所以用 Pro（§3.4、§6 T-Q1）。每張訂單各自用「狀態還是待付款才改」的條件式更新，所以排程重複、重疊、跟客人取消或付款通知同時發生都不會重複加回庫存。
不需要新的 migration：`orders`、`order_items` 和 `stock >= 0` 的 CHECK 在 init migration 裡就已經有了（§2）。

## 2. 檔案
| 層 | 檔案 | 做什麼 |
| -- | ---- | ------ |
| 資料庫 | 不新增 migration | `orders`、`order_items`、`(status, created_at)` 索引、`product_variants_stock_check CHECK (stock >= 0)`、`order_items_quantity_check` 都在 `20261214182312_init`。SKU 不存快照（§6 T-Q6），所以不用加欄位 |
| 契約 | `lib/contract/openapi.d.ts` | 契約 1.5.0 之後重新產生：`npm run contract:types` |
| 狀態規則 | `lib/orders/status.ts` | 純函式：`canChangeTo(from, to)`（狀態圖的 5 個箭頭，AC-10）、`STATUS_LABELS`（規格 §4 的中文，AC-16）、`CANCEL_REASONS = { customer: '客人取消', timeout: '付款逾時，系統自動取消' }`、`PAYMENT_TIMEOUT_MINUTES = 30`、`paymentDeadline(createdAt)`、`isOverdue(createdAt, now)`（005 R7 也用） |
| 訂單編號 | `lib/orders/order-no.ts` | `newOrderNo(now)`：`CS` + 台北時間 `yyMMdd` + `crypto.randomInt` 6 碼（R10） |
| 訊息 | `lib/orders/messages.ts` | `ORDER_MESSAGES`：規格錯誤訊息表的 11 句（含收件資料的 5 句）；`資料格式不正確` 引用 `COMMON_MESSAGES` |
| 型別 | `lib/types.ts` | 補 `OrderSummary`、`OrderDetail`、`OrderItem`、`CheckoutRequest`、`ExpireOrdersResult`（從 `lib/contract/openapi.d.ts` 取） |
| 請求檢查 | `lib/validation/orders.ts` | zod：`checkoutRequest`（姓名、手機 `^09\d{8}$`、地址、備註；§3.6）、`orderNoParam`（不是 `^CS\d{12}$` → 404） |
| service | `lib/services/orders.ts` | `createOrder(userId, input)`、`listOrders(userId)`、`getOrder(userId, orderNo)`、`cancelByCustomer(userId, orderNo)`、`expireOverdueOrders(now, limit)`；共用的 `cancelOrderTx(tx, orderId, fromStatuses, reason)` 給 006 後台取消用 |
| service | `lib/services/cart.ts` | 把 `lockCart` 匯出（或搬到 `lib/services/locks.ts`），下單和購物車用同一把鎖（§3.2） |
| API | `app/api/orders/route.ts`（POST、GET）、`app/api/orders/[orderNo]/route.ts`（GET）、`app/api/orders/[orderNo]/cancel/route.ts`（POST） | 只做 `requireUser(req)` → zod → service → `ok(...)`，包在 `handle()` |
| 排程 API | `app/api/cron/expire-orders/route.ts`（GET） | 驗 `Authorization: Bearer ${CRON_SECRET}`（§3.4.4）→ `expireOverdueOrders(new Date(), 200)` → `ok({ cancelled })` |
| 排程設定 | `vercel.json`（新的） | `{ "crons": [{ "path": "/api/cron/expire-orders", "schedule": "* * * * *" }] }`；Hobby 方案用這個設定會**部署失敗**（§3.4.1） |
| 環境變數 | `.env.example` | 加 `CRON_SECRET=""`（至少 16 字元的亂數，Vercel 文件建議；這份計畫要求 32 字元以上，跟 `JWT_SECRET` 一樣） |
| 頁面 | `app/checkout/page.tsx`、`components/orders/CheckoutForm.tsx` | 結帳頁：顯示資料庫購物車（沿用 `getCart`）+ 收件資料表單，姓名、手機帶入會員資料（R12，§3.8）；按「前往付款」打 `POST /api/orders`，成功後接著付款（§3.8） |
| 頁面 | `app/orders/page.tsx`、`app/orders/[orderNo]/page.tsx`、`components/orders/*` | 我的訂單列表、明細（狀態中文、待付款顯示 `請在 HH:MM 前付款`（R13）和「取消訂單」按鈕）；明細頁的「前往付款」按鈕在 005 做 |
| 頁面 | `components/cart/CartView.tsx` | 會員購物車加「前往結帳」（有不能買的行時停用，§3.5） |
| 測試工具 | `tests/integration/helpers/order-fixtures.ts` | 建訂單（可指定 `createdAt`、狀態）、讀庫存 |

不在這份計畫：付款表單與付款通知（005）；後台出貨、完成、管理員取消（006，但會呼叫這裡的 `cancelOrderTx`）。

## 3. 關鍵設計

### 3.1 防止超賣：兩個客人同時搶最後一包
**做法：條件式扣庫存（constitution §3），不先查再扣。**

```ts
const { count } = await tx.productVariant.updateMany({
  where: { id: line.variantId, deletedAt: null, stock: { gte: line.quantity } },
  data: { stock: { decrement: line.quantity } },
});
if (count === 0) throw new BizError(409, `${productName} ${variantName} 庫存不足`);
```

**為什麼這樣就不會超賣**（PostgreSQL 預設的 READ COMMITTED）：
1. 庫存 1。A、B 同時下單，各自的交易都執行上面那句 UPDATE。
2. A 先拿到這一列的列鎖，扣成 0，還沒 commit。
3. B 的 UPDATE 碰到同一列，**等** A 的交易結束。
4. A commit 之後，B 不是用它一開始看到的 1，而是**重新讀最新的那一版（0）再判斷一次** `stock >= 1` → 不成立 → `count = 0` → B 丟 409，B 的整個交易復原。
5. 如果 A 是因為**別的品項**庫存不足而 rollback，B 重新判斷時看到的還是 1 → B 成功。這正好是 AC-04 + AC-05 要的結果。

所以不用 `SELECT … FOR UPDATE`，也不用把交易等級拉到 SERIALIZABLE（那樣會多出「序列化失敗要重試」的處理）。

**其他防線**：
- 資料庫 `CHECK (stock >= 0)`（init migration）：程式有 bug 時交易失敗（500），而不是存進負數。
- **避免死結**：一張訂單有多個品項時，**依 `variantId` 由小到大扣**。A 買（甲、乙）、B 買（乙、甲）時兩邊都先鎖甲，不會互相等待。取消加回庫存也照同樣順序（§3.4）。
- **同一位會員重複送出**（連點兩下、兩個分頁）：下單一開始先拿這位會員的購物車鎖（§3.2）。第一個請求清空購物車之後，第二個請求拿到鎖時讀到的是空的購物車 → 400 `購物車是空的`，不會成立兩張訂單。前端送出後也會停用按鈕。
- **購物車在結帳途中被改**：購物車的寫入（003 的 `addItem`／`setQuantity`／`mergeCart`）跟下單拿同一把鎖，不會在讀購物車和清購物車之間被插進一筆。

**錯誤的檢查順序**（規格 R4 v1.2：只報一項、下架先報；§6 T-Q3）：
1. 購物車是空的 → 400 `購物車是空的`（AC-01）。
2. 依購物車的順序（`createdAt asc, id asc`，跟購物車頁一樣）找第一個「商品下架或規格已刪除」的行 → 400 `<商品名稱> 已下架，請從購物車移除`。規格已刪除也用這句（R4、AC-13）。
3. 依 `variantId` 扣庫存，第一個扣不下去的 → 409 `<商品名稱> <規格名稱> 庫存不足`。只報**一項**（R4、AC-14）；這一項不一定是購物車畫面上的第一項（已接受）。

第 2 步是讀出來檢查的，管理員剛好在同一瞬間把商品下架的話，這張訂單還是會成立。這跟「下架前一秒下單」沒有差別，接受。

### 3.2 下單（`createOrder`，R1～R6、R10）
```
prisma.$transaction(async (tx) => {
  lockCart(tx, userId)                          // 跟 003 同一把：pg_advisory_xact_lock(3003, userId)
  rows = 讀這位會員的 cart_items（join 規格、商品）
  空的 → 400；有下架／已刪除 → 400（§3.1）
  依 variantId 排序，逐項 updateMany 扣庫存；count = 0 → 409
  重新讀這些規格的 price、name 和商品 name     // 扣完之後這些規格列被我們鎖著，價格在 commit 前不會被改
  明細 = { productId, variantId, productName, variantName, unitPrice, quantity, subtotal = unitPrice × quantity }
  金額 = calcTotals(明細)                       // 003 的 lib/cart/rules.ts，運費規則只有一份（R2、003 R5）
  建 orders + order_items（status PENDING_PAYMENT，orderNo = newOrderNo(now)）
  刪掉這位會員全部的 cart_items                  // R6；能走到這裡代表每一行都下單了
})
→ 回傳 OrderDetail
```
- **價格**：規格 R2 說用「目前的規格售價」。價格在扣完庫存之後才讀，因為這時規格列已經被這個交易鎖住，管理員同時改價會等我們 commit，所以快照的價格就是「成立那一刻」的價格。
- **金額不相信瀏覽器**：`POST /api/orders` 的 body 只有收件資料（R1、契約 `CheckoutRequest`），多送的欄位被 zod 丟掉。
- **訂單編號撞號**（R10）：一天 100 萬個號碼，小店撞到的機率很低，但 `order_no` 有 unique。撞到時 PostgreSQL 會讓整個交易失敗，所以在**交易外面**重試：抓 Prisma 的 unique 錯誤（`P2002`，而且是 `order_no`）→ 整個 `createOrder` 再跑一次，最多 3 次，第三次還撞就 500。重跑是安全的，因為前一次已經完整 rollback。
- **台北日期**：`yyMMdd` 用 `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' })` 算，不用伺服器的時區（Vercel 是 UTC，台北 00:00～08:00 下的單日期會錯）。
- **cookie 登入的 POST** 由 `requireUser` 檢查 Origin（ADR-002），跟購物車一樣。

### 3.3 下單時存哪些快照（R3、US-4、AC-03）
原則：**會計、客人、綠界以後要看的數字和名稱，都存在訂單自己身上**；商品資料表只留「這是哪個商品」的參照，不拿來顯示舊訂單。

| 存在哪 | 欄位 | 為什麼 |
| ---- | ---- | ---- |
| `order_items` | `product_name`、`variant_name` | 商品改名、規格改名之後，舊訂單還是顯示當時的名字（AC-03） |
| `order_items` | `unit_price` | 改價之後，舊訂單還是當時的單價（AC-03） |
| `order_items` | `quantity`、`subtotal` | 小計直接存，不每次重算，報表加總跟客人看到的一定一樣 |
| `order_items` | `product_id`、`variant_id` | 參照，不是快照：取消時加回庫存要知道加到哪個規格；006 報表的「分類銷售額」依商品**目前**的分類（006 R7）也靠它。外鍵是 `RESTRICT`，加上商品只下架、規格只軟刪除（constitution §6、006 R2），參照永遠有效 |
| `orders` | `items_amount`、`shipping_fee`、`total_amount` | 運費規則（滿 1000 免運）以後改了，舊訂單的金額不變；005 建付款時 `payments.amount = total_amount`，綠界通知回來用它核對（005 AC-05） |
| `orders` | `receiver_name`、`receiver_phone`、`receiver_address`、`note` | 收件資料是這張訂單的，會員以後改自己的姓名、手機不影響 |
| `orders` | `created_at` | 逾時 30 分鐘從這裡算（§3.4） |
| `orders` | `cancelled_at`、`cancel_reason`、`paid_at` 等 | 狀態變化的時間與原因 |

**刻意不存的**：
- 商品圖片：訂單頁不顯示圖（規格 §3「不做」，§6 C-Q7）。
- SKU：先不存（§6 T-Q6）。SKU 全站唯一、刪除也不釋放（006 R2），用 `variant_id` 查得到；寫 006 的 plan 時要定「SKU 不能改」，如果之後決定可以改、會計又要當時的 SKU，再加欄位和 migration。
- 分類：006 R7 已經決定報表用商品**目前**的分類，不存。
- 會員的 email、姓名：訂單已經有收件資料；會員資料以 `user_id` 參照。

### 3.4 逾時沒付款的訂單怎麼取消（R8、AC-11）

#### 3.4.1 Vercel 的排程限制（2026-12-15 查 Vercel 官方文件）
來源：`vercel.com/docs/cron-jobs`（頁面標示 2026-09-16 更新）、`/cron-jobs/usage-and-pricing`（2026-07-15）、`/cron-jobs/manage-cron-jobs`（2026-08-11）、`/functions/limitations`（2026-08-24）、`vercel.com/legal/terms`（2026-10-19）、`vercel.com/pricing`。

| 項目 | Hobby（免費） | Pro |
| ---- | ---- | ---- |
| 最短間隔 | **一天一次**。設定比一天一次更頻繁的排程，**部署會失敗**（錯誤訊息：`Hobby accounts are limited to daily cron jobs…`） | **每分鐘一次** |
| 準不準時 | 在指定的那個小時內**任何時間**（±59 分） | 在指定的那一分鐘內 |
| 商業用途 | 服務條款第 4 條：Hobby 只能用於「personal or non-commercial use」。條款裡**查不到**「商業用途」的定義；這是賣東西的網站，我判斷屬於商業用途 | 可以 |
| 價格 | $0 | 價格表寫 $20/月，以開發者席位計（每位 $20/月） |

兩個方案都一樣的：
- 一個專案最多 100 個 cron job；時區固定 **UTC**（`* * * * *` 不受影響）。
- **只在 production 部署執行**，preview 部署不會跑。
- Vercel 對 production 網址送 **HTTP GET**，user-agent 是 `vercel-cron/1.0`；專案有設 `CRON_SECRET` 環境變數時，會帶 `Authorization: Bearer <CRON_SECRET>`。每個部署用的是**部署那時**的 `CRON_SECRET`，改了要重新部署才生效。
- **盡力送達（best effort）**：可能**漏掉**某一次（不會留下紀錄）、可能**同一次送兩次**、前一次還沒跑完就可能**同時跑第二個**；失敗**不重試**；**不跟隨轉址**（回 3xx 就當作結束）。
- 執行時間限制跟一般 Function 一樣：Hobby 預設與上限 300 秒；Pro 預設 300 秒、上限 800 秒。
- 文件把 Cron Jobs 標成「legacy」，說之後會遷移到新的「Schedules」功能；上線前要再查一次。

**查不到／沒有查的**：
- Vercel 條款裡「商業用途」的定義：**查不到**。
- 不用 Vercel Cron 的替代方案（GitHub Actions 排程、外部排程服務、資料庫的 `pg_cron`）的實際限制：這次**沒有查**，下面只列出來，不當作已確認的事實。
- 雲端 PostgreSQL 要用哪一家、連線數上限：還沒決定，**沒有查**（§5）。

**結論（已決定，§6 T-Q1）**：規格 R8 的「每分鐘檢查一次」只有 **Pro 方案**做得到，而且 Hobby 本來就不能拿來架商店（接案工程師也查過條款第 4 條）。用 **Vercel Pro + Vercel Cron 每分鐘**，費用林店長負擔（規格 R8 v1.2）。
不採用的替代方案：
- Hobby + 外部排程服務每分鐘打 API：可以繞過排程限制，但 Hobby 不能用在商業用途的問題還在，而且多一個要管的外部服務和密鑰。
- 資料庫的 `pg_cron` 直接在資料庫裡取消：要看雲端 PostgreSQL 有沒有支援；更重要的是取消和加回庫存的規則會寫在 SQL 裡，違反 constitution §2（商業規則只寫在 `lib/services/`）。

#### 3.4.2 取消一張逾時訂單（`expireOverdueOrders(now, limit)`）
1. 找出 `status = PENDING_PAYMENT` 而且 `created_at < now - 30 分鐘` 的訂單，舊的先，最多 `limit`（200）張。用得到 init migration 的 `(status, created_at)` 索引。「超過」30 分鐘：剛好 30:00 的不取消，30:00.001 才取消。
2. **每張訂單各自一個交易**（一張失敗不影響別張）：
   ```ts
   const { count } = await tx.order.updateMany({
     where: { id, status: 'PENDING_PAYMENT' },          // 條件式：還是待付款才改
     data: { status: 'CANCELLED', cancelledAt: now, cancelReason: '付款逾時，系統自動取消' },
   });
   if (count === 0) return;                             // 已經被別人改了（客人取消、付款成功、另一個排程），什麼都不做
   // 讀這張訂單的明細，依 variantId 由小到大把數量加回 product_variants.stock
   ```
3. 回傳取消了幾張。超過 200 張的，下一分鐘繼續（正常一分鐘不會有這麼多）。

這段跟客人取消（R7）、管理員取消（006 R5）是同一個函式 `cancelOrderTx(tx, orderId, fromStatuses, reason)`，只差允許的起始狀態和原因。`canChangeTo()` 檢查起始狀態，條件式更新保證同時發生時只有一個人改得到。

#### 3.4.3 為什麼重複、重疊、同時發生都安全
| 情況 | 結果 |
| ---- | ---- |
| Vercel 同一次送兩次、或前一次沒跑完又來一次 | 兩邊都找到同一張訂單，但只有一邊的條件式更新 `count = 1`，只加回一次庫存。不需要另外的分散式鎖 |
| Vercel 漏掉一次 | 下一分鐘的那次會補上（條件是「超過 30 分鐘」，不是「剛好 30 分鐘」） |
| 排程取消和客人取消同時發生 | 同上，誰先 commit 誰的原因留下來 |
| 排程取消和綠界付款通知同時發生 | **要求 005 的通知處理也用條件式更新**（`where: { status: 'PENDING_PAYMENT' }` 才改成 `PAID`）。排程先贏 → 通知走 005 R5（付款記 `PAID`、訂單維持 `CANCELLED`、後台警告）；通知先贏 → 排程 `count = 0`，不取消 |
| 加回庫存的規格已經被軟刪除、或商品已下架 | 照樣加回（庫存數字是對的；要不要賣由上下架決定） |

#### 3.4.4 排程 API（`GET /api/cron/expire-orders`）
- 一開始就讀 `Authorization` header，跟 `Bearer ${process.env.CRON_SECRET}` 用 `crypto.timingSafeEqual` 比（長度不同直接當不符）。
  - `CRON_SECRET` 沒設定或少於 32 字元 → 500，log 寫「CRON_SECRET 未設定」，**不執行**（不能因為忘了設定就變成誰都能打）。
  - 沒帶或不符 → 401 `沒有權限`（用 `FORBIDDEN_MESSAGE` 那句；不用 `請先登入`，這不是會員登入），不執行。契約 1.5.0 已經寫進去（§6 T-Q2）。
- 只能用 GET（Vercel Cron 只送 GET）。GET 會改資料，所以**一定**要先驗密鑰；它不吃 cookie、不靠 Origin，跟會員 API 是兩套。
- **Next 16 + `cacheComponents: true`**：GET 的 Route Handler 如果沒有讀到 runtime 資料，會在 build 時被**預先產生**（`node_modules/next/dist/docs/app/guides/migrating-to-cache-components.md`「Route Handlers (`GET`)」）。這支一開始就讀 header，應該是動態的；T8 做完要看 `npm run build` 的輸出確認它是 `ƒ`（動態），不是 `○`。
- 回傳 `{ code: 200, message: 'OK', data: { cancelled: N } }`，log 也記 N，部署後在 Vercel 的 cron 紀錄看得到有沒有在跑（失敗不會重試，要靠人看）。
- 本機開發沒有 Vercel Cron：用 `curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/expire-orders` 手動打；測試直接呼叫 service（§4）。

#### 3.4.5 排程沒跑到的那一兩分鐘
排程最快每分鐘一次，還可能漏一次，所以「超過 30 分鐘、還沒被取消」的訂單最多會多存在一兩分鐘：這段時間它的庫存還沒加回、客人看到的狀態還是「待付款」。庫存晚一兩分鐘回來可以接受；**付款不行**：客人在 30:30 按「前往付款」，付到一半訂單被取消，就變成 005 R5 的人工退款。
所以 005 的「產生付款表單」**除了狀態，也檢查 `created_at` 有沒有超過 30 分鐘**：超過就當場呼叫同一個 `cancelOrderTx` 取消（原因「付款逾時，系統自動取消」）並回 409。已經寫進 005 規格 R7、AC-11（v1.2，§6 T-Q4），由 005 實作；004 提供 `isOverdue()` 和 `cancelOrderTx()`。
在 30 分鐘內開始付款、付完時已經超過的，照 005 R5 人工處理，不另外限制（§6 C-Q2）；明細頁顯示付款期限（R13）讓客人知道要在什麼時候前付完。

### 3.5 購物車頁和結帳頁的關係
- 003 的購物車頁會把不能買的行標出來、不算金額（003 R11）。有不能買的行時，「前往結帳」按鈕停用並提示先處理；就算直接打 API，`createOrder` 也會擋（§3.1），所以客人實際付的金額一定是所有行都能買時的金額（003 plan §3.5 的結論）。
- 結帳頁顯示的金額是讀頁面當下的價格；按下送出時價格剛好被改，訂單用**送出那一刻**的價格，不另外比對（規格 R2 v1.2，§6 C-Q8）。客人在綠界付款頁會看到實際金額。

### 3.6 請求檢查（`checkoutRequest`）
| 欄位 | 規則 | 錯誤 |
| ---- | ---- | ---- |
| `receiverName` | 去掉前後空白後 1～20 字 | 400 `請填寫收件人姓名`／`收件人姓名最多 20 字`（AC-15） |
| `receiverPhone` | 去掉前後空白後 `^09\d{8}$` | 400 `手機格式不正確`（AC-12）；沒給或空白也是這句 |
| `receiverAddress` | 去掉前後空白後 1～200 字 | 400 `請填寫收件地址`／`收件地址最多 200 字`（AC-15） |
| `note` | 選填；去掉空白後是空字串就存 `null`；≤ 200 字 | 400 `備註最多 200 字` |
| body 不是 JSON、不是物件；欄位型別不對（例如姓名是數字） | | 400 `資料格式不正確` |
| `receiverName`、`receiverAddress`、`note` 含 NUL 字元（`\u0000`） | 去掉空白後、檢查「沒填」之前先擋（比照 001 R8a 的 `noNul`）；PostgreSQL 存不進 NUL，不擋會變 500。手機不另外檢查：含 NUL 一定不符合 `^09\d{8}$`，照手機規則回 `手機格式不正確` | 400 `資料格式不正確`（規格 v1.3，T11） |

- 好幾個欄位都錯時，照表的順序回第一個（姓名 → 手機 → 地址 → 備註），跟畫面上的欄位順序一樣。
- 「手機沒給或空白」用 `手機格式不正確`：規格沒有「請填寫手機」這句，不自己加。

- 「字」用 `[...str].length`（Unicode 字元數）算，跟 PostgreSQL `VARCHAR(n)` 算字元的方式一致；不用 `str.length`，因為 emoji 等字元在 JavaScript 算 2，會跟資料庫對不上（§5）。
- 多送的欄位（`items`、`totalAmount`…）直接丟掉，不報錯（R1）。

### 3.7 查訂單與客人取消（R7、R9、R11）
- `listOrders`、`getOrder`、`cancelByCustomer` 一律 `where: { orderNo, userId }`；找不到或不是自己的都回 404 `找不到這張訂單`（R9、constitution §4）。路徑的 `orderNo` 格式不對也是 404（不透露格式）。
- 列表：新的在前（`createdAt desc, id desc`），`itemCount = Σ quantity`（R11），一次全部回傳（規格 §3 不分頁）。
- `statusLabel` 用 `STATUS_LABELS`（規格 §4，AC-16；契約 1.5.0 列成 enum）。
- 時間：契約說「ISO 本地時間」，轉成台北時間 `2026-12-14T15:30:00`（不帶時區）。
- 客人取消：`cancelOrderTx(tx, orderId, ['PENDING_PAYMENT'], '客人取消')`；`count = 0` 時重新讀狀態，不是待付款 → 409 `只有待付款的訂單可以取消`（AC-08）。取消已逾時但排程還沒跑到的訂單：照樣成功，原因「客人取消」。
- 回傳給客人的 `OrderDetail`：`payments`、`warning` 一律 `null`（契約寫「只有後台會填」）。
- 付款期限（R13、AC-18）：明細頁用 `paymentDeadline(createdAt)` 算出台北時間 `HH:MM`，只在 `PENDING_PAYMENT` 顯示。契約不加欄位，畫面用 `createdAt` 自己算（同一個 `lib/orders/status.ts` 函式，伺服器和畫面算法一致）。

### 3.8 結帳頁：帶入會員資料、按一次到綠界（R12、AC-17、AC-19）
- **帶入**：`app/checkout/page.tsx`（Server Component）用 session 的會員 id 呼叫既有的會員 service 取姓名、手機，當表單的預設值；地址空白。會員沒填手機就空白。送出的資料**不回寫**會員資料（R12）。要確認 001 的 service 有沒有「讀自己的會員資料」的函式，沒有就在 `lib/services/auth.ts` 補一個只回姓名、手機的（不回 `passwordHash`，constitution §2）。
- **按一次到綠界**（規格 §1、005 §3 第 1 步）：`CheckoutForm` 按「前往付款」：
  1. `POST /api/orders` → 失敗就在表單上顯示訊息（400／409），購物車不變。
  2. 成功 → 呼叫共用的 `startPayment(orderNo)`：`POST /api/orders/{orderNo}/payments/ecpay` → 用隱藏表單 POST 到綠界。明細頁的「前往付款」（005）也用同一個函式。
  3. 第 2 步失敗（網路、409）：訂單已經成立、購物車已清空，所以**轉到訂單明細頁**，讓客人在那裡再按「前往付款」或取消，不留在結帳頁（留在結帳頁再按一次會得到 `購物車是空的`）。
- **005 還沒做之前**：`startPayment` 先只轉到訂單明細頁。AC-19 的 Playwright 測試在 005 完成後才加（tasks.md「交給其他規格的事」）。

## 4. 測試計畫
| AC | 測試檔 | 種類 |
| -- | ------ | ---- |
| AC-01 | `tests/integration/orders-create.test.ts` | 資料庫：空購物車 → 400 `購物車是空的`、沒有訂單 |
| AC-02 | 同上 | 資料庫：450 × 2 → 小計 900、運費 80、總額 980、`PENDING_PAYMENT`、`orderNo` 符合 `^CS\d{12}$`、日期是台北時間；`expectContract` |
| AC-03 | 同上 | 資料庫：下單後改商品名、規格名、價格 → `GET /api/orders/{orderNo}` 還是舊的 |
| AC-04 | 同上 | 資料庫：兩項、第二項庫存不夠 → 409 `<商品> <規格> 庫存不足`；第一項庫存不變；沒有訂單；購物車不變 |
| AC-05 | `tests/integration/orders-concurrency.test.ts` | 資料庫：兩位會員同時買庫存 1 的規格（`Promise.all`）→ 一個 200、一個 409、庫存 0、只有一張訂單；再加一個「10 位會員搶庫存 3」→ 剛好 3 張、庫存 0；「A 買（甲、乙）、B 買（乙、甲）同時」不死結 |
| AC-06 | `orders-create.test.ts` | 資料庫：成功後 `cart_items` 沒有這位會員的資料 |
| AC-07 | `tests/integration/orders-cancel.test.ts` | 資料庫：取消 → `CANCELLED`、原因 `客人取消`、`cancelledAt` 有值、庫存加回 |
| AC-08 | 同上 | 資料庫：`PAID` 的訂單取消 → 409 `只有待付款的訂單可以取消`，庫存不變 |
| AC-09 | `orders-get.test.ts`、`orders-cancel.test.ts` | 資料庫：查／取消別人的訂單、不存在的、格式不對的 → 404 `找不到這張訂單`；別人的訂單沒有被改 |
| AC-10 | `tests/unit/order-status.test.ts` | 單元：5 × 5 = 25 種組合，只有 5 個是 true |
| AC-11 | `tests/integration/orders-expire.test.ts` | 資料庫：31 分鐘前的待付款 → 取消、原因 `付款逾時，系統自動取消`、庫存加回；29 分鐘的、剛好 30 分鐘的不動；`PAID` 的不動；同時跑兩次 → 庫存只加回一次；排程和客人取消同時 → 庫存只加回一次 |
| AC-11（排程 API） | `tests/integration/cron-expire.test.ts` | 資料庫：沒帶／錯的密鑰 → 401 且沒有訂單被取消；`CRON_SECRET` 沒設定 → 500 且沒有被取消；對的密鑰 → 200 `{ cancelled: N }` |
| AC-12 | `tests/unit/order-validation.test.ts` + `orders-create.test.ts` | 單元：`0212345678` → `手機格式不正確`；資料庫：400、沒有訂單 |
| AC-13 | `orders-create.test.ts` | 資料庫：商品下架、規格已刪除各一個 → 400 `<商品> 已下架，請從購物車移除`；沒有訂單、庫存沒被扣、購物車不變 |
| AC-14 | `orders-create.test.ts` | 資料庫：兩項都不足 → 409，訊息是其中一項（依 `variantId` 第一個）的 `<商品> <規格> 庫存不足` |
| AC-15 | `order-validation.test.ts` + `orders-create.test.ts` | 單元：只有空格 → `請填寫收件人姓名`；地址 201 字 → `收件地址最多 200 字`；其他三句；emoji 算 1 字；資料庫：400、沒有訂單 |
| AC-16 | `order-status.test.ts` + `orders-get.test.ts` + `orders.spec.ts` | 單元：五個中文；資料庫：`statusLabel`；Playwright：列表和明細顯示 `待付款` |
| AC-17 | `orders.spec.ts` | Playwright：會員資料有姓名、手機 → 結帳頁已經填好、地址空白；沒有手機的會員 → 手機空白 |
| AC-18 | `order-status.test.ts` + `orders.spec.ts` | 單元：`paymentDeadline` 14:05 → `14:35`、23:50 → `00:20`（台北時間）；Playwright：待付款顯示 `請在 HH:MM 前付款`，取消後不顯示 |
| AC-19 | `orders.spec.ts`（005 完成後） | Playwright：結帳按「前往付款」→ 瀏覽器到了綠界測試環境的網址（或攔截那個表單 POST）；005 之前先測「成功 → 到訂單明細頁」，名稱用 `smoke:` |
| R11 | `orders-get.test.ts` | 資料庫：兩行（×2、×3）→ `itemCount = 5` |
| R10 | `tests/unit/order-no.test.ts` | 單元：台北 2026-12-14 23:59 / 2026-12-15 00:00（UTC 15:59 / 16:00）的日期碼；6 碼亂數補零 |
| 撞號重試 | `orders-create.test.ts` | 資料庫：注入固定的編號產生器讓前兩次撞號 → 第三次成功、庫存只扣一次 |
| 重複送出 | `orders-concurrency.test.ts` | 資料庫：同一位會員同時送兩次 → 一張訂單、另一個 400 `購物車是空的` |
| 下架 | `orders-create.test.ts` | 資料庫：下架 → 400 `<商品> 已下架，請從購物車移除`；規格已刪除 → 同一句；庫存都沒被扣 |
| 畫面 | `tests/e2e/orders.spec.ts` | Playwright：`AC-02` 從購物車結帳、看到訂單明細和金額；`AC-07` 在明細頁取消；`AC-12` 手機格式錯顯示訊息；`smoke: 我的訂單列表` |
| 全部 API | 每個整合測試都呼叫 `expectContract` | 契約（200 和錯誤都驗） |

AC-05 的並行測試要確認測試用的 Prisma 連線池至少有測試的並行數量，否則請求會排隊、測不到真正的同時。

## 5. 風險
- **Vercel 方案**：已決定用 Pro（§6 T-Q1）。如果哪天降回 Hobby，`vercel.json` 的每分鐘排程會讓部署失敗，R8 也做不到。
- **快到期才付款**：在 30 分鐘內開始付款、付完已超過的，照 005 R5 人工退款（§6 C-Q2，已接受）。
- **排程漏跑、晚跑沒有通知**：Vercel 失敗不重試、漏掉不留紀錄。最壞的情況是取消晚了幾分鐘；§3.4.5 讓付款那一步自己再檢查一次。上線第一週每天看一次 Vercel 的 cron 紀錄。
- **網域轉址**：Vercel Cron 不跟隨轉址。如果 production 網址設定了轉址（例如沒有 www 轉到 www），排程會一直失敗而且不重試。部署後確認 cron 紀錄是 200。
- **preview 部署不跑排程**：preview 接獨立的資料庫、也不設 `CRON_SECRET`（§6 T-Q5），所以 preview 上的待付款訂單不會被自動取消，手動打排程 API 也只會回 500。逾時取消在本機（`.env` 設 `CRON_SECRET`，手動 curl）和整合測試驗證。
- **連線池**（003 plan §5、T12 延續）：下單先開交易、再排隊等購物車鎖，然後鎖住規格列直到 commit。熱門商品開賣的瞬間，很多人同時下單會在同一列排隊，每個人占一條連線。Vercel 上每個 Function 實例各有自己的連線池，總數可能超過雲端 PostgreSQL 的上限。部署前要決定資料庫供應商和是否用連線池服務（PgBouncer 之類的 transaction 模式；advisory xact lock 和互動式交易在 transaction 模式下可以用，但要實測），並給 `$transaction` 設 `maxWait`／`timeout`。
- **訂單編號洩漏下單量**：日期 + 亂數，看不出流水號，風險低；但 6 碼亂數可以被猜，所以 R9（不是自己的回 404）一定要做對，T10 安全審查會檢查。
- **字數**：JavaScript 的 `str.length` 跟 PostgreSQL 的字元數在 emoji 上不一樣；算錯方向的話，超過 `VARCHAR` 長度時資料庫會丟錯變成 500。§3.6 用 `[...str].length`，T2 的單元測試要有 emoji 的例子。
- **Cron Jobs 標成 legacy**：Vercel 說之後要遷移到 Schedules，上線前再查一次文件。

## 6. 已決定（2026-12-15）
林店長決定（規格 004 升 v1.2、005 升 v1.2、契約 1.5.0，commit `spec(004-orders,005-ecpay): v1.2 …`）：
- **C-Q1**：(a) 結帳頁按「前往付款」一次就到綠界；訂單頁的「前往付款」給付款失敗或中途離開時用（規格 §1、005 §3；§3.8）。
- **C-Q2**：照現在的規格，快到期才付款、通知在取消之後才到的，照 005 R5 人工處理；靠 T-Q4（付款前再檢查）和 C-Q11（顯示期限）減少（規格 §7；§3.4.5）。
- **C-Q3**：好幾項有問題時只報一項（規格 R4、AC-14；§3.1）。
- **C-Q4**：規格被刪除也用 `<商品名稱> 已下架，請從購物車移除`（規格 R4、AC-13；§3.1）。
- **C-Q5**：收件資料的訊息用建議的五句（規格錯誤訊息表、AC-15；§3.6）。
- **C-Q6**：狀態中文 `待付款`、`已付款`、`已出貨`、`已完成`、`已取消`（規格 §4、AC-16；契約 `statusLabel` enum）。
- **C-Q7**：訂單頁不顯示商品圖片（規格 §3「不做」；§3.3）。
- **C-Q8**：價格以送出那一刻為準，不另外比對（規格 R2；§3.5）。
- **C-Q9**：我的訂單不分頁（規格 §3「不做」；§3.7）。
- **C-Q10**：(b) 姓名、手機帶入會員資料，地址空白（規格 R12、AC-17；§3.8）。
- **C-Q11**：待付款訂單的明細頁顯示 `請在 HH:MM 前付款`（規格 R13、AC-18；§3.7）。

接案工程師決定：
- **T-Q1**：Vercel Pro + Vercel Cron 每分鐘，費用林店長負擔；接案工程師自己查過條款第 4 條（Hobby 只能個人或非商業用途）（規格 R8；§3.4.1）。
- **T-Q2**：排程 API 寫進契約 1.5.0：`cronSecret` 驗證、200 `{ cancelled }`、401 `沒有權限`、500（§3.4.4）。
- **T-Q3**：接受「庫存不足的那一項依 `variantId` 第一個，不一定是畫面上第一個」（§3.1）。
- **T-Q4**：付款前檢查逾時寫進 005 規格 R7、AC-11（§3.4.5）。
- **T-Q5**：preview 接獨立的資料庫；`CRON_SECRET` 只設在 production（§5）。
- **T-Q6**：SKU 先不存快照，不加 migration；006 的 plan 要定「SKU 不能改」（§3.3）。
- **T-Q7**：一次最多取消 200 張，每張各自一個交易（§3.4.2）。

還沒定（不擋 004）：付款相關 409 要顯示的訊息文字（005 規格「待釐清」），寫 005 的 plan 時問林店長。客戶確認截圖（`specs/004-orders/客戶確認/`）之後補。

## 7. 問題原文（2026-12-15 已回答，決定見 §6）

### 客人看得到的（多半要問林店長）
- **C-Q1 「前往付款」按一次就到綠界嗎？** 規格 §1 說結帳頁按「前往付款」就成立訂單；005 §3 又說客人在**訂單頁**按「前往付款」。是 (a) 結帳頁按一次：成立訂單後直接跳綠界（訂單頁的同名按鈕是付款失敗時再付一次用），還是 (b) 結帳頁按「確認下單」→ 進訂單頁 → 再按「前往付款」？**建議 (a)**，少一步，客人比較不會下了單忘了付。這會影響 004 的結帳頁和 005 的流程說明。
- **C-Q2 30 分鐘快到時還能不能付款？** 客人在第 29 分鐘按「前往付款」，在綠界頁面花了 3 分鐘，付款通知回來時訂單已經被取消 → 依 005 R5 要人工退款。選項：(a) 剩不到 N 分鐘（例如 10 分鐘）就不讓付、請客人重新下單；(b) 照現在的規格，接受偶爾人工退款；(c) 按「前往付款」時把期限延長。綠界信用卡付款頁本身的時間限制**這次沒有查**，ADR-001 只寫了林店長的判斷。**建議 (a)**，N 等查完綠界付款頁的時限再定；而且不管選哪個，超過 30 分鐘的一定不讓付（§3.4.5）。被擋時要顯示什麼訊息也要定。
- **C-Q3 好幾項庫存不足時，告訴客人一項還是全部？** 規格的訊息格式是一項（`<商品名稱> <規格名稱> 庫存不足`）。**建議只報第一項**（照規格），客人改完再送會看到下一項。
- **C-Q4 規格被刪除（不是整個商品下架）時，結帳的訊息？** 規格只有「已下架」這一句。**建議用同一句** `<商品名稱> 已下架，請從購物車移除`，跟 003 購物車頁的顯示一致。
- **C-Q5 收件資料其他欄位錯誤時的訊息？** 規格只有 `手機格式不正確`。姓名沒填、姓名超過 20 字、地址沒填、地址超過 200 字、備註超過 200 字要顯示什麼？**建議**：`請填寫收件人姓名`、`收件人姓名最多 20 字`、`請填寫收件地址`、`收件地址最多 200 字`、`備註最多 200 字`。要改規格的錯誤訊息表（小版本）。
- **C-Q6 訂單狀態的中文？** 契約只有 `待付款` 這個例子。**建議**：`待付款`、`已付款`、`已出貨`、`已完成`、`已取消`。
- **C-Q7 訂單頁要不要顯示商品圖片？** 契約的 `OrderItem` 沒有圖。要的話用商品**目前**的圖（不存快照）或另存快照，都要改契約。**建議不顯示**。
- **C-Q8 結帳頁看到的價格跟送出時不同怎麼辦？** 只有店長剛好在那一刻改價才會發生。**建議不擋**，用送出那一刻的價格（規格 R2），客人在訂單頁和綠界付款頁都會看到正確金額才付錢。如果要擋，請求要多帶「看到的總額」，契約要改。
- **C-Q9 我的訂單要不要分頁？** 契約一次回全部。**建議這一版不分頁**（小店，每位客人訂單不多）。
- **C-Q10 「填一次收件資料就好」（US-1）是什麼意思？** (a) 一張訂單只填一次（現在的規格，每次結帳都要填）；(b) 預先帶入會員資料的姓名、手機；(c) 記住上一張訂單的收件資料。**建議 (b)**：姓名、手機帶入會員資料，地址空白；(c) 要多一個 API 或改契約。
- **C-Q11 待付款的訂單要不要顯示「請在 HH:MM 前付款」？** 規格沒寫。**建議顯示**（明細頁），可以減少逾時取消和 C-Q2 的情況。

### 技術的
- **T-Q1 Vercel 用 Pro 方案？** 每分鐘的排程只有 Pro 可以，Hobby 也不能用在商業網站（§3.4.1）。Pro 價格表寫 $20/月（以開發者席位計）。費用誰出要跟林店長談。**建議 Pro + Vercel Cron 每分鐘**。不用 Pro 的話，要改規格 R8（例如改成「排程 + 下單、付款時順便檢查」）或另外查外部排程服務的限制。
- **T-Q2 排程 API 要不要寫進 `openapi.yaml`？** 規格 R8 有寫路徑，但契約裡沒有。**建議寫進去**（`GET /api/cron/expire-orders`、`security: bearer`、200 `{ cancelled }`、401、500），跟規格同一個 commit；401 的訊息**建議** `沒有權限`（`FORBIDDEN_MESSAGE` 那句，不用 `請先登入`，這不是會員登入）。
- **T-Q3 錯誤的檢查順序**（§3.1）：先依購物車順序檢查下架 → 再依 `variantId` 扣庫存、報第一個扣不下去的。庫存不足的那一項是「依 `variantId` 第一個」，不一定是購物車畫面上第一個。可以接受嗎？要照畫面順序報，就得在扣之前先讀一次庫存（只為了挑訊息，不影響正確性）。**建議接受**。
- **T-Q4 付款前檢查逾時寫在 005**（§3.4.5）：「產生付款表單時超過 30 分鐘就當場取消並回 409」要寫進 005 的 plan；要不要也寫進 005 規格 R7（小版本）？**建議寫進規格**，因為這是客人看得到的行為。
- **T-Q5 preview 部署的資料庫**：preview 要接獨立的資料庫，不接正式的？另外 `CRON_SECRET` 只設在 production 環境？**建議都是**。
- **T-Q6 SKU 要不要存快照？** 要看管理員能不能改 SKU（006 沒寫）。不能改 → 不用存（用 `variant_id` 查得到）；能改而且會計要當時的 SKU → 加欄位和 migration。**建議先不存**，006 的 plan 決定 SKU 不能改。
- **T-Q7 一次最多取消 200 張**、每張各自一個交易：可以嗎？

## 8. v2.0 到店自取（上線後變更）
> 對應規格 **004 v2.2**（2026-12-20）、006-admin v3.1、003-cart v1.5、契約 **1.7.1**、ADR-003。網站已經上線，資料庫裡有真的訂單，所以這一節多寫了「資料表怎麼改、舊訂單怎麼辦、部署順序」（`specs/README.md` 變更流程第 5 點）。後台的部分見 `specs/006-admin/plan.md` §12。

### 8.1 做法摘要
- 訂單多一個欄位「取貨方式」`fulfillment_method`（`DELIVERY`／`PICKUP`），**NOT NULL DEFAULT 'DELIVERY'**；舊訂單不搬資料，自動是宅配（ADR-003、AC-30）。
- `OrderStatus` **不新增值**：自取重用 `SHIPPED`（可取貨）、`COMPLETED`（已取貨），可取貨時間、取貨時間存在 `shipped_at`、`completed_at`。中文、狀態圖都改成「看狀態 + 取貨方式」。
- 自取的運費一律 0（R2）、地址存空字串（資料庫加 CHECK 擋住「宅配卻沒有地址」）。
- **宅配的行為一個字都不變**：請求不帶 `fulfillmentMethod` 就是宅配，`canChangeTo()`、`STATUS_LABELS`、`checkoutRequest` 在宅配的結果跟現在一樣，原本 AC-01～AC-31 的測試**一個預期值都不改**（§8.7）。
- 005-ecpay 不用改（ADR-003「後果」）：付款金額是 `orders.total_amount`，自取就是小計。

### 8.2 資料表：新增一個 migration（不改舊的）
已經 commit 的 `20261214182312_init`、`20261215120000_admin_limits` **不能改**（constitution §6，`.claude/hooks/protect-files.mjs` 也會擋）。新增一個：

`prisma/schema.prisma`：
```prisma
/// 取貨方式（004 R15、ADR-003）
enum FulfillmentMethod {
  DELIVERY
  PICKUP
}

model Order {
  // …原本的欄位不動…
  /// 宅配或到店自取（004 v2.0）；舊訂單是 DELIVERY
  fulfillmentMethod FulfillmentMethod @default(DELIVERY) @map("fulfillment_method")
}
```

產生 migration：`npx prisma migrate dev --create-only --name pickup`（**只在本機資料庫**），打開產生的 `prisma/migrations/<時間>_pickup/migration.sql`，在最後**手動加 CHECK**（Prisma 的 schema 寫不出 CHECK，跟 init 的 `stock >= 0`、admin_limits 的 `price > 0` 一樣手動加）。人工確認整份 SQL 只有下面三句：
```sql
-- CreateEnum
CREATE TYPE "FulfillmentMethod" AS ENUM ('DELIVERY', 'PICKUP');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN "fulfillment_method" "FulfillmentMethod" NOT NULL DEFAULT 'DELIVERY';

-- 宅配一定要有地址（ADR-003）；自取的地址存空字串
ALTER TABLE "orders" ADD CONSTRAINT "orders_pickup_address_check"
  CHECK ("fulfillment_method" = 'PICKUP' OR "receiver_address" <> '');
```
- **為什麼舊程式照樣能跑**：舊程式（還沒部署新版之前）建訂單時不帶這個欄位 → 用預設值 `DELIVERY`；舊程式的地址一律必填 1～200 字 → CHECK 一定過。所以 migration 可以在新程式上線**之前**先跑（§8.4）。
- **跑多久、會不會鎖表**：PostgreSQL 11 以後，加「有常數預設值」的欄位只改資料表的定義，不重寫每一列；`ADD CONSTRAINT … CHECK` 要掃一次整張表確認舊資料都符合，期間會擋住寫入。上線一個月、一天十幾張單，`orders` 只有幾百列，一瞬間就完成，不另外用 `NOT VALID` 分兩步。
- **舊資料會不會讓 CHECK 失敗**：舊訂單都是宅配，地址必填（去空白後至少 1 字），理論上沒有空字串。部署前照樣先查一次（§8.4 第 2 步），不是 0 就停下來，不要跑 migration。
- **不加索引**：後台列表用取貨方式篩選（006 R10），資料量小，跟既有的條件一起查就夠。之後訂單多了再看。
- **測試資料庫**：`npm run test:db:prepare` 照常套用全部 migration；套完跑一次全部的 `npm run test:db`，確認 001～006 都還是綠的。

### 8.3 舊訂單怎麼辦
- **不搬資料**：`ALTER TABLE … DEFAULT 'DELIVERY'` 會讓所有舊訂單都是宅配，跟上線前一樣（AC-30）。地址、運費、狀態、時間欄位都不動。
- 舊訂單的中文、狀態圖、後台按鈕都照宅配，所以已經出貨的舊訂單照常可以完成、改物流單號。
- 部署後確認（§8.4 第 6 步）：`SELECT fulfillment_method, count(*) FROM orders GROUP BY 1;` 只有 `DELIVERY` 一列，張數跟部署前查的總數一樣。

### 8.4 部署順序
照 `docs/deploy.md` §2.3（只用 `prisma migrate deploy`、用直連網址、不放進 build）。一個人操作，選客人少的時間：

1. **備份**：確認正式資料庫的自動備份有開，**另外手動做一次**（供應商的快照，或 `pg_dump -Fc "$PROD_DIRECT_URL" > cafe-before-pickup.dump`），確認檔案大小合理、知道怎麼還原。沒有備份就不往下做。
2. **事前檢查**（直連網址，唯讀）：
   - `DATABASE_URL="$PROD_DIRECT_URL" npx prisma migrate status` → 只差 `<時間>_pickup` 這一個。
   - `SELECT count(*) FROM orders WHERE receiver_address = '';` → 必須是 0（否則 CHECK 會失敗，停下來）。
   - `SELECT count(*) FROM orders;` 記下總數（第 6 步對照）。
3. **`DATABASE_URL="$PROD_DIRECT_URL" npx prisma migrate deploy`**，再跑一次 `migrate status` 確認 up to date。這時線上還是舊程式，照常運作（§8.2）。
4. **部署新程式**：merge 到 main，讓 Vercel 部署 production。Vercel 是整個部署一起切換，不會有「新畫面 + 舊 API」同時在線上的情況。
5. **部署後冒煙**（production）：
   - 舊訂單：我的訂單、後台列表、明細照常，取貨方式都顯示「宅配」。
   - 結帳頁看得到「取貨方式」、預設宅配；選到店自取時地址欄不見、運費 0。
   - R14 還沒開放結帳的話（`線上購物即將開放`），自取下單在 preview 測，production 不測下單。
6. **資料確認**：`SELECT fulfillment_method, count(*) FROM orders GROUP BY 1;`（§8.3）。

**出問題怎麼退**：
- migration 失敗（第 3 步）：PostgreSQL 的 DDL 在交易裡，失敗就整個沒套用；看錯誤訊息修好後再跑。**不要**手動改 `_prisma_migrations`。
- 新程式有問題（第 4 步之後）：用 Vercel 的 Instant Rollback 回到上一版程式，**資料庫不退**（新欄位對舊程式沒有影響，§8.2）。要注意：退回舊程式之後，這段時間建立的**自取訂單在舊程式眼裡是宅配**（地址是空的、後台會出現「出貨」按鈕），要記下這些訂單編號，人工處理，修好再部署。**不要**為了退版刪掉欄位（會失去取貨方式的資料）；真的要拿掉，另外寫一個新的 migration。
- 資料壞了才用第 1 步的備份還原（會失去備份之後的新訂單，最後手段）。

### 8.5 哪些程式要改
| 層 | 檔案 | 改什麼 |
| -- | ---- | ------ |
| 資料庫 | `prisma/schema.prisma`、新的 `prisma/migrations/<時間>_pickup/` | §8.2；`npx prisma generate` 產生 `FulfillmentMethod` |
| 契約 | `lib/contract/openapi.d.ts` | 1.7.1 已經在規格 commit 重新產生；`npm run contract:check` 要過 |
| 型別 | `lib/types.ts` | `OrderSummary`、`OrderDetail`、`CheckoutRequest` 從契約取，多 `fulfillmentMethod` |
| 狀態規則 | `lib/orders/status.ts` | `canChangeTo(from, to, method = 'DELIVERY')`：宅配用原本的 `TRANSITIONS`（**不動**），自取用 `PICKUP_TRANSITIONS`（多 `SHIPPED → CANCELLED`）；`statusLabel(status, method = 'DELIVERY')`：自取的 `SHIPPED`、`COMPLETED` 回「可取貨」「已取貨」，其他照 `STATUS_LABELS`（`STATUS_LABELS` 保留、內容不變，宅配和 005 照用）；`pickupHoldUntil(shippedAt)`：台北日期 + 天數，回 `保留到 M/D（星期）`（§8.6） |
| 取貨資訊 | `lib/orders/pickup.ts`（新） | `PICKUP_INFO`：規格「取貨資訊」的 4 行文字，結帳頁和明細頁共用，一字不差 |
| 請求檢查 | `lib/validation/orders.ts` | §8.6。原本的 `checkoutRequest` 的四個欄位定義**不改**，改名成宅配用的 `deliveryFields`，外面包一層先看 `fulfillmentMethod` |
| service | `lib/services/orders.ts` | `createOrder`：存 `fulfillmentMethod`；自取 `receiverAddress = ''`、`shippingFee = 0`、`totalAmount = itemsAmount`（`calcTotals` 照舊算小計，運費依取貨方式；宅配照 `calcTotals` 不變）。`toSummary`／`toDetail`：多 `fulfillmentMethod`、`statusLabel` 改用 `statusLabel(status, method)`。`cancelOrderTx` 加第 6 個參數 `method?`：沒給時照宅配的圖檢查 `fromStatuses`、`where` 不加條件（客人取消、逾時只動 `PENDING_PAYMENT`，兩種圖都允許，**呼叫端不用改**）；有給時照那張圖檢查、`where` 多 `fulfillmentMethod: method`（006 取消可取貨的自取訂單用） |
| API | `app/api/orders/route.ts` 等 | 不用改（照樣 zod → service）；確認 GET 的回應有 `fulfillmentMethod` |
| 畫面 | `components/orders/CheckoutForm.tsx`、`app/checkout/page.tsx` | 「取貨方式」兩個選項（預設宅配）；自取時藏地址欄、顯示 `PICKUP_INFO`、運費 0、總額 = 小計（R12、AC-28）；送出時帶 `fulfillmentMethod`；**自取時不送 `receiverAddress`**。換回宅配時**剛剛填的地址留著**（R12 v2.2） |
| 畫面 | `app/orders/page.tsx`、`app/orders/[orderNo]/page.tsx`、`components/orders/format.ts` | 列表、明細的狀態用 API 的 `statusLabel`；明細顯示「取貨方式」；自取：不顯示地址、物流單號，顯示 `PICKUP_INFO`、可取貨時間、取貨時間（R17～R19、AC-29）、`保留到 …`（只在明細頁、自取「可取貨」時；R18 v2.2） |
| 畫面（005） | `app/orders/[orderNo]/result/page.tsx`、`components/orders/PaymentResult.tsx` | 有用 `STATUS_LABELS`：改用 `statusLabel(status, method)`（付款完通常是 `PAID`，兩種一樣，但不要留著只看狀態的寫法）；005 的測試不改 |
| 畫面（003） | `components/cart/CartView.tsx`（和訪客購物車） | 003-cart v1.5 R12：`到店自取不用運費`（003 AC-21）。003 的 tasks.md 沒有這個任務，放在 004 tasks T20 一起做 |
| 測試工具 | `tests/integration/helpers/order-fixtures.ts` | `createTestOrder` 多一個選填的 `fulfillmentMethod`（沒給是 `DELIVERY`，既有的測試不用改） |

不用改：`lib/services/payment.ts` 的付款邏輯（金額、狀態判斷照舊；ADR-003）、`expireOverdueOrders`、`cancelByCustomer`、排程 API、`vercel.json`。

### 8.6 關鍵設計
**請求檢查（收件資料、AC-21～AC-25、AC-32）**：一次只回第一個錯誤，順序是取貨方式 → 姓名 → 手機 → 地址 → 備註。
```ts
// 1. body 不是物件 → 資料格式不正確（跟現在一樣）
// 2. fulfillmentMethod：undefined → 'DELIVERY'；'DELIVERY' | 'PICKUP' → 照用；其他（null、'pickup'、1）→ 資料格式不正確
// 3. 宅配：deliveryFields（就是現在的 checkoutRequest 四個欄位，原封不動）
//    自取：同樣的 receiverName、receiverPhone、note；receiverAddress 換成
//          z.string({ error: 資料格式不正確 }).optional()  → 不 trim、不檢查 NUL 和長度 → transform 成 ''
// 4. 輸出 { fulfillmentMethod, receiverName, receiverPhone, receiverAddress, note }
```
- 用兩個 `z.object`（欄位順序一樣），依第 2 步的結果選一個 `parse`。不用 `discriminatedUnion`：`fulfillmentMethod` 可以不帶，而且錯誤要照欄位順序。
- 自取的地址不檢查 NUL 也安全：不存進資料庫（存 `''`），PostgreSQL 不會碰到 NUL。
- 舊程式的 `z.object` 會把不認識的 `fulfillmentMethod` 丟掉（當作宅配）。Vercel 是整個部署一起切換，不會有「新結帳頁送到舊 API」的情況（§8.4 第 4 步）。

**狀態規則**：`canChangeTo` 第三個參數有預設值 `'DELIVERY'`，所以現有的呼叫（`admin-orders.ts`、`payment.ts`、`orders.ts`）不改也是宅配的結果；AC-10 的 25 種組合測試**不改**，另外加 AC-27 的自取 25 種。

**保留期限（R18、AC-33）**：`pickupHoldUntil(shippedAt: Date)`：
- 用 `taipeiDateKey(shippedAt)`（`lib/orders/time.ts`，006 已經有）取台北日期，再用 `addDaysToDateKey` 加天數。天數是 **6**（按的那天算第 1 天，R18 v2.2），寫成一個常數。
- 星期用台北日期算（`日一二三四五六`），格式 `保留到 ${月}/${日}（${星期}）`；月、日**不補 0**（`1/3（日）`）。
- 契約不加欄位：明細頁拿 `shippedAt`（台北本地時間字串）用 `fromTaipeiLocalIso` 轉回來算，跟付款期限（R13）一樣伺服器和畫面共用同一個函式。
- 過了保留日期照樣顯示同一句（R18 v2.2）：函式只看 `shippedAt`，不拿現在時間比較。

**取消時的庫存（R18 v2.1）**：照 `cancelOrderTx` 現在的做法，所有明細的數量依 `variantId` 加回；不分現磨、整豆（林店長 2026-12-20）。商品下架、規格刪除也照樣加回（§3.4.3，既有行為）。

### 8.7 測試與規則
- **原本的 AC 測試預期值都不能改**（constitution §5）：004 AC-01～AC-31、006 AC-01～AC-49、003、005 的測試。宅配的測試照舊不帶 `fulfillmentMethod`。如果哪個舊測試因為這次的改動失敗，代表宅配的行為被改到了，要改程式，不是改測試。唯一的例外比照 006 tasks「已決定」2026-12-18：e2e **測試資料**（不是預期值）因為新的資料表限制要調整時，只改測試資料、在回報裡列出來。
- 改到資料表的任務（T12），打勾前要跑**完整的** `npm run e2e`，不只這個任務動到的。
- 新的 AC 測試名稱照 AC 編號開頭；預期值以規格為準，不要自己猜。

| AC | 測試檔 | 種類 |
| -- | ------ | ---- |
| AC-27、AC-26（中文） | `tests/unit/order-status.test.ts` | 單元：自取 25 種只有 6 個 true；宅配 25 種照 AC-10；`statusLabel` 10 種組合 |
| AC-21～AC-25、AC-32 | `tests/unit/order-validation.test.ts` + `tests/integration/orders-create.test.ts` | 單元：取貨方式、地址的各種組合與錯誤順序；資料庫：金額、`fulfillmentMethod`、地址 `""`、400 時沒建訂單、庫存與購物車不變、`expectContract` |
| AC-30 | `tests/integration/orders-get.test.ts` | 資料庫：用 SQL 建一張不指定 `fulfillment_method` 的訂單（模擬舊資料）→ `DELIVERY`、文字跟以前一樣 |
| CHECK | `tests/integration/orders-pickup-db.test.ts`（新） | 資料庫：直接 `INSERT` 宅配、地址 `''` → 違反 `orders_pickup_address_check`；自取、地址 `''` → 可以 |
| AC-26、AC-29、AC-31 | `orders-get.test.ts`、`orders-cancel.test.ts` | 資料庫：自取的 `statusLabel`；客人取消自取的待付款 → 成功，已付款、可取貨 → 409 |
| AC-33 | `tests/unit/order-status.test.ts` | 單元：台北 23:59:59 和 00:00:00 的邊界、跨月、跨年、個位數月日（例子見 tasks T21）；e2e 在 `orders-pickup.spec.ts`：明細頁顯示、過期照樣顯示、列表不顯示 |
| AC-28、AC-29、AC-26 畫面、003 AC-21 | `tests/e2e/orders-pickup.spec.ts`（新）、`tests/e2e/cart-member.spec.ts` | Playwright |

### 8.8 風險
- **退版時的自取訂單**（§8.4）：舊程式把它們當宅配，後台會出現「出貨」。退版後用 `SELECT order_no, status FROM orders WHERE fulfillment_method = 'PICKUP';`（直連網址，唯讀）找出來，人工處理。
- **`SHIPPED` 有兩種意思**（ADR-003 的代價）：之後新增任何判斷 `SHIPPED`、`COMPLETED` 的程式都要想自取。`security-reviewer` 審查（T22）要特別看有沒有漏掉。
- **後台和前台的中文不一致**：中文只從 `statusLabel(status, method)` 來，不要在畫面上自己寫 `'已出貨'`。T19 做完 `git grep "已出貨\|已完成"` 確認只剩 `status.ts` 和測試。

## 參考
- Vercel Cron Jobs：https://vercel.com/docs/cron-jobs 、https://vercel.com/docs/cron-jobs/usage-and-pricing 、https://vercel.com/docs/cron-jobs/manage-cron-jobs
- Vercel Function 限制：https://vercel.com/docs/functions/limitations
- Vercel 服務條款（Hobby 非商業用途，第 4 條）：https://vercel.com/legal/terms
- Vercel 價格：https://vercel.com/pricing

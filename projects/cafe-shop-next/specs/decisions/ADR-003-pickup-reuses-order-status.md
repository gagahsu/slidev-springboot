# ADR-003 到店自取不新增訂單狀態：重用 `SHIPPED`（可取貨）、`COMPLETED`（已取貨）

- 狀態：已採用（2026-12-20）
- 參與：你（接案工程師）；客人看得到的文字「可取貨」「已取貨」由林店長同意（LINE 2026-12-20）

## 背景
林店長要開放到店自取（004-orders v2.0、006-admin v3.0）。自取的訂單沒有「出貨」：付款後店裡把豆子準備好，按「可以取貨了」，客人到店拿走後再按「已取貨」。要決定這兩個階段在資料庫和 API 裡怎麼表示。

網站已經上線一個月，`orders.status` 是 PostgreSQL 的 enum `OrderStatus`（`PENDING_PAYMENT`、`PAID`、`SHIPPED`、`COMPLETED`、`CANCELLED`），API 的 `OrderStatus` 也是這五個值。宅配的行為、已經有的訂單都不能受影響。

## 選項
1. **新增狀態**（例如 `READY_FOR_PICKUP`、`PICKED_UP`）：意思最清楚；但
   - API 的 `OrderStatus` enum 變大，把狀態寫死判斷的呼叫方可能會壞，不符合「只新增、不改既有」；
   - 004 狀態圖、`canChangeTo()`、AC-10（25 種組合）、006 的報表（`PAID`／`SHIPPED`／`COMPLETED` 算營業額）、營運摘要、列表篩選、005 的「已付款、已出貨、已完成 → 這張訂單已經付款」都要改；
   - PostgreSQL 的 `ALTER TYPE … ADD VALUE` 有限制（新值不能在同一個交易裡使用），migration 要拆開。
2. **重用 `SHIPPED`、`COMPLETED`，再加一個「取貨方式」欄位**：自取的 `SHIPPED` 顯示「可取貨」、`COMPLETED` 顯示「已取貨」；狀態代表「進行到哪一步」，取貨方式決定「這一步叫什麼」。
   - 好處：資料表只新增一個有預設值的欄位；API 的 `OrderStatus` 不變；報表、摘要、005 的判斷都不用改。
   - 代價：同一個 `SHIPPED` 有兩種意思，畫面上的中文要看取貨方式；`shippedAt`、`completedAt` 對自取來說是「可取貨時間」「取貨時間」，欄位名稱不直覺；程式裡判斷 `SHIPPED` 的地方都要想一下自取的情況（例如出貨、改物流單號要擋自取）。

## 決定
選 2（接案工程師，2026-12-20；你同意影響分析的建議）。細節：
- 資料表：新增 `enum FulfillmentMethod { DELIVERY, PICKUP }`，`orders.fulfillment_method` **NOT NULL DEFAULT 'DELIVERY'**，舊訂單不搬資料（自動是宅配）。
- 自取的 `receiver_address` 存空字串（欄位維持 NOT NULL），加 CHECK：`fulfillment_method = 'PICKUP' OR receiver_address <> ''`。API 的 `receiverAddress` 型別不變，自取回 `""`。
- `OrderStatus` **不新增值**。中文名稱依取貨方式：`SHIPPED` 宅配「已出貨」、自取「可取貨」；`COMPLETED` 宅配「已完成」、自取「已取貨」（004-orders §4）。API 的 `statusLabel` enum 加「可取貨」「已取貨」（openapi 1.7.0）。
- 時間欄位重用：自取的可取貨時間存 `shipped_at`、取貨時間存 `completed_at`；`tracking_no` 一律 null。不新增 `ready_at`、`picked_up_at`。
- **狀態圖依取貨方式**：自取比宅配多一個箭頭 `SHIPPED → CANCELLED`（只有管理員可以），因為林店長要求「保留 7 天，真的不要就照現在的方式取消退款」（004-orders R18、006-admin R5）。宅配的五個箭頭與 AC-10 不變。

## 後果
- `canChangeTo()` 要多一個取貨方式的參數，**沒給時照宅配**，宅配的結果（AC-10）不變；自取照 004-orders AC-27。
- 狀態的中文不能只看狀態，要一起看取貨方式：`lib/orders/status.ts` 的中文名稱、我的訂單、後台列表與明細、篩選選項的文字（006-admin R10）都要改。
- 判斷 `SHIPPED` 的程式要檢查取貨方式：宅配的出貨、改物流單號要擋自取訂單；「可以取貨了」要擋宅配訂單（006-admin R4a）。
- 報表（006-admin R7、R8）照舊用 `PAID`／`SHIPPED`／`COMPLETED`，自取自動算進去，不用改；林店長也不要分開統計。
- 006-admin R6(1)「已付款後取消」的判斷用 `paidAt`（`lib/ecpay/warnings.ts`），取消可取貨的自取訂單一樣會顯示，不用改。
- 005-ecpay 不用改：自取的訂單一樣走綠界付款，`SHIPPED`／`COMPLETED` 照樣回「這張訂單已經付款」。
- 部署：這是上線後才改的需求，migration 只新增欄位與 CHECK，舊程式在 migration 跑完、新程式上線前照樣能用；部署順序（先備份 → `prisma migrate deploy` → 部署新程式）寫進 004-orders 的 plan.md（`specs/README.md` 變更流程第 5 點）。
- 如果以後自取要有宅配沒有的步驟（例如「已包好、等客人確認時間」），選 2 會不夠用，到時候再寫新的 ADR 取代這份。

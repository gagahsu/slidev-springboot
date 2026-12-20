# 006 管理後台：技術計畫

> 對應規格 **006 v2.0**、**002 v1.2**（2026-12-15）。規格寫「做什麼」，這份寫「怎麼做」。不可以違反 `specs/constitution.md`。
> 後台不進 `contracts/openapi.yaml`（規格開頭）：介面是 `/admin` 頁面 + Server Actions，回傳格式照 constitution §2 的 `AppResponse`。契約不用改（`imageUrl` 本來就是字串或 `null`）。
> 狀態：**定稿**（2026-12-15）。§10 的問題林店長和接案工程師都回答了，決定見 §6。規格審查（`review-2026-12-15.md`，25 項）的分類見 §9。
> **§12 是上線後的變更：到店自取**（規格 006 v3.1、004-orders v2.1、ADR-003；2026-12-20）。§1～§11 是 v2.x 的設計，除了 §12 寫明要改的地方，其他照舊。
> §3.7（Server Actions）、§3.8（Cache Components）已對照 `node_modules/next/dist/docs/`（next 16.5.1，2026-12-15 讀）寫成，出處寫在各點後面；`docs/` 開頭的路徑都是 `node_modules/next/dist/docs/` 底下。

## 1. 做法摘要
後台每個動作都是一個 Server Action，**第一行**就呼叫既有的 `requireAdminAction()`（`lib/auth.ts`），不是 `ADMIN` 就回 403 `沒有權限`；接著用 zod 整理表單，呼叫 `lib/services/admin-*.ts`，包成 `AppResponse`（constitution §2）。每一個 action 都有一個「`USER` 呼叫回 403、資料不變」的測試，另外有一個測試掃描所有後台 action 檔，確認第一行有權限檢查（§3.1）。
**管理員改庫存不會跟下單互相蓋掉**：庫存只用條件式更新寫（`where: { id, stock: 管理員看到的值 }`，規格 R2b），永遠不寫「讀出來再整個存回去」；改商品其他欄位時根本不碰 `stock` 欄位（§3.2）。
出貨、完成、取消都用「狀態還是 X 才改」的條件式更新，同時發生時只有一方成功、另一方 409（§3.4）；取消沿用 004 的 `cancelOrderTx`，向綠界查詢沿用 005 的 `queryTrade`／`applyQueryResult`（005 T14，還沒做）。
圖片存在 **Vercel Blob（public store）**：Vercel Function 的檔案系統是唯讀的，`public/uploads` 在正式環境寫不進去（§3.5）；002 R6 已改（v1.2）。照片在**瀏覽器先縮小**到長邊 1600 像素（規格 R3，§3.5.4），再送 Server Action；Server Action 的 body 上限調成 `'2100kb'`（§3.7.1）。
報表和營運摘要用 SQL 依**台北時間**分組，在資料庫裡加總（§3.6）。

## 2. 檔案
| 層 | 檔案 | 做什麼 |
| -- | ---- | ------ |
| 資料庫 | `prisma/schema.prisma` + **新的 migration** `admin_limits`（不改 `20261214182312_init`） | 見 §3.9：長度上限（`VARCHAR(n)`）、`price > 0` CHECK、新欄位 `orders.tracking_no_updated_at`（規格 R4：物流單號最後修改時間） |
| 權限 | `lib/auth.ts`（不改） | 沿用 `requireAdminPage()`（頁面）、`requireAdminAction()`（action） |
| 權限 | `lib/admin/action.ts`（新） | `runAdminAction(formData, schema, fn)`：「權限 → zod → service → `toErrorBody`」的共用流程（§3.1）。**不是** `'use server'` 檔 |
| 訊息 | `lib/admin/messages.ts`（新） | `ADMIN_MESSAGES`：規格 v2.0 錯誤訊息表與 R9 的訊息，一字不差；`沒有權限` 引用 `FORBIDDEN_MESSAGE`；`找不到這個商品`、`找不到這張訂單`、`資料格式不正確` 引用既有常數 |
| 警告（005 的程式） | `lib/ecpay/warnings.ts`（**改 005 T5 已完成的程式**） | `paymentWarnings(order, payments)` 改成規格 R6 v2.0 的三種：`order` 多傳 `paidAt`；`CANCELLED` + `paidAt` 有值 → (1) `已付款後取消，請到綠界後台退款`；`CANCELLED` + `paidAt` 是 `null` + 有 `PAID` 付款 → (2)；`PAID` ≥ 2 → (3)（§3.4.4）。`tests/unit/payment-warnings.test.ts` 的預期值照規格 v2.0 改（規格改了，不是為了讓測試通過） |
| 圖片（瀏覽器） | `lib/images/resize.ts`（新）、`components/admin/ImagePicker.tsx`（新） | 上傳前縮小（§3.5.4） |
| 請求檢查 | `lib/validation/admin.ts`（新） | zod：`productInput`（含規格清單）、`categoryInput`、`shipInput`、`cancelInput`、`reportRange`、`listQuery`；欄位規則見 §3.9 |
| 圖片 | `lib/images/sniff.ts`（新） | 純函式 `sniffImageType(bytes)`：看檔案開頭的位元組判斷 jpg／png／webp（§3.5） |
| 圖片 | `lib/images/store.ts`（新） | `ImageStore` 介面：`put(key, bytes, contentType)`、`delete(url)`；`BlobImageStore`（`@vercel/blob`，正式與 preview）、`LocalImageStore`（寫 `public/uploads/`，只給本機開發）、測試用的記憶體版。依 `IMAGE_STORE` 環境變數選 |
| service | `lib/services/admin-products.ts`（新） | `listAdminProducts`、`getAdminProduct`、`createProduct`、`updateProduct`（含規格清單、`minPrice` 重算）、`setVariantStock`、`setProductStatus`、`setProductImage`（§3.2、§3.3、§3.5） |
| service | `lib/services/admin-categories.ts`（新） | `createCategory`、`renameCategory`、`deleteCategory`、`reorderCategories`（R2a） |
| service | `lib/services/admin-orders.ts`（新） | `listAdminOrders`、`getAdminOrder`（含付款紀錄、`paymentWarnings`）、`shipOrder`、`updateTrackingNo`、`completeOrder`、`cancelByAdmin`、`queryPayment`、`applyPaymentQuery`（§3.4） |
| service | `lib/services/payment.ts`（005 T14 會加） | `queryTrade`、`applyQueryResult`：006 只呼叫，不改（§3.4.5） |
| service | `lib/services/admin-reports.ts`（新） | `dashboard(now)`、`salesReport(range)`（§3.6） |
| service | `lib/services/admin-users.ts`（新） | `listUsers(query)`：只 select 明確的欄位，沒有 `passwordHash`（constitution §2）；只列 `role = USER`（規格 v2.1 R10） |
| 時間 | `lib/orders/time.ts`（既有，補函式） | `taipeiDayRange(date)`、`taipeiDateKey(d)`：台北的一天 = UTC 前一天 16:00 到當天 16:00 |
| Server Actions | `app/admin/_actions/products.ts`、`categories.ts`、`orders.ts`、`payments.ts`（新，`'use server'`） | 每個 export 都是 `export async function xxxAction(prev, formData)`，第一行 `return runAdminAction(formData, schema, …)`（§3.1、§3.7.2） |
| 頁面 | `app/admin/page.tsx`（換掉暫時的那頁）、`app/admin/products/**`、`app/admin/categories/page.tsx`、`app/admin/orders/**`、`app/admin/users/page.tsx`、`app/admin/reports/page.tsx` | **每一頁**第一行 `await requireAdminPage()`，不只放 layout（001 plan §3.5 的做法） |
| 元件 | `components/admin/*` | 表單（`useActionState`）、規格清單編輯、圖片上傳、付款紀錄與警告、「向綠界查詢」 |
| 設定 | `next.config.ts` | `images.remotePatterns` 加 Blob 的網域；`experimental.serverActions.bodySizeLimit: '2100kb'`（§3.7.1） |
| 圖片 | `lib/images/limits.ts`（新） | `MAX_IMAGE_BYTES = 2_097_152`、`ACTION_BODY_LIMIT = '2100kb'`：畫面的預先檢查、伺服器檢查、`next.config.ts` 共用同一組數字（§3.7.1） |
| 環境變數 | `.env.example` | `IMAGE_STORE`（`blob`／`local`）；`BLOB_PUBLIC_HOST`（`<store-id>.public.blob.vercel-storage.com`，給 `remotePatterns`，§3.8.4）。Blob 的權限走 Vercel 連接 store 時自動加的 OIDC 變數，`.env` 不放 `BLOB_READ_WRITE_TOKEN`（§3.5.3） |
| 測試工具 | `tests/integration/helpers/admin-fixtures.ts`、`tests/helpers/admin-session.ts` | 建 ADMIN／USER、模擬 cookie 呼叫 action |

不在這份計畫：`queryTrade`／`applyQueryResult` 本身（005 T14）；付款通知（005）；前台商品頁（002）。

## 3. 關鍵設計

### 3.1 權限：每一個 Server Action 都檢查（constitution §4、001 R6／R8、AC-07、security-checklist S11）
**為什麼不能只靠頁面**：Server Action 編譯後是一個公開的 POST 端點，知道 action id 的人可以不經過 `/admin` 頁面直接呼叫。頁面擋了沒用。

**做法（三層）**：
1. **共用流程 `runAdminAction`**：每個後台 action 都寫成明確的 `export async function`（`use-server.md` 的寫法，§3.7.2），第一行就交給共用流程，權限檢查在讀表單之前：
   ```ts
   // app/admin/_actions/orders.ts
   'use server';
   export async function shipOrderAction(_prev: AdminState, formData: FormData): Promise<AdminState> {
     return runAdminAction(formData, shipInput, (input, admin) => shipOrder(input, admin.id));
   }
   ```
   `runAdminAction`（`lib/admin/action.ts`，不是 `'use server'` 檔）裡面依序：`requireAdminAction()` → 不是 ADMIN 回 `{ code: 403, message: '沒有權限', data: null }`（**不讀 formData、不碰資料庫**）→ zod → service → `refresh()` → 錯誤經 `toErrorBody()`（`redirect`／`notFound` 交還給 Next）。
   - `requireAdminAction()` 每次查資料庫確認帳號還在、角色以資料庫為準（ADR-002），所以 token 還沒過期但帳號被降級的人也擋得住。
   - 沒登入也回 403（001 R8 v1.5），不回 401。
2. **頁面**：`/admin/**` 每個 `page.tsx` 第一行 `await requireAdminPage()`（沒登入轉 `/login?next=/admin`、`USER` 看 403 頁）。layout 不算數：layout 在換頁時不一定重新執行。
3. **自動檢查**：
   - `tests/unit/admin-actions-guard.test.ts`：用 `import.meta.glob` 載入 `app/admin/_actions/*.ts` 的**每一個 export**，在「`requireAdminAction` 回 403」「`@/lib/db` 的 `prisma` 任何存取都丟錯」「`@/lib/images/store` 任何呼叫都丟錯」的 mock 下逐一呼叫（`new FormData()`），每一個都要回 `{ code: 403, message: '沒有權限', data: null }`，而且沒有碰到資料庫和圖片空間。新加的 action 忘了檢查權限，這個測試會紅；檔案數為 0 也算失敗（避免 glob 寫錯變成什麼都沒測）。
   - 每個 action 一個整合測試：`USER` 的 cookie 呼叫 → 403 `沒有權限`、資料表沒變；沒登入 → 403。這些是 AC-07 的測試，也是 001 AC-12 的延伸。
   - 每個 task 做完用 `security-reviewer` 審（S1、S3、S10、S11）。
- **CSRF**：Next 的 Server Action 會比對 `Origin` 與 `Host`；沒帶 `Origin` 時靠 `SameSite=Lax` cookie（ADR-002 後果／CSRF）。後台沒有例外，不設 `allowedOrigins`。
- **大量指派**（S3）：zod schema 只列允許的欄位；`status`、`minPrice`、`orderNo`、金額、`userId` 不從表單收。

### 3.2 管理員改庫存不會跟下單互相蓋掉（審查 #2、constitution §3）
**會出事的寫法**（不准用）：讀出規格 → 在記憶體改 → `update({ data: { stock: 表單的值, price, name } })`。管理員打開頁面時庫存 10，客人接著買走 3（變 7），管理員按儲存把 10 寫回去 → 多出 3 包，可能超賣。

**做法**：
1. **改商品（`updateProduct`）不碰 `stock`**。名稱、價格、規格名稱、排序用 `update`，`data` 裡**沒有** `stock` 欄位。價格的寫入會鎖住該規格列，跟下單扣庫存排隊（004 plan §3.2 已經是「扣完再讀價格」），不會互相覆蓋。
2. **庫存另外一個動作 `setVariantStock`**：林店長選 (A)「直接填現在有幾包」（§6 C-Q2，規格 R2b）。表單帶著畫面上看到的數字 `seenStock`：
   ```ts
   const { count } = await tx.productVariant.updateMany({
     where: { id: variantId, productId, deletedAt: null, stock: input.seenStock },
     data: { stock: input.newStock },
   });
   if (count === 0) → 重新讀：規格不存在或已刪除 → 404 `找不到這個商品`；否則 → 409 `庫存已經變動（目前 ${stock} 包），請重新整理後再改`
   ```
   客人在管理員按儲存之前下單了 → `stock` 已經不是 `seenStock` → 管理員收到 409，不會覆蓋。409 訊息裡的「目前 N 包」是重新讀到的數字，只是給店長參考；下一次送出還是要重新整理、帶新的 `seenStock`。
   （沒採用的 (B)「加減 N」：加用 `increment`、減用 `stock >= n` 的條件式更新，也安全，但店長要自己算差多少。）
3. **新增規格**的初始庫存直接寫（還沒有人能下單買它）。
4. **同時發生的順序**（PostgreSQL READ COMMITTED，同 004 plan §3.1）：
   | 情況 | 結果 |
   | ---- | ---- |
   | 管理員 (A) 跟客人下單同時；下單先 commit | 管理員的 UPDATE 等下單的列鎖放掉，再用最新的 `stock` 判斷 → 不等於 `seenStock` → 409 |
   | 管理員先 commit | 客人的 `stock >= n` 用新的數字判斷：夠就扣、不夠就 409 `庫存不足`（004） |
   | 兩個管理員同時改同一個規格 | 第二個 409（他看到的數字已經不是目前的） |
   | 管理員把庫存改成 0，同時有人下單 | 只有一邊成功；`CHECK (stock >= 0)` 是最後一道防線 |
   | 取消訂單加回庫存（`cancelOrderTx`）跟管理員 (A) 同時 | 加回是 `increment`，不會被蓋掉；管理員那邊會 409（數字變了）|
5. **避免死結**：一個交易裡要動好幾個規格時（`updateProduct` 改好幾個價格），**依 `variantId` 由小到大**處理，跟下單、取消同一個順序（004 plan §3.1）。
6. **測試**（`tests/integration/admin-stock-concurrency.test.ts`）：庫存 10，管理員 (A) `seenStock=10 → 20` 與客人下單買 3 用 `Promise.all` 同時跑，重複 20 次：結果只能是「庫存 7 + 管理員 409」或「庫存 17 + 下單成功」，**絕不能是 20 或 10**（審查草稿 AC-13）。另外先暫時把 `stock: input.seenStock` 條件拿掉，確認測試會紅（照 002 tasks.md 開頭的做法）。

### 3.3 商品與規格（R1、R2、AC-01、002 R4）
`updateProduct(productId, input)` 一個交易：
1. `SELECT … FROM products WHERE id = $1 FOR UPDATE`：同一個商品同時被兩個管理員編輯時排隊。找不到 → 404 `找不到這個商品`。
2. 送來的規格清單：
   - 有 `id` 的：必須屬於這個商品、而且沒被刪除；否則 400 `資料格式不正確`（正常畫面送不出來，只有竄改的請求會碰到；不透露那個 id 屬於誰）。
   - 清單裡的貨號先整理（去空白、轉大寫，規格 R2a），**清單內自己重複** → 409 `貨號 <貨號> 已經用過了`（不用等資料庫）。
   - 清單裡沒有的、目前沒被刪除的規格 → `deletedAt = now`（軟刪除）。
   - 沒有 `id` 的 → 新增，庫存用表單的初始值（還沒有人能買它）。貨號跟資料庫撞到（含已刪除的，`sku` unique 本來就包含軟刪除的列）→ 先用 `findFirst` 查一次給出訊息；同時有人搶同一個貨號時，Prisma `P2002`（`sku`）也轉成同一句 409，不能變成 500。
   - 規格清單是空的 → 400 `每個商品至少要有一個規格`（zod 就擋，不進交易）。
   - 有 `id` 的規格的 `stock` 欄位：zod schema **沒有這個欄位**，送來也丟掉（§3.2 第 1 點）。
3. **貨號建立後不能改**（規格 R2a）：有 `id` 的規格，送來的貨號跟資料庫不同 → 400 `資料格式不正確`（畫面上這個欄位是唯讀，只有竄改的請求會碰到）。所以訂單不用存貨號快照（004 plan T-Q6）。
4. 重算 `products.min_price` = 沒刪除的規格裡最低價（002 R4），**同一個交易**（002 plan §5 的要求）。
5. commit 後 `refresh()`。前台商品沒有快取，下一次請求就是新資料（§3.8.2）。
- 下架（R1）：`status = OFF_SHELF`，沒有刪除的 action。已經在購物車裡的，003／004 本來就會擋。
- 規格被軟刪除時，已在別人購物車的那一行：004 R4「規格被刪除也當作下架」已經處理。
- **AC-01**：新增商品兩個規格 SKU 都是 `ETH-250` → 409，商品沒有建立（交易整個 rollback）。

### 3.4 訂單：出貨、完成、取消、向綠界查詢（R4、R5、R6、R9）
全部用條件式更新；`count = 0` 時重新讀狀態決定回什麼（找不到 → 404；狀態不對 → 409）。

#### 3.4.1 出貨（R4、AC-03、AC-04）
```ts
updateMany({ where: { id, status: 'PAID' }, data: { status: 'SHIPPED', trackingNo, shippedAt: now } })
```
- `canChangeTo('PAID','SHIPPED')` 在 service 開頭再檢查一次（constitution §3）。
- 兩個管理員同時出貨 → 一個成功，另一個 `count = 0` → 409，物流單號只記第一個（審查草稿 AC-20）。
- 出貨和取消同時 → 誰先 commit 誰贏，另一個 409。
- 時間存 UTC（`timestamptz`），畫面顯示台北時間（審查 #13 的時區）。
- 錯誤：物流單號空白 → 400 `請填寫物流單號`（AC-17）；格式不對 → 400 `物流單號要是 1 到 30 個英文、數字或「-」`；狀態不對 → 409 `只有已付款的訂單可以出貨`（AC-03、AC-20）。

**修改物流單號**（規格 R4 v2.0、AC-31）：
```ts
updateMany({ where: { id, status: 'SHIPPED' }, data: { trackingNo, trackingNoUpdatedAt: now } })
```
`count = 0` → 404 或 409 `只有已出貨的訂單可以修改物流單號`。跟「完成」同時按：誰先 commit 誰贏，完成先贏的話改單號 409。不改 `shippedAt`。

#### 3.4.2 完成（R4、AC-16）
同上，`SHIPPED → COMPLETED`，記 `completedAt`；狀態不對 → 409 `只有已出貨的訂單可以完成`。

#### 3.4.3 管理員取消（R5、AC-05）
```
$transaction:
  SELECT status FROM orders WHERE id = $1 FOR UPDATE     // 先鎖訂單，知道是從哪個狀態取消
  找不到 → 404 `找不到這張訂單`
  status 不是 PENDING_PAYMENT／PAID → 409 `只有待付款或已付款的訂單可以取消`
  reason = 原因（去空白後 1～100 字）+ (status === 'PAID' ? '（已付款，我們會盡快退款給您）' : '')   // 規格 R5 v2.0
  cancelOrderTx(tx, id, [status], reason)               // 004 既有函式：條件式更新 + 依 variantId 加回庫存
```
- 為什麼先 `FOR UPDATE`：後綴要看「取消那一刻」是不是已付款。只用 `cancelOrderTx(['PENDING_PAYMENT','PAID'])` 不知道是哪個狀態被改到。
- **鎖的順序**：訂單列 → 規格列，跟 005 `createPayment`（先鎖訂單）、逾時排程（先改訂單）一致。付款通知是「付款列 → 訂單列」，不會反過來等，沒有循環。
- **取消待付款訂單後付款通知才到**（審查 #7、草稿 AC-21）：通知走 005 `applyPaymentResult`：付款改 `PAID`、訂單條件式更新 `count = 0` 不動（005 R5）；訂單的 `paidAt` 沒被寫（005 只在訂單從待付款改成已付款時寫），所以明細顯示 R6(2) 警告（AC-21）。006 不用另外寫程式，加一個整合測試。
- 管理員取消跟逾時排程、客人取消、付款通知同時 → 都是對同一列的條件式更新，只有一個成功；管理員輸了 → 409 `只有待付款或已付款的訂單可以取消`，或者訂單剛變成已付款，管理員取消到的就是 `PAID`（有後綴）。

#### 3.4.4 訂單明細的付款紀錄與警告（R6 v2.0、AC-08、AC-21、AC-22、AC-28）
- 列出所有 `payments`（`createdAt asc`）：編號、金額、狀態、`rtnCode`、`rtnMsg`、是否模擬、付款時間。
- **怎麼分辨 R6(1) 和 (2)，不加欄位**：訂單的 `paidAt` 只有在「待付款 → 已付款」那一刻寫入（005 `applyPaymentResult`），之後取消也不會清掉（004 `cancelOrderTx` 不動 `paidAt`）。所以：
  | 訂單 | 結論 |
  | ---- | ---- |
  | `CANCELLED`、`paidAt` 有值 | 取消前是已付款 → (1) `已付款後取消，請到綠界後台退款` |
  | `CANCELLED`、`paidAt` 是 `null`、有 `PAID` 的付款 | 取消前沒付款，之後才收到 → (2) `訂單已取消但收到付款，請人工處理（退款）` |
  | `PAID` 的付款 ≥ 2 | (3)，可以跟 (1)／(2) 同時 |
  (1)、(2) 互斥，因為 `paidAt` 只有一個值。
- 這是改 005 T5 已完成的 `paymentWarnings()`：參數 `order` 加 `paidAt`，回傳順序 (1)／(2) 在前、(3) 在後。005 的單元測試（`tests/unit/payment-warnings.test.ts`）照規格 v2.0 改預期值、補 (1) 的測試，跟改程式放在同一個任務（tasks T2）。目前只有單元測試呼叫它，005 的 route 沒有用到，不影響客人。
- 列表的 `需人工處理`（R10）：`listAdminOrders` 用 SQL 算出同樣的三個條件（`status = 'CANCELLED' AND (paid_at IS NOT NULL OR EXISTS(PAID 付款))`，或 `PAID` 付款 ≥ 2），不要把每張訂單的付款都撈回來。列表和明細的判斷要一致：tasks T9 的測試用同一組資料同時測兩邊。

#### 3.4.5 向綠界查詢、照查詢結果更新（R9、AC-09、AC-10）
- 「向綠界查詢」action → `queryTrade(merchantTradeNo, now)`：**只讀，不改資料**。畫面顯示狀態、金額、綠界交易編號、付款時間；檢查碼不符 → `查詢結果驗證失敗`，不顯示內容。
- 「照查詢結果更新」action **只送 `paymentId`**，不送查詢結果；service `applyQueryResult(paymentId, now)` 自己**重新查一次**（005 plan §3.5），驗檢查碼 → `TradeStatus = 1` → 核對金額 → `applyPaymentResult`（跟付款通知同一個函式、同一套條件式更新）。所以按兩次、或跟真的通知同時到，都只處理一次（AC-09）。
- 「同一套規則」實際套用的是：重新查詢、驗檢查碼、核對金額、只處理一次（條件式更新）、訂單照 005 R4／R5（審查 #20；規格 R9 v2.0 已列出步驟）。表單、`MerchantID`、欄位格式那幾步是 notify 才有的，不套用。
- **006 需要 005 T14 的 `queryTrade` 回傳「哪一種結果」**，不能只丟一般的 Error，畫面才分得出 R9 的四種訊息。006 對 005 T14 的要求（寫進 006 tasks「相依」；005 T14 還沒做，做的時候照這個介面）：
  | `queryTrade` 回傳 | 什麼時候 | 006 顯示 |
  | ---- | ---- | ---- |
  | `{ kind: 'ok', tradeStatus: 'UNPAID'｜'PAID'｜'NOT_ESTABLISHED', amount, tradeNo, paymentDate }` | 檢查碼對、`TradeStatus` 是 `0`／`1`／`10200095` | 狀態、金額、交易編號、付款時間 |
  | `{ kind: 'mac_error' }` | 回應的檢查碼不對 | `查詢結果驗證失敗` |
  | `{ kind: 'rejected' }` | 綠界回 HTTP 403（太早查） | `綠界目前不能查詢，請 30 分鐘後再試` |
  | `{ kind: 'network_error' }` | 連線失敗、逾時（`fetch` 設 10 秒逾時）、其他非 200 | `查詢失敗，請稍後再試` |
  | `{ kind: 'unrecognized' }` | 回應不是表單也不是 JSON、`TradeStatus` 不是三種值 | `查詢結果無法辨識，請到綠界後台查看` |
  `applyQueryResult` 同樣回傳 `{ kind: 'applied' }`、`{ kind: 'already' }`（條件式更新 `count = 0`）、`{ kind: 'amount_mismatch' }`、`{ kind: 'not_paid', tradeStatus }`，或上表的錯誤種類。如果 005 T14 已經用別的形式做完，006 T11 先加一層轉換，不改 005 的測試。
- 006 的 service（`lib/services/admin-orders.ts`）：
  - `queryPayment(paymentId)`：找不到 → 404 `找不到這筆付款`；呼叫 `queryTrade` → 依上表組成畫面要的資料；另外算出 `canApply`（結果是「已付款」而且我們是 `PENDING`／`FAILED`）和 `mismatch`（我們是 `PAID`、結果是未付款或交易未成立 → `綠界查無這筆付款，請到綠界後台確認`，AC-30）。**不寫資料庫**。
  - `applyPaymentQuery(paymentId)`：找不到 → 404；付款已經是 `PAID` → 409 `這筆付款已經是已付款，不用更新`（不呼叫綠界）；否則 `applyQueryResult`：`already` 也回同一句 409；`amount_mismatch` → 409 `查詢結果的金額跟付款紀錄不同，不能更新`；`not_paid`（重新查詢時已經不是「已付款」）→ 不改資料，回 200 和**這次重新查詢的結果**，畫面照 `queryPayment` 的方式顯示（沒有按鈕，不另外加訊息，規格 R9「不改，顯示上面對應的訊息」）；錯誤種類照上表。
  - 錯誤種類（`mac_error`、`rejected`、`network_error`、`unrecognized`）兩個 service 都丟 `BizError(502, 上表的訊息)`（規格 v2.1：綠界那邊失敗是上游錯誤，跟一般網站接第三方服務失敗一樣回 502），畫面照其他錯誤用 `ActionMessage` 顯示。
- **相依**：005 T8（`applyPaymentResult` 真的改資料）和 T14 要先做完，006 的 R9 任務（tasks T11）排在後面。

### 3.5 圖片存在哪裡（R3、002 R6；審查 #11、#12）

#### 3.5.1 為什麼不能存 `public/uploads/`（Vercel 官方文件，2026-12-15 查）
- Vercel Function 的檔案系統是**唯讀**的，只有 `/tmp` 可寫（最多 500 MB）；`/tmp` 只屬於一個 Function 實例，別的實例讀不到，實例停掉就不見了（`vercel.com/docs/functions/runtimes`，頁面標示 2026-08-12 更新）。
- 所以 002 R6 的 `/uploads/...` 在正式環境做不到。`docs/deploy.md` B2 已經記了這件事。

#### 3.5.2 選項
| 選項 | 怎麼做 | 費用（官方頁面） | 評估 |
| ---- | ---- | ---- | ---- |
| **1. Vercel Blob，public store**（建議） | Server Action 收檔 → `put()` 存進 Blob → 資料庫存 Blob 的網址 → `next/image` 直接用 | Pro：用量先從每月 $20 的額度扣，用完再按量計費。iad1 區域：儲存 $0.023/GB-月、Simple 操作 $0.40/百萬次、Advanced 操作（上傳等）$5.00/百萬次、傳輸 $0.05/GB；價格表的「Starting at」是 $0.023/GB、$0.35、$4.50（`vercel.com/docs/vercel-blob/usage-and-pricing` 2026-09-23、`/docs/pricing/regional-pricing/iad1` 2026-09-14、`vercel.com/pricing`）。Hobby 免費額度 1 GB、超過就停用 30 天，但本案已決定用 Pro（004 plan T-Q1） | 官方儲存總覽直接寫 Blob 適合「product images」（`vercel.com/docs/storage` 2026-09-03）。商品圖本來就公開，public 剛好 |
| 2. Vercel Blob，private store | 同上，但網址不能直接讀，要自己寫一支 route 驗身分後串流 | 同上，加上每次看圖都要跑 Function | 商品圖不需要保密；而且官方寫 `next/image` 直接用 Blob 網址**只支援 public store**。不採用 |
| 3. 存進 PostgreSQL（`bytea`） | 圖片放資料庫，自己寫 route 讀出來 | 看資料庫供應商（還沒選，**沒查**） | 每次看圖都要查資料庫、跑 Function，佔連線；不採用 |
| 4. 第三方物件儲存（S3、R2…） | 自己設金鑰、bucket、CDN | **沒查**（不是 Vercel 官方文件的範圍）。Vercel 的儲存總覽和 Marketplace 儲存頁只列資料庫（Neon、Supabase、Upstash…），**沒有列任何第三方檔案儲存** | 多一個要管的服務和密鑰；需要時再查 |
| 5. 圖片放 Git 的 `public/`，重新部署才更新 | 店長把圖給工程師，commit 後部署 | $0 | R3 要後台上傳，做不到 |

**估算**（建議的選項 1）：100 個商品 × 每張 0.5 MB ≈ 50 MB，儲存每月約 US$0.001；上傳次數一個月幾十次。對照每月 $20 的額度幾乎是零。**真正會花錢的是看圖的流量和圖片最佳化**（見下面 `next/image`），但都先扣 Pro 額度。

#### 3.5.3 做法
- **上傳在伺服器做**（Server Action 收 `File`）：2 MB 遠小於 Vercel 請求上限 4.5 MB（`vercel.com/docs/functions/limitations` 2026-08-24；Blob 的 server-upload 頁也寫 4.5 MB 以內用伺服器上傳就可以）。不用「瀏覽器直接上傳到 Blob」（client upload）：那樣要另外發 token、檔案先進 Blob 才能檢查，複雜而且沒必要。
- **Next 的 Server Action body 上限預設 1 MB，比 2 MB 小**（已確認，§3.7.1）：上限設成 `'2100kb'`（選項 A），再加上瀏覽器先縮小（選項 D，§3.5.4）。
- **檢查順序**（`setProductImage`，伺服器，不相信瀏覽器有沒有縮小）：權限 → 商品存在（404 `找不到這個商品`）→ 有檔案（沒有 → 400 `資料格式不正確`）→ `size <= 2,097,152` 位元組（剛好等於可以）否則 400 `圖片不能超過 2 MB`（AC-02）→ `sniffImageType` 看**檔案內容開頭**（JPEG `FF D8 FF`、PNG `89 50 4E 47 0D 0A 1A 0A`、WebP 前 4 位元組 `RIFF`、第 8～11 位元組 `WEBP`），不看副檔名、不看瀏覽器送的 `type` → 不是這三種 → 400 `圖片只能是 jpg、png 或 webp`（AC-14）。伺服器**不檢查像素大小**（規格的 1600 像素是畫面縮小的目標，不是伺服器的限制；要檢查得解碼圖片，多一個套件，不值得）。
- **檔名由伺服器產生**（S10）：`products/{productId}/{crypto.randomUUID()}.{jpg|png|webp}`，`contentType` 用偵測到的型別；客人（店長）給的檔名完全不用。
- **換圖**：新圖 `put()` 成功 → 交易裡改 `products.image_url` → commit 後 `del(舊網址)`。刪舊圖失敗只記 log（多一張沒用的圖，不影響畫面）。不覆寫同一個網址：官方說 CDN 可能還有 60 秒的舊快取，用新網址就沒有這個問題。
- 資料庫存完整的 Blob 網址（`https://<store-id>.public.blob.vercel-storage.com/products/...`）。`next.config.ts` 的 `images.remotePatterns` 加這個網域（Vercel 圖片最佳化會檢查 `remotePatterns`，`vercel.com/docs/image-optimization` 2026-08-13）。
- **`next/image` 的費用**：前台 `ProductCard`、明細頁已經用 `next/image`，部署到 Vercel 會走圖片最佳化，有另外的計費（轉換 $0.05–$0.0812／千次、快取讀 $0.40–$0.64／百萬次、寫 $4.00–$6.40／百萬次，依區域；`vercel.com/docs/image-optimization/limits-and-pricing` 2026-11-12）。Pro 是否有獨立的免費額度：**查不到**。小店的量很小，先用；上線後看用量。
- **本機與測試**：本機開發 `IMAGE_STORE=local` 寫 `public/uploads/`（已在 `.gitignore`），網址是 `/uploads/...`；整合測試用記憶體版，不連 Blob。preview 部署要連 Blob（另開一個 preview 用的 store，跟正式的分開，比照 004 T-Q5 的資料庫）。
- **連線方式**：官方預設用 OIDC（連接 store 時自動加 `BLOB_STORE_ID`、`VERCEL_OIDC_TOKEN`），`BLOB_READ_WRITE_TOKEN` 只在 Vercel 以外執行時才需要。本機開發用 `local`，所以**不需要**把長效 token 放進 `.env`。
- **新套件**：`@vercel/blob`（dependency）。
- **既有的 `/uploads/...` 資料**：seed 的商品都是 `imageUrl: null`，正式環境沒有舊資料要搬。

#### 3.5.4 瀏覽器先縮小照片（規格 R3 v2.0、林店長選 C-Q26 (2)、AC-14）
`lib/images/resize.ts`（只在瀏覽器跑）+ `components/admin/ImagePicker.tsx`（client component）：
1. `<input type="file" accept="image/jpeg,image/png,image/webp">`。iPhone 的 Safari 在 `accept` 只列這三種時，會把相簿裡的 HEIC 照片轉成 JPEG 再交給網頁（這是 iOS 的行為，**沒有查官方文件**，tasks T13 用林店長的手機實測，§5）。
2. 讀檔頭判斷格式（跟伺服器同一個 `sniffImageType`，純函式兩邊共用）：不是三種之一 → 直接顯示 `圖片只能是 jpg、png 或 webp`，不送出。
3. `createImageBitmap(file, { imageOrientation: 'from-image' })` 取得寬高（手機照片的方向資訊要照著轉，不然直拍的會躺著）。解碼失敗 → 顯示 `圖片只能是 jpg、png 或 webp`。
4. **不用縮**：長邊 ≤ 1600 像素**而且**檔案 ≤ 2,097,152 位元組 → 原檔直接送（不重新壓縮，保持畫質）。
5. **要縮**：等比例縮到長邊最多 1600 像素，畫到 `OffscreenCanvas`（不支援時用 `<canvas>`），輸出：
   - 原本是 jpg → jpg，品質 0.85。
   - 原本是 png／webp → 先照原格式輸出；結果超過 2 MB 再改成 jpg 品質 0.85（規格寫「縮小後可能變成 jpg」）。轉 jpg 時透明的地方填白色。
   - 輸出還是超過 2 MB（幾乎不會發生：1600 × 1600 的 jpg 一般在 1 MB 以內）→ 顯示 `圖片不能超過 2 MB`，不送出。
6. 送出前顯示縮小後的預覽；送 `FormData`（欄位 `productId`、`image`）給 `uploadProductImageAction`。action 失敗（Next 的 413、網路、部署後 action ID 失效）→ `try/catch` 顯示 `上傳失敗，請重新整理後再試`（§3.7.1、§3.7.5）。
7. 縮小過的照片沒有原本的 EXIF（拍攝地點等）：重新畫到 canvas 就不會帶過去，順便保護店長的位置資訊。**沒縮的原檔**會保留 EXIF；店長用手機拍的一定會縮（手機照片都超過 1600 像素），所以不另外處理。
- 測試：純函式的部分（算新的寬高、選輸出格式）用 Vitest 單元測試；真的解碼、縮小用 Playwright（Chromium）上傳 `tests/fixtures/images/` 的 4000 × 3000、3.5 MB jpg，攔截送出去的 `FormData`，檢查 `image` ≤ 2,097,152 位元組，並用 `createImageBitmap` 確認長邊 1600（AC-14）。測試圖片用程式產生（`scripts/make-test-images.ts`，用 Playwright 的瀏覽器畫出雜訊圖），不 commit 大檔案。

### 3.6 報表與營運摘要（R7、R8、AC-06、AC-23～AC-25、AC-37）
- 「哪一天」一律台北時間。SQL 用 `(paid_at AT TIME ZONE 'Asia/Taipei')::date` 分組；區間條件寫成 UTC 的半開區間 `[起日 00:00 台北, 迄日+1 00:00 台北)`，用得到 `orders(paid_at)` 索引（init migration 已有）。
- 區間（R7）：沒給 → 今天往前 30 天（含今天：起日 = 今天 − 29 天）；起日晚於迄日、日期不存在 → 400 `日期區間不正確`；天數（含頭尾）超過 366 → 400 `日期區間最多 366 天`（AC-37）。
- 營業額：`status IN ('PAID','SHIPPED','COMPLETED') AND paid_at 在區間內`，加總 `total_amount`（含運費，AC-06、AC-23）。
- 分類銷售額：同一批訂單的 `order_items.subtotal` 依商品**目前**的 `category_id` 加總（不含運費）→ 分類加總 ≠ 營業額，差額是運費，畫面上寫規格 R7 那句說明（AC-24）。
- 商品排行：同一批訂單依 `product_id` 加總 `quantity`、`subtotal`；`ORDER BY qty DESC, amount DESC, product_id ASC LIMIT 10`。名稱用商品**目前**的名稱（跟分類一樣用目前的資料；商品改過名的話報表顯示新名稱）。
- 已付款後取消：`status = 'CANCELLED' AND paid_at 在區間內`（`paid_at` 有值 = 取消前已付款，§3.4.4）的張數與 `total_amount` 加總（AC-23）。
- 營運摘要（R8、AC-25）：今天 = 台北時間的今天；今日營業額、今日訂單數用跟報表同一個函式（區間 = 今天～今天）；待出貨 = `status = 'PAID'` 的張數；近 7 天 = 今天 − 6 ～ 今天；Top 5 = 今天 − 29 ～ 今天、排法同上、`LIMIT 5`。`now` 由呼叫端傳入，測試才能固定時間。
- 查詢用 `$queryRaw` 標籤樣板（S8），不用 `$queryRawUnsafe`；日期參數先用 zod 驗成 `YYYY-MM-DD` 而且是有效日期。
- 報表**不快取**：店長要看最新的數字，資料量小（§3.8）。

### 3.7 Server Actions 的寫法（Next 16.5.1 文件，2026-12-15 讀）

#### 3.7.1 body 上限：預設 1 MB，會擋掉 2 MB 的圖片
**文件怎麼說**：
- 「By default, the maximum size of the request body sent to a Server Action is 1MB」；要調整用 `experimental.serverActions.bodySizeLimit`，可以寫位元組數或 `'500kb'`、`'3mb'` 這種字串（`docs/app/api-reference/config/next-config-js/serverActions.md`，`bodySizeLimit` 一節）。
- `allowedOrigins` 和 `bodySizeLimit` **還是 experimental**，一定要寫在 `experimental.serverActions` 底下（同一頁的 Good to know；`docs/app/guides/server-actions.md`「Configuration」）。
- 上限算的是**整個 HTTP body**，含 `multipart/form-data` 的分隔線、每段的標頭和欄位資料；「uploads close to the configured value」要多留空間，一般 multipart 多留 10–20 KB（`serverActions.md`）。
- `docs/app/guides/server-actions.md`「Security」：「Action requests are capped at 1MB by default」。

**超過時會怎樣**（文件沒寫，看了 `node_modules/next/dist/server/app-render/action-handler.js` 確認）：
- 預設值是字串 `'1 MB'`，換算成 `1024 * 1024` = 1,048,576 位元組（第 511～513 行）；有設定時用 `bytes` 套件解析，`'2100kb'` = 2,150,400 位元組。
- 讀 body 時邊讀邊累計，超過就丟 `ApiError(413, 'Body exceeded … limit.')`（Node 是第 646～653 行，Edge 是第 536～538 行）。**這時還沒執行我們的 action**：`runAdminAction` 的權限檢查、`圖片不能超過 2 MB` 都不會跑，畫面拿到的是一個失敗的請求，不是我們的 `AppResponse`。

**結論**：AC-02 的 3 MB 圖片在預設設定下會被 Next 用 413 擋掉，畫面上看不到 `圖片不能超過 2 MB`。而且只要圖片超過約 1 MB（不到 2 MB），店長就傳不上去，這違反 R3。

**做法選項**：
| 選項 | 做法 | 優點 | 缺點 |
| ---- | ---- | ---- | ---- |
| **A. 調高上限**（建議） | `next.config.ts`：`experimental: { serverActions: { bodySizeLimit: '2100kb' } }`。2,150,400 − 2,097,152 = 53,248 位元組給 multipart 的額外資料和其他欄位，比文件建議的 10–20 KB 寬。畫面送出前用 `file.size > MAX_IMAGE_BYTES` 先擋，顯示 `圖片不能超過 2 MB`；伺服器在 action 裡再檢查一次 | 改一行設定；後台照樣全部用 Server Action | ① 設定是**全站共用**的，沒辦法只給上傳那個 action 用：每個 Server Action（包括登入、註冊這兩個公開的）都能收到 2.1 MB 的 body，而且是在權限檢查**之前**讀進來。從 1 MB 提高到 2.1 MB，被濫用時多吃的資源有限，可以接受。② 要用 experimental 設定：專案已經同意過 `authInterrupts`（`next.config.ts` 註解），這次在 §10 T-Q5 記一筆 |
| B. 上傳另外寫一支 Route Handler（例如 `app/api/admin/images/route.ts`） | 只有這支收大的 body（受 Vercel 4.5 MB 限制，不受 Server Action 1 MB 限制），其他 action 維持 1 MB | Server Action 的上限不用動 | 規格開頭和 001 R6 都寫「後台 = `/admin` 頁面 + Server Actions」，沒有 `/api/admin/**`（v1.2 才拿掉）。要改規格和 constitution §4，還要另外處理 cookie 認證的 Origin 檢查（ADR-002）。為了一個上傳不值得 |
| C. 瀏覽器直接上傳到 Blob（client upload） | 伺服器只發一次性的上傳 token，檔案不經過我們的 Function | 沒有 body 上限的問題；沒有 Fast Data Transfer 費用（Blob 文件） | 檔案先進 Blob 才能檢查格式；要再加一支接 Blob 回呼的 route（Vercel 文件的寫法），一樣碰到選項 B 的規格問題；比較複雜 |
| D. 瀏覽器先把照片縮小，再送 Server Action | 後台頁面用 canvas 把照片縮到例如長邊 1600 px、轉成 webp，通常小於 1 MB | 上限可以不動；手機拍的 3～5 MB 照片也能直接傳；前台載入也比較快 | 會**改變店長看到的行為**（R3 寫 2 MB 以內，縮小後超過 2 MB 的照片也能上傳；畫質會變）→ 要問林店長（§10 C-Q26）。要寫的前端程式比較多，而且縮小後的檔案仍要經過伺服器的檢查（不能相信瀏覽器） |

**決定**：**A + D**。A 由接案工程師決定（§6 T-Q5）；林店長在 C-Q26 選了自動縮小，所以 D 疊在 A 上面（§3.5.4）。只做 D 不做 A 不行：縮小後的檔案仍可能在 1～2 MB 之間（例如高畫質的 png），會被 1 MB 的預設上限擋掉。
- `MAX_IMAGE_BYTES`、`ACTION_BODY_LIMIT` 放在 `lib/images/limits.ts`，`next.config.ts` import 同一個常數，避免兩邊數字不一致。
- **驗收要在 build 之後做**：`npm run build && npm run start`，用 2,097,152 位元組的 png 確認成功、2,097,153 確認回 `圖片不能超過 2 MB`（我們的訊息）、3 MB 確認畫面先擋下來（Playwright 用 `page.setInputFiles`）。另外用 `curl` 直接送 2.2 MB 的 body，確認是 Next 的 413，而且資料沒變。
- 畫面要處理「請求本身失敗」（413、網路斷線）：`useActionState` 的 action 丟錯時會進 error boundary，所以上傳元件自己 `try/catch` 呼叫 action，失敗時顯示 `上傳失敗，請重新整理後再試`（規格錯誤訊息表）。

#### 3.7.2 每一個 action 都是公開的端點
- 「the route is reachable to anyone who can send the same POST. Treat every action as an untrusted entry point」；「Render-time gating … is not a security boundary」；每個 action 裡都要「Authenticate and authorize」、「Validate inputs」、「Constrain return values」（`docs/app/guides/server-actions.md`「Security」）。這就是 §3.1 每個 action 第一行做權限檢查的依據。
- 檔案開頭寫 `'use server'` 的話，這個檔案裡**每一個 export 的 async 函式**都是 Server Function；「can only export async functions at runtime」，export 其他值會出現 `Invalid "use server" Value` 錯誤，`export type` 可以（`docs/app/api-reference/directives/use-server.md`）。所以：
  - `app/admin/_actions/*.ts` **只 export 後台 action**（每個都是 `export async function`，第一行 `return runAdminAction(...)`）；`runAdminAction` 本身和 zod schema 放在 `lib/`，不放進 `'use server'` 檔，免得工具函式也變成端點。
  - 不用 inline `'use server'`（在頁面裡定義 action）：§3.1 的檢查測試只掃 `_actions/` 底下的檔案，inline 的會漏掉。ESLint 加一條規則禁止 `app/admin/**/page.tsx` 裡出現 `'use server'`。
- 「Read authentication from cookies or headers rather than accepting tokens as function parameters」（`use-server.md`「Authentication and authorization」）：`requireAdminAction()` 讀 cookie，action 的參數不收任何身分資料。
- 「Send a reference (typically an ID) plus the user's change, and re-read the rest from a trusted source」（`server-actions.md`）：「照查詢結果更新」只送 `paymentId`（§3.4.5）；改庫存送 `variantId` + `seenStock` + `newStock`，由 service 讀資料庫。
- 「Action returns are serialized to the client」（`server-actions.md`、`use-server.md`「Return values」）：action 只回 `AppResponse`，`data` 是 `lib/types.ts` 的明確型別，不回 Prisma 物件。

#### 3.7.3 CSRF（Origin 比對）：16.5.1 跟 ADR-002 寫的一樣
- 比對 `Origin` 的 host 跟 `x-forwarded-host`（沒有就用 `host`），不符就拒絕；「Requests without an `Origin` header bypass this comparison」；這個檢查在正式環境也會跑（`serverActions.md`「`allowedOrigins`」）。ADR-002 的寫法（沒帶 `Origin` 靠 `SameSite=Lax`）不用改。
- 後台**不設** `allowedOrigins`。只有用 Cloudflare Quick Tunnel 在本機測後台時才需要（文件「Reverse proxies and development tunnels」）；到時候只寫在本機，不 commit。

#### 3.7.4 回傳與畫面更新
- 表單用 `useActionState(action, initialState)`，action 的簽章是 `(prevState, formData)`（`docs/app/guides/forms.md` 第 192～194 行），跟既有的 `app/actions/auth.ts` 一樣；`pending` 用來在送出時停用按鈕，避免連按兩次（`forms.md` 第 278 行）。
- 「Next.js dispatches Server Actions one at a time per client」，但「The server does not queue Server Actions」（`server-actions.md`「Sequential dispatch」）：同一個分頁連按不會同時送出；**兩個分頁或兩個管理員還是會同時到**，所以 §3.2、§3.4 的條件式更新不能省。
- action 成功後要讓目前的頁面顯示新資料：action 呼叫 `updateTag`、`revalidatePath` 或 `refresh` 時，同一個回應會帶著重新畫好的頁面（`server-actions.md`「A single response carries data and UI」）。後台的資料都沒有用 `'use cache'`，所以用 **`refresh()`**：「reruns dynamic work for the current route … without invalidating server-side cached data」，只能在 Server Action 裡呼叫（`docs/app/api-reference/functions/refresh.md`）。改分類另外呼叫 `updateTag`（§3.8）。
- `redirect()` 會丟出控制流程的例外，後面的程式不會執行，所以重新整理資料的呼叫要放在 `redirect` 前面（`server-actions.md`）。新增商品成功後 `redirect('/admin/products/{id}')`，放在 `runAdminAction` 的 `try/catch` 外面，或交給 `toErrorBody` 裡的 `unstable_rethrow`（`lib/http.ts` 已經這樣做）。
- 權限不足時 action 回 `{ code: 403, message: '沒有權限', data: null }`，**不用** `forbidden()`：文件說開了 `authInterrupts` 可以在 action 裡丟 `forbidden()`，讓 Next 顯示 `forbidden.tsx`（`server-actions.md`「Security」），但 001 R8、AC-12 要的是回 403 錯誤，001 已經用 `requireAdminAction()` 這樣做了，沿用。

#### 3.7.5 部署
- 每次部署 action ID 都可能改變；舊分頁送出時會出現「Failed to find Server Action」。文件建議畫面把它當成「重新整理再試」，不要當成嚴重錯誤（`server-actions.md`「Deployment considerations」）。後台表單送出失敗（請求本身失敗，不是我們回的錯誤）時顯示 `上傳失敗，請重新整理後再試`。
- `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`：只有 inline action 用到的閉包變數才需要加密（`server-actions.md`；`docs/app/guides/self-hosting.md`「Server Functions encryption key」講的是自己架多台伺服器的情況）。§3.7.2 規定後台不用 inline action，所以不設這個環境變數。

#### 3.7.6 測試怎麼呼叫 action
- 整合測試直接 `import` action 函式呼叫，`cookies()` 照 001 T9 的做法模擬（`tests/helpers/admin-session.ts`）。這樣測得到權限、zod、service，但**測不到** Next 的 body 上限和 Origin 檢查：這兩個屬於框架層，用 §3.7.1 的 build 後手動驗證和 Playwright 驗。

### 3.8 Cache Components 與快取更新（Next 16.5.1 文件，2026-12-15 讀）
專案已開 `cacheComponents: true`、`partialPrefetching: true`（`next.config.ts`）。

#### 3.8.1 後台頁面：一律在請求時整頁算完
- 開了 Cache Components 之後，讀 session 的部分不能預先產生成靜態外殼；在 `<Suspense>` 外面讀 `cookies()` 會變成 build 錯誤，除非該頁 `export const instant = false`（`docs/app/guides/authentication-with-cache-components.md`「Migrating an existing app」、「Step 2」；`docs/messages/blocking-prerender-runtime.md`「Allow blocking route」）。
- 文件說，`instant = false` 適合「The route needs request-time data high in the tree to decide what to render (for example auth …)」，代價是「the navigation blocks until that render completes」（`blocking-prerender-runtime.md`）。後台本來就要先決定是 307（轉登入）還是 403，才能送出任何內容（001 plan §3.5、既有的 `app/admin/page.tsx` 註解），所以這個代價可以接受。
- **`instant = false` 只影響寫了它的那一層**：「opts only the segment that exports it out. Descendant segments are still validated」（`blocking-prerender-runtime.md`「Gotchas」；`docs/app/guides/instant-navigation.md`「Opting out」）。所以：
  - `/admin` 底下**每一個 `page.tsx`** 都寫 `export const instant = false`，第一行 `await requireAdminPage()`，不靠 layout（跟 §3.1 第 2 點同一個原因）。
  - 不用 `'use cache: private'` 去快取「現在是誰」：文件的 `getCurrentUser` 範例就是這樣做，但那會讓權限結果在瀏覽器保留 5 分鐘（`authentication-with-cache-components.md`「Step 6」的 default profile）。後台要每次都查資料庫確認角色（ADR-002），不快取。
- 讀 `searchParams` 的頁面（訂單列表的篩選、報表的日期區間）也在 `instant = false` 的頁面裡直接 `await`，不另外包 `<Suspense>`，避免 HTTP 狀態碼在串流開始後被固定成 200。
- 驗收：每個後台頁面做完都跑 `npm run build`，確認 build 時沒有預先產生、也沒有 blocking-route 的錯誤；另外用 Playwright 對 `npm run start` 確認 `USER` 打開每一頁都是 403、沒登入是 307 轉址（AC-07）。

#### 3.8.2 後台改資料之後，前台怎麼更新
| 改了什麼 | 前台用到的地方 | 快取現況 | action 要呼叫 |
| ---- | ---- | ---- | ---- |
| 分類（新增、改名、刪除、排序） | `getCachedCategories()`：`'use cache'` + `cacheTag('categories')` + `cacheLife('days')`（`lib/cache/categories.ts`） | 有快取 | `updateTag(CATEGORIES_TAG)` + `refresh()` |
| 商品、規格、價格、上下架、圖片 | `listProducts`、`getProduct`（每次查資料庫） | **沒有**快取 | 只要 `refresh()`（後台自己的畫面） |
| 訂單、付款 | 客人的訂單頁（每次查資料庫） | 沒有快取 | `refresh()` |

- **`updateTag`**：「can **only** be called from within Server Actions」；會讓這個標籤的快取立刻過期，「The next request will wait to fetch fresh data rather than serving stale content」，適合 read-your-own-writes（`docs/app/api-reference/functions/updateTag.md`）。`revalidateTag(tag, 'max')` 是先給舊的、背景更新（stale-while-revalidate），**不採用**：改了分類名稱的店長會看到舊名稱（`updateTag.md`「Differences from revalidateTag」；`server-actions.md`「Choosing a cache update」）。
- `updateTag` 也會清掉發出 action 的那個瀏覽器裡**所有**預先載入的頁面，不只用到這個標籤的頁面（`updateTag.md`「Client cache behavior」）。後台頁面本來就不多，沒關係。
- 商品沒有快取，所以前台下一次請求就會讀到新資料，不用清什麼。**以後如果替商品列表加 `'use cache'`，006 的每個商品 action 都要加 `updateTag`**；在 `lib/services/admin-products.ts` 開頭的註解寫明，並在 002 plan 的風險記一筆。

#### 3.8.3 ⚠ Vercel 上的分類快取：改名後其他實例可能還是舊名稱
- 文件：預設的 `'use cache'` 存在記憶體裡；在 serverless 環境「Cache entries typically don't persist across requests (each request can be a different instance)」；跨實例的標籤失效要看「Distributed Tag Coordination」（`docs/app/api-reference/directives/use-cache.md`「Runtime caching considerations」，第 256～274 行）。`docs/app/guides/how-revalidation-works.md` 也說，多台實例要讓失效傳到每一台，得自己把失效時間存在共用的服務（Redis 之類），並實作 `refreshTags()`。
- 這代表：店長改了分類名稱之後，`updateTag` 一定會清掉**處理這次 action 的那個實例**；但其他實例如果剛好留著快取，在 `cacheLife('days')` 到期前**可能**還會給客人看舊名稱。**文件沒有寫 Vercel 會不會自動幫忙跨實例失效**（查不到；Vercel 官方文件這次也沒查這一項）。
- 002 plan §5 已經把「Vercel 上的 `'use cache'`」列成風險，006 是第一個真的會去清這個快取的功能，所以在這裡處理：
  1. 部署到 preview 之後實測 002 AC-08：改分類名稱，再用好幾個新的瀏覽器分頁、隔幾分鐘查 `/api/categories` 和 `/products`，看會不會出現舊名稱。
  2. 會出現的話，把 `getCachedCategories` 的 `cacheLife` 從 `'days'` 改成 `'minutes'`，或乾脆拿掉快取（分類一共只有三類，每次查資料庫也只是一個很小的查詢）。這是 002 的技術決定，不影響規格。
  3. 不採用 `'use cache: remote'` 或自己寫 cache handler：文件說要「a network roundtrip … and typically incurs platform fees」（`use-cache.md` 第 22 行），為了三筆分類不值得。

### 3.8.4 `next.config.ts` 的變更（§3.5、§3.7.1）
```ts
import { ACTION_BODY_LIMIT } from './lib/images/limits';
experimental: {
  authInterrupts: true,
  serverActions: { bodySizeLimit: ACTION_BODY_LIMIT },   // '2100kb'，§3.7.1
},
images: {
  remotePatterns: [new URL('https://<正式 store-id>.public.blob.vercel-storage.com/products/**')],  // 寫完整主機名，§5
},
```
store 的主機名在建立 Blob store 之後才知道，用環境變數帶入（preview 和正式是不同的 store）；`IMAGE_STORE=local` 時不加。`remotePatterns` 可以直接寫 `new URL(...)`（`docs/app/api-reference/components/image.md` 第 546 行）。

### 3.9 欄位規則（規格 R2d，林店長同意 C-Q3；審查 #3、#13、#14）
「字」一律用 `[...s].length` 算（004 plan §3.6），文字欄位都去掉前後空白、擋 NUL 字元（`資料格式不正確`，比照 001 R8a；檢查順序：型別 → NUL → 沒填 → 上限）。錯誤訊息照規格的錯誤訊息表。

| 欄位 | 規則 | 錯誤 | 資料庫（新 migration `admin_limits`） |
| ---- | ---- | ---- | ---- |
| 商品名稱 | 1～50 字 | `請填寫商品名稱`／`商品名稱最多 50 字` | `VARCHAR(50)` |
| 商品描述 | 選填（空白 → `null`），≤ 2000 字 | `商品描述最多 2000 字` | `TEXT` 不改 |
| 分類 | 必選，正整數；不存在 → 404 `找不到這個分類` | `請選擇分類` | 既有外鍵 |
| 規格名稱 | 1～30 字 | `請填寫規格名稱`／`規格名稱最多 30 字` | `VARCHAR(30)` |
| 價格 | 整數，1～100,000 | `價格要是 1 到 100,000 的整數` | 加 `CHECK (price > 0)` |
| 庫存 | 整數，0～9,999（只檢查管理員輸入的值） | `庫存要是 0 到 9,999 的整數` | 既有 `CHECK (stock >= 0)`；**不加上限的 CHECK**：取消訂單加回庫存可能讓數字超過 9,999，資料庫擋下來會讓取消失敗 |
| 貨號 | 去空白、轉大寫後 `^[A-Z0-9-]{1,30}$`；建立後不能改 | `貨號要是 1 到 30 個英文、數字或「-」` | `VARCHAR(30)`；unique 已含軟刪除 |
| 分類名稱 | 1～20 字；大小寫不同算不同 | `請填寫分類名稱`／`分類名稱最多 20 字` | `VARCHAR(20)`；既有 unique |
| 物流單號 | 去空白後 `^[A-Za-z0-9-]{1,30}$`；空白 → `請填寫物流單號` | `物流單號要是 1 到 30 個英文、數字或「-」` | `VARCHAR(30)`；新欄位 `tracking_no_updated_at TIMESTAMPTZ(3)` |
| 取消原因 | 去空白後 1～100 字（不含後綴） | `請填寫取消原因`／`取消原因最多 100 字` | `VARCHAR(150)`（100 字 + 後綴 16 字，留空間） |
| 報表日期 | `YYYY-MM-DD` 而且是存在的日期；起日 ≤ 迄日；≤ 366 天 | `日期區間不正確`／`日期區間最多 366 天` | — |
| 規格清單 | 1～50 個（規格 v2.2 R2d；T16） | 0 個 → `每個商品至少要有一個規格`；超過 50 → `資料格式不正確` | — |
| 列表搜尋字 | 去空白；空白或含 NUL → 不搜尋；超過 100 字只用前 100 字（用 `[...s]` 切，規格 v2.2 R10；T16） | 不報錯 | — |

- 欄位長度只在 action 的 zod 檢查，service 不重複檢查（2026-12-19 Samson 同意）：所有修改都經過 `runAdminAction` 的 schema，service 只給 action 呼叫；資料庫的 `VARCHAR(n)` 是最後一道防線。
- 分類名稱的唯一：既有的 `categories.name` unique 比對的是存進去的值；存之前已經去掉前後空白，所以「 器材 」會撞到「器材」（AC-15），而「Kettle」和「kettle」不會撞（AC-33）。同時新增同一個名稱 → `P2002` 轉成 409 `分類名稱已經存在`。
- migration 加 `VARCHAR(n)` 前，`prisma migrate dev` 產生的 SQL 要人工看過；正式資料庫還沒上線（`docs/deploy.md`），沒有舊資料要搬。本機和測試資料庫的 seed 資料先確認沒有超過上限（seed 的名稱都很短）。

## 4. 測試計畫
| AC | 測試檔 | 種類 | 任務 |
| -- | ------ | ---- | ---- |
| AC-01、AC-11、AC-12、AC-32 | `tests/integration/admin-products.test.ts` | 資料庫：兩個規格貨號相同 → 409 `貨號 ETH-250 已經用過了`、沒有商品；跟已刪除規格的貨號相同 → 409、前台 `getProduct` 不列 A、含 A 的舊訂單 `getOrder` 照常；空清單 → 400 `每個商品至少要有一個規格`、原規格不變；`  eth-251  ` 存成 `ETH-251`；改已有規格的貨號 → 400 `資料格式不正確`；同時新增同一個貨號 → 一個成功、一個 409（不是 500）；別的商品的規格 id → 400；`minPrice` 重算（002 plan §5）；改商品時送了 `stock` 也不會改到庫存 | T4 |
| AC-02、AC-38 | `tests/unit/image-sniff.test.ts` + `tests/integration/admin-images.test.ts` | 單元：三種格式的檔頭、gif、副檔名騙人；資料庫（記憶體版圖片空間）：2,097,152 位元組成功、2,097,153 → 400 `圖片不能超過 2 MB` 且圖片不變；換圖後 `imageUrl` 是新的、舊的被 `delete`；刪舊圖失敗不影響結果 | T6 |
| AC-03、AC-04、AC-16～AC-19、AC-31 | `tests/integration/admin-orders.test.ts` | 資料庫：每一句 409／400、狀態、`shippedAt`／`completedAt`／`trackingNoUpdatedAt`、庫存 | T8 |
| AC-05 | 同上 | 資料庫：`PAID` 取消 → `CANCELLED`、原因 `缺貨（已付款，我們會盡快退款給您）`、庫存 +2；用 004 的 `getOrder(客人, orderNo)` 確認客人讀到同一個原因 | T8 |
| AC-06、AC-23、AC-24、AC-37 | `tests/integration/admin-reports.test.ts` + `tests/unit/admin-validation.test.ts` | 資料庫：規格 AC-23、AC-24 的資料、預設 30 天；單元：日期區間的兩句錯誤 | T10、T1 |
| AC-25 | `admin-reports.test.ts` | 資料庫：固定 `now` = 台北 12-15 10:00 | T10 |
| AC-07 | `tests/unit/admin-action.test.ts`、`tests/unit/admin-actions-guard.test.ts`、每個任務的整合測試、`tests/e2e/admin-auth.spec.ts` | 單元：`runAdminAction` 不是 ADMIN 時不讀表單、不碰資料庫；**每一個** export 的 action 都回 403（§3.1）；資料庫：每個 action 用 `USER` 呼叫 → 403、資料不變；Playwright：每個後台頁面沒登入轉 `/login?next=/admin`、`USER` 看到 403 頁 | T1、T3 起每個任務、T12 |
| AC-08、AC-21、AC-22、AC-28 的警告文字 | `tests/unit/payment-warnings.test.ts`（005 的檔案，改） | 單元：規格 R6 v2.0 的三句、互斥、順序 | T2 |
| AC-08、AC-22、AC-35 | `tests/integration/admin-order-list.test.ts` | 資料庫：明細的警告與列表的 `需人工處理` 用同一組資料，結果一致；分頁 20、新的在前、狀態篩選、搜尋 | T9 |
| AC-09、AC-10、AC-21、AC-26～AC-30 | `tests/integration/admin-payment-query.test.ts` | 資料庫（假的 `fetch`，回應用測試金鑰簽）：action 只收 `paymentId`；每一種結果的訊息；按兩次 → `這筆付款已經是已付款，不用更新`；AC-21 用 005 的 `handleNotify` 送真的成功通知 | T11（相依 005 T8、T14） |
| AC-13 | `tests/integration/admin-stock-concurrency.test.ts` | 資料庫：§3.2 第 6 點（`Promise.all` 重複 20 次；先拿掉條件看到紅燈） | T5 |
| AC-14 | `tests/unit/image-resize.test.ts` + `tests/e2e/admin-image-upload.spec.ts` | 單元：新寬高、輸出格式的選擇；Playwright：4000 × 3000、3.5 MB jpg → 送出去的檔案 ≤ 2,097,152 位元組、長邊 1600；gif、假 `.jpg` → `圖片只能是 jpg、png 或 webp`，沒有送出 | T7 |
| AC-15、AC-33 | `tests/integration/admin-categories.test.ts` | 資料庫：重複、前後空白、大小寫、刪除有下架商品的分類；同時新增同名 → 一個 409 | T3 |
| AC-20 | `tests/integration/admin-orders-concurrency.test.ts` | 資料庫：兩個管理員同時出貨；出貨與取消同時；管理員取消與逾時排程同時（庫存只加回一次）；修改物流單號與完成同時 | T8 |
| AC-34 | `tests/unit/admin-validation.test.ts` + 各整合測試 | 單元：§3.9 每個欄位的上下限（剛好等於上限可以）、emoji 算 1 字、NUL | T1 |
| AC-36 | `tests/integration/admin-users.test.ts` | 資料庫：回傳物件的 `Object.keys` 沒有 `passwordHash`；訂單數；搜尋 | T9 |
| 002 AC-08 | `tests/e2e/catalog-categories-cache.spec.ts`（002 留下的） | Playwright：後台改分類名稱 → 前台看到新名稱 | T3 |
| 畫面冒煙 | `tests/e2e/admin-smoke.spec.ts` | `smoke:` 上架一個商品（含圖片，`IMAGE_STORE=local`）→ 前台看得到；出貨一張訂單；報表頁打得開 | T12 |

- 整合測試直接呼叫 service；權限的測試呼叫 action（`next/cache` 的 `refresh`、`updateTag` 用 `vi.mock` 換掉，它們只能在 Next 執行環境裡跑，§3.7.6）。
- 並行測試要確認測試的連線池夠大（004 plan §4）。

## 5. 風險
- **005 還沒做完**：R9 需要 005 T8、T14（006 T11 相依）。R6 的警告、列表的 `需人工處理` 用測試資料直接建 `PAID` 的付款，不需要等 T8。
- **改到 005 已完成的程式**（§3.4.4）：`paymentWarnings()` 是 005 T5 做的，006 T2 依規格 v2.0 改它和它的測試。目前沒有別的程式呼叫它。
- **iPhone 照片**（§3.5.4）：HEIC 轉 JPEG 是 iOS 的行為，沒有查官方文件；T13 用林店長的手機實測。轉不過來的話，畫面會顯示 `圖片只能是 jpg、png 或 webp`，店長還是傳不上去，要再想辦法（例如請他把相機設定改成「最相容」）。
- **Server Action 的 body 上限**（§3.7.1，已確認預設 1 MB）：設成 `'2100kb'`。這個設定是 experimental，升級 Next 時要再看一次 `serverActions.md`；而且是全站共用，登入、註冊的 action 也能收到 2.1 MB。tasks T13 在 `npm run build && npm run start` 用剛好 2 MB 和 1.9 MB 的檔案、以及 2.2 MB 的直接請求試一次。
- **Vercel 上分類快取跨實例**（§3.8.3）：店長改了分類名稱，客人可能還會看到舊名稱，最久到 `cacheLife('days')` 到期。preview 實測，會發生就縮短或拿掉分類快取。
- **舊分頁送出 action 失敗**（§3.7.5）：部署之後，開著舊頁面的店長按儲存會失敗，要重新整理。上線初期部署比較頻繁時要先跟店長說。
- **Blob 在 preview／正式要分開的 store**：不然 preview 測試上傳的圖會混進正式環境。部署文件（`docs/deploy.md`）要補。
- **Blob 的 CDN 快取**：官方說覆寫、刪除後最多 60 秒才更新。§3.5 用新網址避開；刪舊圖晚 60 秒消失不影響。
- **圖片最佳化的費用**：Pro 有沒有獨立免費額度查不到；上線第一個月看 Vercel 的用量頁。
- **連線池**：後台的交易都很短，但 `FOR UPDATE` 會跟下單搶同一列；跟 004 plan §5 一樣要設 `$transaction` 的 `timeout`。
- **`next/image` 加 `remotePatterns`**：網域寫太寬（例如 `**.vercel-storage.com`）會讓別人的 Blob 也能經過我們的圖片最佳化花我們的錢；要寫到 store 的完整主機名。
- **店長只有一個帳號、沒有操作紀錄**：誰改了庫存、誰取消了訂單，v1 沒有記錄（規格 §1「不做」，林店長同意 C-Q21）。

## 6. 已決定（2026-12-15）
林店長（§10 的問題；規格 006 升 **v2.0**、002 升 **v1.2**；契約不用改）：
- **C-Q1** 錯誤訊息照建議的表（規格錯誤訊息表）。
- **C-Q2** (A) 直接填現在有幾包，數字變了回 409（規格 R2b、AC-13；§3.2）。
- **C-Q3** 欄位上限照建議（規格 R2d、AC-34；§3.9）。
- **C-Q4** 貨號不能改、刪除也不能再用、去空白轉大寫（規格 R2a、AC-11、AC-32）。
- **C-Q9** 客人看到「原因（已付款，我們會盡快退款給您）」；原因最多 100 字、只有空白算沒填（規格 R5、AC-05、AC-18）。
- **C-Q10** 自己取消已付款的顯示「已付款後取消，請到綠界後台退款」；列表標 `需人工處理`（規格 R6、AC-22；§3.4.4）。
- **C-Q11** 一個商品一張圖（規格 R3）。
- **C-Q12** 用 Vercel Blob，002 R6 照改（002 v1.2；§3.5）。
- **C-Q13** 已出貨可以改物流單號、記修改時間（規格 R4、AC-31）。
- **C-Q14** 分類去空白比對、大小寫不同算不同、一定要有分類（規格 R2c、AC-15、AC-33）。
- **C-Q15～C-Q17** 報表、摘要的定義照建議（規格 R7、R8、AC-23～AC-25、AC-37；§3.6）。
- **C-Q18、C-Q19** 查詢的訊息照建議（規格 R9、AC-26～AC-30；§3.4.5）。
- **C-Q21** 列表照建議；操作紀錄先不做（規格 R10、§1「不做」、AC-35、AC-36）。
- **C-Q26** (2) 上傳前自動縮小。林店長：「我都用手機拍，能直接傳最好。」（規格 R3、AC-14；§3.5.4）
- 審查 (c) 類三項（#6、#22、#23）：接案工程師同意 plan 的看法（§9）。

接案工程師：
- **T-Q1** 已解決（`npm ci --ignore-scripts`，§11）。
- **T-Q2** Blob 的區域跟 Function 一致，部署時一起決定，查那個區域的價格寫進 `docs/deploy.md`（tasks T13）。
- **T-Q3** 新 migration 加 `VARCHAR` 上限（§3.9）。
- **T-Q4** 任務順序照建議（tasks.md）。
- **T-Q5** 接受 experimental 的 `serverActions.bodySizeLimit: '2100kb'`（§3.7.1）。
- **T-Q6** preview 實測分類快取，會看到舊名稱就縮短或拿掉（§3.8.3、tasks T13）。

做法（plan 自己決定的）：
- 圖片存 Vercel Blob public store、伺服器上傳、新網址不覆寫、本機用 `public/uploads`（§3.5）。
- 每個後台 Server Action 都是 `export async function`，第一行 `runAdminAction`；有自動測試逐一呼叫每個 export（§3.1）。
- R6(1)／(2) 用訂單的 `paidAt` 分辨，不加欄位（§3.4.4）。
- `queryTrade`／`applyQueryResult` 回傳結果種類（§3.4.5），005 T14 照這個介面做。
- 改商品不寫 `stock`；庫存是獨立的條件式更新（§3.2）。
- 訂單狀態全部條件式更新；管理員取消先 `FOR UPDATE` 再呼叫 `cancelOrderTx`（§3.4）。
- 「照查詢結果更新」只收 `paymentId`，伺服器重新查（§3.4.5）。
- 2 MB = 2,097,152 位元組（含）；看檔案內容判斷格式（§3.5）。
- Server Action body 上限設 `'2100kb'`（§3.7.1 選項 A），加上瀏覽器先縮小（選項 D，§3.5.4）。
- 後台每一頁 `export const instant = false` + 第一行 `requireAdminPage()`；不用 `'use cache: private'` 快取身分（§3.8.1）。
- action 做完用 `refresh()`；改分類另外 `updateTag(CATEGORIES_TAG)`，不用 `revalidateTag`（§3.8.2）。
- 後台不用 inline `'use server'`，action 只放在 `app/admin/_actions/`（§3.7.2）。
- 報表依台北時間、不快取（§3.6）。

## 7. 參考（2026-12-15 查閱；括號是頁面標示的更新日期）
- Vercel Functions 執行環境（唯讀檔案系統、`/tmp`）：https://vercel.com/docs/functions/runtimes （2026-08-12）
- Vercel Functions 限制（請求 4.5 MB）：https://vercel.com/docs/functions/limitations （2026-08-24）
- Vercel 儲存總覽：https://vercel.com/docs/storage （2026-09-03）；Marketplace 儲存：https://vercel.com/docs/marketplace-storage （2026-09-17）
- Vercel Blob：https://vercel.com/docs/vercel-blob （2026-08-26）、`/public-storage`（2026-08-11）、`/private-storage`（2026-09-15）、`/server-upload`（2026-09-15）、`/using-blob-sdk`（2026-08-26）
- Blob 價格：https://vercel.com/docs/vercel-blob/usage-and-pricing （2026-09-23）、https://vercel.com/docs/pricing/regional-pricing/iad1 （2026-09-14）、https://vercel.com/pricing
- 圖片最佳化：https://vercel.com/docs/image-optimization （2026-08-13）、`/limits-and-pricing`（2026-11-12）
- Pro 方案：https://vercel.com/docs/plans/pro-plan （2026-09-15）
- Next.js 16.5.1 文件（`node_modules/next/dist/docs/` 底下，2026-12-15 讀）：
  - `app/api-reference/config/next-config-js/serverActions.md`（`bodySizeLimit` 預設 1MB、multipart 額外資料、`allowedOrigins`、experimental）
  - `app/guides/server-actions.md`（安全、依序送出、同一個回應帶回畫面、選哪一種快取更新、部署）
  - `app/api-reference/directives/use-server.md`（檔案層級只能 export async 函式、從 cookie 讀身分）
  - `app/api-reference/functions/updateTag.md`、`refresh.md`
  - `app/guides/forms.md`（`useActionState` 簽章、`pending`）
  - `app/guides/authentication-with-cache-components.md`、`messages/blocking-prerender-runtime.md`、`app/guides/instant-navigation.md`（`instant = false`、只影響該層）
  - `app/api-reference/directives/use-cache.md`、`app/guides/how-revalidation-works.md`（serverless 的記憶體快取、跨實例失效）
  - `app/guides/self-hosting.md`（`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`）
  - `app/api-reference/components/image.md`（`remotePatterns` 用 `new URL`）
  - 文件沒寫、看原始碼確認的：`node_modules/next/dist/server/app-render/action-handler.js`（1 MB = 1,048,576 位元組；超過丟 413、不執行 action）

**查不到／沒查**：Vercel 會不會讓 `'use cache'` 的標籤失效傳到每個實例（Next 文件沒寫，Vercel 文件沒查；§3.8.3 用實測）；Pro 方案的圖片最佳化有沒有獨立免費額度（查不到）；iad1 以外區域的 Blob 價格（沒查，部署區域決定後再查）；瀏覽器直接上傳的單檔上限（沒查，沒用到）；第三方物件儲存的價格（沒查）。

## 8. 還沒定（不擋 006）
- iPhone 照片的格式：T13 實測（§5）。
- Vercel 上分類快取跨實例：T13 實測（§3.8.3）。
- 客戶確認截圖（`specs/006-admin/客戶確認/`）之後補。

## 9. 規格審查 25 項的分類
(a) 技術細節，plan 自己決定；(b) 要改規格、客人或林店長看得到，列成 §10 的問題；(c) 不同意審查。

| # | 審查的問題（簡述） | 分類 | 處理 |
| - | ---- | ---- | ---- |
| 1 | 沒有錯誤訊息表 | (b) | C-Q1：給一張建議的訊息表 |
| 2 | 管理員改庫存可能跟下單互相蓋掉 | (a)＋(b) | 不會蓋掉的做法是技術（§3.2，兩種都安全）；「設成幾包」還是「加減幾包」是店長的操作方式 → C-Q2 |
| 3 | 欄位沒有限制 | (b) | 上限是店長會碰到的 → C-Q3（§3.9 建議值）；字數怎麼算、NUL 字元是 (a) |
| 4 | 軟刪除的 SKU 能不能再用、SKU 能不能改 | (b) | 「刪除也不釋放」資料庫已經是這樣（unique 含軟刪除），但店長會碰到 → C-Q4 跟「不能改」一起問 |
| 5 | 至少一個規格的錯誤、別的商品的規格 id | 拆開 | 訊息 → 併入 C-Q1 (b)；別的商品的 id 只有竄改的請求會碰到 → (a) 400 `資料格式不正確`（§3.3） |
| 6 | AC-07 跟 001 的轉址網址不同 | (c) | 見下方 |
| 7 | 同時發生的情況沒寫 | (a) | 「只有一方成功、另一方 409」是條件式更新的結果（§3.4）；取消後才收到付款已由 005 R5＋R6(1) 涵蓋，加整合測試。409 的訊息併入 C-Q1 |
| 8 | 004 狀態圖沒標「管理員取消待付款」 | (a) | 狀態圖是狀態，不分是誰按的；`canChangeTo` 已允許。004 §4 圖上的標籤補「管理員取消」，客人看不到，接案工程師同意即可（小版本） |
| 9 | 取消原因的上限、後綴、客人看不看得到 | (b) | **客人的訂單明細頁現在會顯示取消原因**（`app/orders/[orderNo]/page.tsx:62`），所以客人會看到「（已付款，需人工退款）」→ C-Q9 |
| 10 | 管理員取消已付款訂單會永遠顯示警告 | (b) | 店長看到的畫面 → C-Q10 |
| 11 | 2 MB 怎麼算、看副檔名還是內容、幾張圖 | 拆開 | 位元組與判斷方式 (a)（§3.5）；幾張圖 → C-Q11 (b) |
| 12 | `/uploads/` 在 Vercel 存不住 | (a)＋(b) | 存哪裡是技術（§3.5，Vercel Blob）；費用、002 R6 要改 → C-Q12 |
| 13 | 物流單號格式、能不能改、時區 | 拆開 | 時區 (a)（存 UTC、顯示台北）；格式與出貨後能不能改 → C-Q13 (b) |
| 14 | 分類名稱的上限、大小寫、能不能沒有分類 | (b) | C-Q14（資料庫目前規定一定要有分類） |
| 15 | 報表區間、預設、排行 | (b) | 時區 (a)；其他 → C-Q15 |
| 16 | 已付款後取消的訂單不算營業額 | (b) | C-Q16 |
| 17 | 營運摘要的定義 | (b) | C-Q17 |
| 18 | 向綠界查詢失敗沒有訊息 | (b) | C-Q18 |
| 19 | 查詢的幾種特殊情況 | 拆開 | 訂單已取消時更新 → 照 005 R5（付款 `PAID`、訂單不動、警告），(a)；付款時間用 `PaymentDate` → 同 005 R4，(a)；我們是 `PAID` 綠界卻說未付款要不要提示、第二次按的畫面 → C-Q19 (b) |
| 20 | 「同一套規則」太模糊 | (a) | §3.4.5 列出實際套用的步驟；規格用語在 v1.4 順便改，不影響行為 |
| 21 | 會員列表、訂單列表沒有規則 | (b) | C-Q21 |
| 22 | Server Action 沒有 HTTP 狀態碼 | (c) | 見下方 |
| 23 | 「照查詢結果更新」只有接案工程師同意 | (c) | 見下方 |
| 24 | plan.md 不存在 | (a) | 就是這份 |
| 25 | AC 太籠統 | (a) | 測試寫法（§4）；草稿 AC-11～AC-29 的文字要等 C-Q1 等訊息定案，在 v1.4 一起寫 |

**(c) 不同意的理由**（2026-12-15 接案工程師同意；規格 v2.0 照這個處理：AC-07 改成引用 001，#22 寫在規格開頭一句，#23 不另外取得同意）
- **#6（嚴重度不同意）**：006 AC-07 的預期欄已經寫「（001-auth AC-06、AC-11、AC-12）」，實作和測試照 001 做（§3.1、§4），不會寫出兩種測試；沒登入呼叫 Server Action 回 403 也已經在 001 R8。所以不是 🔴。不過重述的文字確實跟 001 不一致，建議 v1.4 把 AC-07 改成「見 001-auth AC-06、AC-11、AC-12」，不再重寫一遍。這是改文字、不改行為，接案工程師同意即可。
- **#22**：constitution §2 已經規定「API 和 Server Action……包成 `AppResponse`」，001 R8 也寫了後台 action 回 403 的格式（`{ code, message, data: null }`）。規格裡的 400／409 就是 `AppResponse.code`，不用每份規格再寫一次。plan §3.1 寫明即可，規格不改。
- **#23**：「照查詢結果更新」的效果，跟綠界的付款通知晚一點才到完全一樣（同一個函式，005 R3～R5 那套規則林店長已經同意過）；客人不會看到新的行為，只會看到本來就該看到的「已付款」。所以不需要另外取得林店長同意。不過這次反正要問他一批問題，§10 C-Q19 的說明裡順便讓他知道有這顆按鈕。

## 10. 問題原文（2026-12-15 已回答，決定見 §6）

### 給林店長（客人或店長看得到的；每題附建議）
> 這段是寫給林店長看的，盡量不用技術名詞。（寫的時候預計升 v1.4；因為 R6 要改到 005 已完成的程式，實際升成 v2.0，見規格變更紀錄。下面保留原文。）
> 編號跟審查的項目編號一樣（C-Q9 = 審查 #9），所以中間有跳號。

- **C-Q1 後台畫面上的錯誤訊息，用這些字可以嗎？**（建議照用）
  | 什麼時候出現 | 建議的字 |
  | ---- | ---- |
  | 商品的貨號（SKU）跟別的商品重複 | `貨號 ETH-250 已經用過了` |
  | 商品一個規格都沒有 | `每個商品至少要有一個規格` |
  | 改庫存時剛好有客人下單 | `庫存已經變動（目前 7 包），請重新整理後再改` |
  | 分類名稱重複 | `分類名稱已經存在` |
  | 分類底下還有商品（含下架的） | `這個分類底下還有商品，不能刪除` |
  | 圖片太大 | `圖片不能超過 2 MB`（規格已有） |
  | 圖片不是 jpg、png、webp | `圖片只能是 jpg、png 或 webp` |
  | 出貨時沒填物流單號 | `請填寫物流單號` |
  | 不是已付款的訂單按出貨 | `只有已付款的訂單可以出貨` |
  | 不是已出貨的訂單按完成 | `只有已出貨的訂單可以完成` |
  | 取消時沒寫原因 | `請填寫取消原因` |
  | 已出貨、已完成、已取消的訂單按取消 | `只有待付款或已付款的訂單可以取消` |
  | 上傳或儲存時網路斷線、或網站剛更新過（要重新整理） | `上傳失敗，請重新整理後再試` |
  | 兩個人同時處理同一張訂單，晚按的那個人 | 用上面對應的那句（例如另一個人剛出貨，你再按取消 → `只有待付款或已付款的訂單可以取消`），並把畫面更新成最新狀態 |
- **C-Q2 改庫存的方式？** (A) 直接填「現在有幾包」（例如盤點後填 12）；如果填的時候剛好有客人買走，系統會請你重新整理再填一次，不會算錯。(B) 填「進了幾包、少了幾包」（+20、−2），系統幫你加減，不會跟客人下單衝突。**建議 (A)**，比較直覺；兩種都不會超賣。也可以兩種都做。
- **C-Q3 各欄位的上限，這些數字可以嗎？** 商品名稱 50 字、描述 2000 字、規格名稱 30 字、價格 1～100,000 元、庫存 0～9,999 包、貨號 30 個英文數字或「-」、分類名稱 20 字、物流單號 30 個英文數字或「-」、取消原因 100 字。剛好等於上限都可以。**建議照這些數字**；如果有比較長的商品名稱，告訴我最長的例子。
- **C-Q4 貨號（SKU）的規則？** (1) 一旦建立就不能改（要改就刪掉規格再新增一個）；(2) 刪掉的規格，它的貨號也不能再給新的規格用；(3) 大小寫、前後空白都不算不同，`eth-250` 會自動變成 `ETH-250`。**建議三項都照這樣**：舊訂單用貨號對帳時才不會對錯。
- **C-Q9 取消原因客人看得到，「（已付款，需人工退款）」也要給客人看嗎？** 現在客人的訂單頁會顯示取消原因。如果你寫「缺貨」，客人會看到「缺貨（已付款，需人工退款）」。**建議**：客人只看到你寫的原因，後面再加一句給客人的話，例如「缺貨（已付款，我們會盡快退款給您）」；「需人工退款」只在後台顯示。原因最多 100 字、只打空白算沒填。
- **C-Q10 你自己取消已付款的訂單，後台也要一直顯示「訂單已取消但收到付款，請人工處理（退款）」嗎？** 照現在的規則會一直顯示，而且跟「意外收到付款」（例如客人付款太晚、訂單已經自動取消）看起來一樣。**建議**：你自己取消的，改顯示「已付款後取消，請到綠界後台退款」；意外收到的才顯示原本那句。另外**建議**訂單列表上有警告的訂單加一個紅色標記，不用一張一張點進去看。
- **C-Q11 一個商品放幾張圖？** **建議一張**（現在的網站只準備了一張圖的位置）。要放多張的話，前台商品頁也要改，工作量會多一些。
- **C-Q12 圖片存放的地方和費用。** 網站放在 Vercel，Vercel 不會保留網站自己存下來的檔案，所以商品圖片要放進 Vercel 另外提供的「圖片空間」（Vercel Blob）。費用從你每月付的 US$20（Pro 方案）裡內含的用量額度扣，用完才另外算錢：存放每 GB 每月約 US$0.023，100 張商品圖大約 50 MB，**每月不到 US$0.01**；客人看圖的流量也從同一個額度扣。**建議用 Vercel Blob**。需要你同意的是：規格裡「圖片網址以 `/uploads/` 開頭」改成「圖片放在 Vercel 的圖片空間」（客人看起來沒有差別）。
- **C-Q13 物流單號出貨後可以改嗎？** 填錯的時候很需要。**建議可以改**（只有「已出貨」時能改，已完成就不能），並記下最後修改的時間。單號只能是英文、數字和「-」。
- **C-Q14 分類的規則？** (1) 「咖啡豆」和「咖啡豆 」（多一個空白）算同一個；英文大小寫不同算不同；(2) 每個商品一定要選一個分類。**建議照這樣**（現在的網站本來就要求商品有分類）。
- **C-Q15 銷售報表怎麼算？** **建議**：(1) 日期區間含頭含尾（12/1～12/1 就是 12/1 一整天，台灣時間）；(2) 沒選的時候預設最近 30 天（含今天），最長一次查 366 天；(3) 營業額含運費，分類銷售額和商品排行**不含運費**，所以分類加起來會比營業額少，差的就是運費，報表上會寫一行說明；(4) 商品排行依**賣出的件數**，件數一樣比金額，列前 10 名。
- **C-Q16 已經付款、後來被你取消的訂單，要不要算營業額？** 照現在的規則不算（就算你還沒退款）。**建議照現在的規則不算**；另外在報表加一行「已付款後取消：N 張、金額 X 元」，提醒你還有哪些錢要退。
- **C-Q17 首頁營運摘要怎麼算？** **建議**（都用台灣時間）：今日營業額 = 今天付款的訂單金額（含運費，跟報表同一個算法）；今日訂單數 = 今天付款的訂單張數（不含還沒付款、已取消的）；待出貨 = 已付款、還沒出貨的張數；近 7 天 = 含今天往前 7 天；近 30 天熱銷 Top 5 = 依件數。
- **C-Q18 向綠界查詢失敗時顯示什麼？** **建議**：綠界說太早查（付款後要等一段時間才能查）→ `綠界目前不能查詢，請 30 分鐘後再試`；網路或綠界沒回應 → `查詢失敗，請稍後再試`；綠界回了看不懂的內容 → `查詢結果無法辨識，請到綠界後台查看`。
- **C-Q19 查詢時的兩種特殊情況。** (1) 我們這裡是「已付款」，綠界卻說「未付款」或「交易未成立」：**建議**顯示紅字「綠界查無這筆付款，請到綠界後台確認」，但不自動改任何資料。(2) 已經按過「照查詢結果更新」又按一次：**建議**顯示「這筆付款已經是已付款，不用更新」，資料不變。順便說明：「照查詢結果更新」這顆按鈕，是在綠界的付款通知沒送到時，讓你手動補上；結果跟通知有送到時一模一樣。
- **C-Q21 訂單列表和會員列表要有哪些功能？** **建議**：訂單列表顯示訂單編號、下單時間、收件人、金額、狀態、警告標記，每頁 20 筆，可以用狀態篩選、用訂單編號或收件人姓名搜尋；會員列表顯示姓名、Email、手機、註冊時間、訂單數，每頁 20 筆，可以用姓名或 Email 搜尋，只能看不能改（密碼完全不顯示）。另外：v1 沒有「誰在什麼時候改了庫存、取消了訂單」的紀錄。目前只有你一個管理員帳號，**建議先不做**，以後有店員再加。

- **C-Q26 用手機拍的商品照片，常常超過 2 MB，怎麼辦？** 現在的規則是「圖片 2 MB 以內」，超過就不能上傳。手機直接拍的照片通常是 3～5 MB，你得先用別的 App 縮小才能傳。選項：(1) 照現在的規則，超過 2 MB 就請你自己縮小；(2) 後台在上傳前**自動把照片縮小**（例如長邊 1600 像素），手機照片可以直接傳，網站上看起來一樣清楚，客人開頁面也比較快。**建議 (2)**，但要多做一點畫面上的工作；選 (2) 的話，規格的「2 MB 以內」會改成「縮小後 2 MB 以內」。
  （另外說明：網站系統本身預設只收 1 MB 以內的資料，這個我們會調成剛好容得下 2 MB 的圖片，你不用做什麼。）

### 技術的（接案工程師自己決定，列出來留紀錄）
- **T-Q1 Next.js 文件**：~~`node_modules` 不存在~~ → 已解決（2026-12-15 接案工程師跑了 `npm ci --ignore-scripts`），§3.7、§3.8 已依文件寫完。
- **T-Q2 Blob 的區域**：要跟 Function 的區域一致（例如都放 `hnd1` 東京或 `sin1` 新加坡，比較靠近台灣）。Blob 區域建立後不能改。區域的價格這次只查了 iad1。**建議**：部署時跟 Function 一起決定，查那個區域的價格再寫進 `docs/deploy.md`。
- **T-Q3 `VARCHAR` 的新 migration**：§3.9 的上限要不要在資料庫也加？**建議加**（程式有 bug 時資料庫擋得住），正式資料庫還沒上線，沒有搬資料的問題。
- **T-Q5 用 experimental 的 `serverActions.bodySizeLimit`**：Server Action 預設只收 1 MB，2 MB 的圖片會被 Next 用 413 擋掉，連我們的程式都不會執行（§3.7.1）。這個設定還是 experimental，而且全站共用（登入、註冊的 action 也變成能收 2.1 MB）。**建議接受**，設 `'2100kb'`，在 `next.config.ts` 的註解寫上原因，比照 2026-12-14 同意 `authInterrupts` 的做法。不接受的話，只能用 §3.7.1 的選項 B／C，那兩種都要改規格開頭和 001 R6（加一支 `/api/admin/**`）。
- **T-Q6 Vercel 上的分類快取**（§3.8.3）：Next 文件說 serverless 的記憶體快取跨實例不一定同步，Vercel 有沒有處理查不到。**建議**：preview 實測 002 AC-08；會看到舊名稱就把 `cacheLife` 縮成 `'minutes'` 或拿掉分類快取（002 的技術決定，不改規格）。
- **T-Q4 006 的任務順序**：權限外殼與檢查測試 → 分類 → 商品與庫存（含並行測試）→ 圖片 → 訂單出貨／完成／取消 → 列表 → 報表與摘要 → R9（等 005 T8、T14）→ 安全審查。**建議照這個順序**。

## 11. 讀 Next.js 文件的狀況
- 2026-12-15：這個 clone 沒有 `node_modules`。試著把 lockfile 鎖定的 `next@16.5.1` 下載到專案外的暫存資料夾讀 `dist/docs/`，被權限擋下，沒有繞過。等接案工程師決定（§10 T-Q1）。
- 2026-12-15（定稿時補）：`'use server'` 檔輸出由高階函式產生的函式，執行期只檢查 `typeof === 'function'`（`dist/build/webpack/loaders/next-flight-loader/action-validate.js`），但文件的寫法都是 `export async function`（`docs/messages/invalid-use-server-value.md`），所以 §3.1 改成每個 action 都寫 `export async function`。
- 2026-12-15：接案工程師在專案裡跑了 `npm ci --ignore-scripts`。讀了 §7 列的文件（next 16.5.1），補完 §3.7、§3.8。body 上限超過時的行為文件沒寫，另外看了 `dist/server/app-render/action-handler.js` 確認。

## 12. v3.0 到店自取（上線後變更）
> 對應規格 **006 v3.1**、004-orders v2.1（2026-12-20）、ADR-003。資料表、舊訂單、部署順序寫在 `specs/004-orders/plan.md` §8.2～§8.4（資料表只有 004 那一個 migration，006 不另外加）。這一節只寫後台要改的程式。

### 12.1 做法摘要
- 後台的所有訂單操作都多看一個欄位 `fulfillmentMethod`。**宅配的行為不變**：出貨、改物流單號、完成、取消的條件式更新只多一個 `fulfillmentMethod: 'DELIVERY'` 條件，宅配訂單的結果跟現在一樣，原本 AC-01～AC-49 的測試預期值都不改。
- 自取多兩個操作：「可以取貨了」`PAID → SHIPPED`（記 `shippedAt`）、「已取貨」`SHIPPED → COMPLETED`（記 `completedAt`），寫法跟出貨、完成一樣是**一句條件式更新**。
- 報表、營運摘要不用改程式（R7、R8：照 `PAID`／`SHIPPED`／`COMPLETED` 算，自取自動算進去）；加測試確認（AC-48、AC-49）。
- 付款警告 `paymentWarnings()` 不用改（ADR-003：R6(1) 看 `paidAt`，取消可取貨的自取訂單一樣有值）。

### 12.2 訂單操作（R4、R4a、R5；AC-39～AC-45、AC-50～AC-53）
**檢查順序**（規格 v3.1 R4a）：`runAdminAction` 的權限（403）→ zod（訂單編號格式、物流單號、取消原因；400）→ service：找不到（404）→ 取貨方式（409）→ 狀態（409）。前兩步是現有的 `runAdminAction`，不用改；service 的部分照下面。

**條件式更新 + 失敗時再讀一次決定訊息**（§3.4 的做法，`failUnchanged` 擴充）：
```ts
// 出貨：宅配才能出貨
updateMany({ where: { orderNo, status: 'PAID', fulfillmentMethod: 'DELIVERY' }, data: { status: 'SHIPPED', trackingNo, shippedAt: now } })
// 可以取貨了：自取才能按
updateMany({ where: { orderNo, status: 'PAID', fulfillmentMethod: 'PICKUP' }, data: { status: 'SHIPPED', shippedAt: now } })
// count = 0 → failUnchanged(orderNo, { method: 'PICKUP', wrongMethod: M.readyNotPickup, wrongStatus: M.readyNotPaid })
//   讀 { status, fulfillmentMethod }：沒有 → 404；取貨方式不是 method → 409 wrongMethod；否則 → 409 wrongStatus
```
| 操作 | `where` 多的條件 | 取貨方式不對 | 狀態不對 |
| ---- | ---------------- | ------------ | -------- |
| 出貨 `shipOrder` | `DELIVERY` | `到店自取的訂單不用出貨` | `只有已付款的訂單可以出貨`（不變） |
| 改物流單號 `updateTrackingNo` | `DELIVERY` | `到店自取的訂單沒有物流單號` | `只有已出貨的訂單可以修改物流單號`（不變） |
| 完成 `completeOrder` | `DELIVERY` | `到店自取的訂單請按「已取貨」`（v3.1） | `只有已出貨的訂單可以完成`（不變） |
| 可以取貨了 `markReadyForPickup`（新） | `PICKUP` | `只有到店自取的訂單可以通知取貨` | `只有已付款的訂單可以通知取貨` |
| 已取貨 `markPickedUp`（新） | `PICKUP` | `只有到店自取的訂單可以標記已取貨`（v3.1） | `只有可取貨的訂單可以標記已取貨` |
- 取貨方式下單後不會變（004 R15），所以失敗後再讀到的取貨方式一定準；狀態可能在這中間又變了，但反正是「狀態不對」那句。
- service 開頭照 §3.4.1 的習慣用 `canChangeTo(from, to, method)` 再檢查一次箭頭。
- 「可以取貨了」不寫 `trackingNo`（維持 `null`，AC-39）。
- 新的兩個 action（`app/admin/_actions/orders.ts`：`markReadyForPickupAction`、`markPickedUpAction`）只收隱藏欄位 `orderNo`，用 `export async function` + `runAdminAction`（§3.1）；`admin-actions-guard` 會自動測到。

**管理員取消**（R5 v3.0／v3.1、AC-44、AC-45、AC-51、AC-52）：§3.4.3 的流程，改兩個地方：
```
SELECT id, status, fulfillment_method FROM orders WHERE order_no = $1 FOR UPDATE
可以取消的狀態：宅配 [PENDING_PAYMENT, PAID]（不變）；自取 [PENDING_PAYMENT, PAID, SHIPPED]
  不在裡面 → 409：宅配 `只有待付款或已付款的訂單可以取消`（不變）；自取 `只有待付款、已付款或可取貨的訂單可以取消`
後綴：status 是 PAID 或（自取的）SHIPPED → 加「（已付款，我們會盡快退款給您）」
cancelOrderTx(tx, id, [status], reason, now, fulfillment_method)   // 004 T17 加的第 6 個參數
```
- 先 `FOR UPDATE` 鎖住，所以「取消 vs 已取貨」「取消 vs 可以取貨了」都會排隊：先鎖到的先做，後面的照新狀態判斷（規格 v3.1 R4a）。「可以取貨了」和「已取貨」本身是一句 `UPDATE`，也會等取消的交易 commit 再用新狀態判斷條件（跟 004 plan §3.1 扣庫存同一個道理）。
- 庫存：`cancelOrderTx` 照明細全部加回（林店長 2026-12-20：現磨的也加回）。

### 12.3 列表、明細、摘要、報表（R7、R8、R10；AC-46～AC-49）
- `lib/validation/admin.ts`：`adminOrderListQuery` 多 `method`（`z.enum(['DELIVERY','PICKUP']).optional().catch(undefined)`，跟 `status` 一樣給錯不報錯，AC-46 的 `abc`）；`parseAdminOrderListQuery` 的 `pickParams` 加 `method`。
- `listAdminOrders`：`where` 多 `fulfillmentMethod`；`select` 多 `fulfillmentMethod`；狀態中文用 004 的 `statusLabel(status, method)`（不再直接用 `STATUS_LABELS`）。`需人工處理` 的 SQL 不用改。
- 狀態篩選選項的文字：`SHIPPED` 寫「已出貨／可取貨」、`COMPLETED` 寫「已完成／已取貨」（R10），放在 `lib/admin/messages.ts` 或頁面常數，不要改 `STATUS_LABELS`。
- `getAdminOrder`／`AdminOrderDetail`：多 `fulfillmentMethod`、`statusLabel`；自取不回地址、物流單號給畫面顯示（資料還是在，畫面不顯示）。
- `salesReport`、`dashboard`：**不改程式**，只加測試（AC-44 的報表部分、AC-48、AC-49）。

### 12.4 畫面
- `components/admin/OrderActions.tsx`：按鈕依取貨方式和狀態（R4a）：宅配照舊；自取 `PAID`：「可以取貨了」、取消；自取 `SHIPPED`：「已取貨」、取消（取消原因欄位共用）。「已取貨」旁邊提醒「先對照訂單編號和收件人手機末三碼」（R19）。
- `app/admin/orders/page.tsx`：多一欄取貨方式、取貨方式篩選（全部／宅配／到店自取），跟狀態篩選、搜尋一起放進網址參數。
- `app/admin/orders/[orderNo]/page.tsx`：取貨方式；自取不顯示收件地址、物流單號，顯示「到店自取」、可取貨時間（`shippedAt`）、取貨時間（`completedAt`）；收件人手機照常顯示（店員要核對末三碼）。

### 12.5 訊息
`lib/admin/messages.ts` 加 8 句（v3.0 的 6 句 + v3.1 的 2 句），一字不差照規格錯誤訊息表。宅配那句 `只有待付款或已付款的訂單可以取消` 不動。

### 12.6 測試與規則
- **原本 AC-01～AC-49 的測試預期值不能改**；宅配的測試資料不帶取貨方式（預設 `DELIVERY`）。舊測試因為這次改動失敗，代表宅配的行為被改到，要改程式。
- 跟 004 一樣，有並行的測試要做突變確認（暫時拿掉 `where` 的 `fulfillmentMethod`／`status` 條件，看到失敗再改回來）。
- 依賴 004：T12（migration）、T13（`canChangeTo`／`statusLabel`）、T17（`cancelOrderTx` 的 `method` 參數）。
- 安全審查跟 004 一起做（004 tasks T22）。

| AC | 測試檔 |
| -- | ------ |
| AC-39、AC-40、AC-42、AC-43、AC-50、AC-53 | `tests/integration/admin-orders-pickup.test.ts`（新） |
| AC-44、AC-45 | 同上（取消、庫存、原因、警告、`需人工處理`）；報表的部分在 `admin-reports.test.ts` |
| AC-41、AC-51、AC-52 | `tests/integration/admin-orders-concurrency.test.ts`（加在後面，原本的不動） |
| AC-46 | `tests/unit/admin-validation.test.ts`（`abc`）+ `tests/integration/admin-order-list.test.ts` |
| AC-48、AC-49 | `tests/integration/admin-reports.test.ts` |
| AC-47、AC-46 畫面 | `tests/e2e/admin-pickup.spec.ts`（新） |
| AC-07 | 新的兩個 action 用 `USER` 呼叫 → 403（`admin-actions-guard` 和整合測試各一） |

### 12.7 風險
- **宅配被誤擋**：`where` 加了 `fulfillmentMethod: 'DELIVERY'`，如果 migration 沒跑、或測試資料用 SQL 建時漏了預設值，宅配的出貨會變 409。migration 有 `DEFAULT 'DELIVERY'`，T12 跑完整 e2e 確認。
- **退版**：新程式退回舊版時，自取訂單在舊後台會顯示成宅配、出現「出貨」按鈕（004 plan §8.4「出問題怎麼退」），要人工處理。

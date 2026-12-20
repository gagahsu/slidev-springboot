# 003 購物車：技術計畫

> 對應規格 v1.4。規格寫「做什麼」，這份寫「怎麼做」。不可以違反 `specs/constitution.md`。
> API 欄位以 `specs/contracts/openapi.yaml`（1.4.0）為準（`/api/cart`、`/api/cart/items`、`/api/cart/items/{variantId}`、`/api/cart/merge`）。

## 1. 做法摘要
購物車有兩個「存放處」：會員存資料庫（`cart_items`，已經在 init migration 裡），訪客存瀏覽器的 `localStorage`。
兩邊共用**同一份純函式規則**（`lib/cart/rules.ts`：上限、庫存、售完、運費、可購買、錯誤訊息、合併數量），伺服器的 service 與瀏覽器的訪客購物車都呼叫它，所以訊息和算法只有一份。
兩邊也共用**同一個畫面**：訪客購物車先轉成跟 API 一樣的 `Cart` 型別，再交給同一個 `<CartView>`；畫面只認 `Cart` 和「加入／改數量／刪除」三個動作，不知道資料存在哪裡。
登入（或註冊）後，頁首裡的一個 client 元件發現「已登入、瀏覽器還有購物車」就呼叫 `POST /api/cart/merge`，成功才清掉瀏覽器的購物車。
不超過上限和庫存靠三層：同一位會員的購物車寫入**用 advisory lock 排隊**、在交易裡重新讀數量與庫存再算、資料庫 `CHECK (quantity BETWEEN 1 AND 10)` 當最後一道防線（§3.4）。

## 2. 檔案
| 層 | 檔案 | 做什麼 |
| -- | ---- | ------ |
| 資料庫 | 不新增 migration | `cart_items_quantity_check CHECK (quantity BETWEEN 1 AND 10)` 在 init migration 裡就已經有了（`20261214182312_init/migration.sql` 手寫的 CHECK 那段）；這裡只用測試確認它有效（2026-12-15 決定，見 tasks.md） |
| 契約 | `lib/contract/openapi.d.ts` | 契約 1.4.0（`CartItem.available`、merge 400）之後重新產生：`npm run contract:types` |
| 共用訊息 | `lib/messages.ts`（新的） | 不 import 任何東西：`COMMON_MESSAGES.badRequest = '資料格式不正確'`；`CART_MESSAGES`、`AUTH_MESSAGES.badRequest`、`lib/http.ts` 都引用它（§3.6） |
| 共用規則 | `lib/cart/rules.ts` | **純函式、只 import 型別和 `lib/messages.ts`**（不 import Prisma／`next/*`／zod），伺服器和瀏覽器都能用：`MAX_QTY = 10`、`MAX_MERGE_LINES = 50`、`FREE_SHIPPING_THRESHOLD = 1000`、`SHIPPING_FEE = 80`、`CART_MESSAGES`、`checkQuantity()`、`checkAdd()`、`checkSetQuantity()`、`lineIssue()`、`calcTotals()`、`mergedQuantity()`（§3.1） |
| 型別 | `lib/types.ts` | 補 `Cart`、`CartItem`、`CartItemRequest`（從 openapi 產生的型別取） |
| 請求檢查 | `lib/validation/cart.ts` | zod：`cartItemRequest`、`quantityBody`、`variantIdParam`、`mergeBody`（§3.6）；訊息用 `CART_MESSAGES` |
| service | `lib/services/cart.ts` | `getCart(userId)`、`addItem(userId, input)`、`setQuantity(userId, variantId, qty)`、`removeItem(userId, variantId)`、`mergeCart(userId, items)`；全部回傳 `Cart` |
| API | `app/api/cart/route.ts`（GET）、`app/api/cart/items/route.ts`（POST）、`app/api/cart/items/[variantId]/route.ts`（PUT、DELETE）、`app/api/cart/merge/route.ts`（POST） | 只做 `requireUser(req)` → zod → service → `ok(cart)`，包在 `handle()` |
| 訪客購物車 | `lib/cart/guest-cart.ts` | 純函式：`parseStored(json)`（壞資料丟掉）、`addGuest(items, input)`、`setGuestQuantity()`、`removeGuest()`、`toCart(items)`；規則呼叫 `rules.ts`（R9） |
| 訪客購物車 | `components/cart/guest-cart-store.ts` | `localStorage` 讀寫 + `useSyncExternalStore` 訂閱（含其他分頁的 `storage` 事件）；key `cafe-shop.guest-cart.v1` |
| 畫面 | `components/cart/useCartStore.ts` | 兩個 hook、同一個介面 `CartStore`：`useGuestCart()`、`useMemberCart(initialCart)`（§3.2） |
| 畫面 | `components/cart/CartView.tsx` | 共用的購物車畫面：明細（不能買的行標原因，R11）、數量、刪除、小計／運費／總額／「再買 X 元免運」、錯誤訊息、訪客提示（AC-15） |
| 畫面 | `components/cart/AddToCart.tsx` | 明細頁的「選規格 + 數量 + 加入購物車」；依 `mode` 用訪客或會員的 store；售完的規格按鈕停用 |
| 畫面 | `components/cart/GuestCartMerger.tsx` | 登入後合併（§3.3）；放在 `SiteHeader` 的 `AccountNav` 已登入分支裡 |
| 頁面 | `app/cart/page.tsx` | Server Component：`getSession()`（在 `<Suspense>` 裡）→ 會員呼叫 `getCart(user.id)` 交給 `<CartView mode="member">`；訪客交給 `<CartView mode="guest">` |
| 頁面 | `app/products/[id]/page.tsx`、`components/layout/SiteHeader.tsx` | 明細頁加 `<AddToCart>`（傳 `mode`）；頁首加「購物車」連結（不顯示件數，§6 Q11）與 `<GuestCartMerger>` |
| 測試工具 | `tests/integration/helpers/cart-fixtures.ts` | 建會員、商品、規格（指定價格、庫存、上下架、已刪除）、購物車行 |

不在這份計畫：結帳（004 讀 `cart_items`、下單後清空）、庫存保留（規格 §3 不做）、合併時通知客人哪些被調整（規格 §3 不做）。

## 3. 關鍵設計

### 3.1 共用規則（`lib/cart/rules.ts`）
同一份規則，伺服器拿資料庫的值呼叫，瀏覽器拿 `localStorage` 的值呼叫：

```ts
type RuleError = { status: 400 | 404 | 409; message: string };

checkQuantity(qty)                                   // 不是整數→資料格式不正確、<1→數量至少 1、>10→每個規格最多 10 件
checkAdd({ existing, adding, stock, onSale })        // R1～R4：existing + adding
checkSetQuantity({ quantity, stock, onSale })        // R2～R4（AC-13、AC-14、AC-16）
lineIssue({ onSale, deleted, stock, quantity })      // R11：null（可購買）或要顯示的原因
calcTotals(lines: { price, quantity, available }[])  // R5、R11：{ itemsAmount, shippingFee, totalAmount, freeShippingGap }
mergedQuantity({ existing, incoming, stock })        // R7：min(existing + incoming, 10, stock)
```

- 回傳 `RuleError | null`，**不丟錯**；service 把它轉成 `BizError(status, message)`，瀏覽器直接顯示 `message`。這樣同一句訊息兩邊一定一樣（R9：「訊息與上表相同」）。
- 檢查順序（兩邊一樣）：
  1. 數量格式（不是整數 400 `資料格式不正確`、< 1、> 10）
  2. 規格存在（`deletedAt` 不是 null 也算不存在）→ 404 `找不到這個規格`
  3. 下架 → 400 `這個商品已下架`
  4. 庫存是 0 → 409 `這個規格已售完`（AC-17）
  5. 相加後 > 10 → 400 `每個規格最多 10 件`
  6. 相加後 > 庫存 → 409 `庫存不足，剩 N 件`，**N = 目前庫存**（規格 R3，不是「還能再加幾件」）
  - 「售完」放在上限前面：庫存 0 時不管數量多少，告訴客人售完最有用。「超過上限」放在「超過庫存」前面：已有 8、加 3、庫存 5 → 回 `每個規格最多 10 件`。
- `lineIssue`（R11）：已下架或規格已刪除 → `這個商品已下架`；庫存 0 → `這個規格已售完`；數量 > 庫存 → `庫存不足，剩 N 件`；其他 → `null`。`available = lineIssue(...) === null`。
- `calcTotals`：只加總 `available` 的行；可購買的小計是 0（空的或全部不能買）→ 全部 0（R5、AC-08）；`freeShippingGap = 小計 > 0 且 < 1000 ? 1000 - 小計 : 0`。
- `mergedQuantity`：`min(existing + incoming, 10, stock)`；資料庫原本 7、庫存剩 4、瀏覽器 1 → 4（規格 R7 v1.4、AC-18）。
- 這個檔案不能 import 任何伺服器專用的東西；只能 import 型別和 `lib/messages.ts`（不 import 任何東西的共用訊息，§3.6）；加一個單元測試讀檔案內容確認。

### 3.2 同一個畫面，兩種存放處
```ts
type CartStore = {
  cart: Cart;                       // 跟 GET /api/cart 的 data 一樣
  mode: 'guest' | 'member';
  add(input: CartItemRequest & GuestSnapshot): Promise<RuleError | null>;
  setQuantity(variantId: number, qty: number): Promise<RuleError | null>;
  remove(variantId: number): Promise<void>;
  pending: boolean;
};
```
- **會員**：`useMemberCart(initialCart)` 用 `fetch` 打 API（cookie 登入、同源，會帶 `Origin`，過得了 ADR-002 的 CSRF 檢查）；成功時 API 回傳整個 `Cart`，直接換掉 state；失敗時把 `{ code, message }` 當成 `RuleError`。初始值由 `app/cart/page.tsx` 呼叫 `getCart()` 給，不打自己的 API（constitution §2）。
  - 收到 401（cookie 過期）：顯示 `請先登入`，旁邊是到 `/login?next=目前頁面` 的連結；**不**改存到瀏覽器（§6 Q10）。
- **訪客**：`useGuestCart()` 讀 `localStorage`，每一行存：
  ```ts
  { variantId, productId, productName, variantName, imageUrl, price, stock, quantity }
  ```
  `price`、`stock` 是**加入當時**的值（R9、R10）。`toCart(items)` 用 `calcTotals` 算出跟 API 一樣的 `Cart`（每行 `available: true`），所以 `<CartView>` 不用分兩套。
  - 加入（明細頁）：用明細頁剛從伺服器拿到的價格、庫存呼叫 `checkAdd`（R9）。同一個規格再加一次時，數量相加，`price`、`stock` 換成這次的值（R10 v1.4），而且用**新的** `stock` 檢查。
  - 改數量（購物車頁）：用存著的 `stock` 呼叫 `checkSetQuantity`（R9 v1.4、AC-14），不打 API；合併時以後端為準。
  - 不做下架檢查：明細頁看不到下架商品（002 回 404），加不進來；已經在瀏覽器裡、後來下架的，合併時伺服器會略過（R7）。
  - `parseStored`：JSON 壞掉、欄位型別不對、數量不在 1～10 的行直接丟掉（瀏覽器的資料可以被改，不可信，伺服器合併時還會再檢查一次）。
  - 用 `useSyncExternalStore`，伺服器端快照是空購物車，避免 hydration 不一致；聽 `storage` 事件，兩個分頁同步。
- `<CartView>` 的差別只有：
  - `mode === 'guest'`：金額下方顯示 AC-15 那句話（一字不差，放 `CART_MESSAGES.guestEstimate`）。
  - 會員的行 `available === false`：用 `lineIssue` 同一套規則顯示原因（R11、AC-19），這一行的小計畫成灰色、不算進金額；已下架的行數量欄停用、只能刪除（R4）；庫存不足的行可以把數量改到庫存以內。原因由畫面用 `CartItem` 的欄位推（契約只給 `available`、`stock`、`quantity`）：`stock === 0` → `這個規格已售完`；`quantity > stock` → `庫存不足，剩 N 件`；其他的 `available === false` → `這個商品已下架`（規格已刪除也顯示這句）。
    - 限制：已下架**而且**庫存也是 0 的行，畫面會顯示「售完」而不是「已下架」。兩個都是真的原因、都不能買，規格 R11 只要求標示原因，所以接受；要精確的話契約得再加一個原因欄位。AC-19 的 B 用庫存大於 0 的下架商品。
- 會員的加入在 `<AddToCart>` 裡，`mode` 由明細頁的 Server Component 用 `getSession()` 決定後傳進來（明細頁本來就在 `<Suspense>` 裡、是請求時才產生）。

### 3.3 登入後合併：什麼時候、誰呼叫
登入、註冊都是 Server Action，成功後在伺服器端 `redirect()`；`localStorage` 只有瀏覽器讀得到。所以合併放在**登入後第一個頁面的 client 端**：

1. `SiteHeader` 的 `AccountNav` 已登入分支放 `<GuestCartMerger />`（這段本來就在 `<Suspense>` 裡、已經知道登入了）。
2. 掛上去時讀 `localStorage`；空的就什麼都不做。
3. 有東西 → 用 `navigator.locks.request('cafe-shop.cart-merge', …)` 拿鎖（同一個瀏覽器開兩個分頁只會有一個在合併；不支援的瀏覽器就不鎖），**拿到鎖之後再讀一次** `localStorage`（另一個分頁可能已經合併完清掉了）。
4. `POST /api/cart/merge`，body `{ items: [{ variantId, quantity }] }`（只送這兩個欄位，價格不送，constitution §3）；超過 50 行只送前 50 行（正常的訪客不會到這麼多）。
5. 200 → 刪掉 `localStorage` 的 key → `router.refresh()`（購物車頁重新拿資料庫的購物車；金額改成以後端為準，R10）。被調整或略過的商品不另外通知（規格 §3）。
6. 400 → 資料本身有問題，再送也一樣：清掉 `localStorage`，避免每換一頁就失敗一次。401 → 不清（下次登入再合併）。網路錯誤或 5xx → 不清，下次換頁再試。

為什麼不在 `loginAction` 裡合併（把購物車放在表單的 hidden 欄位）：伺服器 redirect 之後，瀏覽器不知道合併成功了沒，還是得靠 client 端清 `localStorage`；而且合併失敗不能讓登入失敗。放在頁首一次處理登入、註冊、登入過期後重新登入三種情況。001 plan 說「003 再決定掛在哪裡」，就是這裡。

合併的伺服器端（`mergeCart`，R7、AC-09～AC-11、AC-18、AC-20）：
- route 先用 zod 檢查整包（§3.6）：body 不是 JSON、`items` 不是陣列、超過 50 行 → 400 `資料格式不正確`，購物車不變。
- service 整理每一行：`variantId` 不是正整數、`quantity` 不是正整數 → 略過；`quantity > 10` → 當 10；同一個 `variantId` 出現兩次先相加。
- 一個交易裡：拿這位會員的 advisory lock（§3.4）→ 一次查出所有規格（含商品狀態、庫存、`deletedAt`）與這位會員現有的購物車行 → 每一行：
  - 不可販售（規格不存在、已刪除、下架、庫存 0）→ 略過，資料庫原本那一行**不動**（AC-11）。
  - 否則 `新數量 = mergedQuantity(資料庫原本的, 瀏覽器的, 庫存)` → upsert（AC-09、AC-10、AC-18）。
- 最後回傳 `getCart(userId)`。除了整包格式錯，全部都不報錯（R7）。

### 3.4 怎麼確保不超過上限、不超過庫存
會出問題的情況：同一位會員兩個分頁同時加入、合併和加入同時發生、合併被送了兩次。做法：

1. **同一位會員的購物車寫入排隊**：`addItem`、`setQuantity`、`mergeCart` 都是
   ```ts
   prisma.$transaction(async (tx) => {
     await tx.$queryRaw`SELECT pg_advisory_xact_lock(${CART_LOCK_NS}, ${userId})`;
     // 在鎖裡面重新讀這一行的數量和規格的庫存，再用 rules.ts 檢查、寫入
   });
   ```
   鎖跟著交易結束自動放掉；只鎖這位會員，不影響別人。`CART_LOCK_NS` 是固定的整數常數（避免跟以後別的 advisory lock 撞號）。
   不用 `SELECT … FOR UPDATE`，因為「還沒有這一行」的時候鎖不到東西，兩個交易都會去 insert。
2. **在交易裡重算**：數量一律用「鎖住之後讀到的資料庫數量」+ 這次的數量，不相信瀏覽器說的現有數量。合併時用 `min(相加, 10, 庫存)`，所以送兩次也最多到 10 或庫存。
3. **資料庫 CHECK**：`quantity BETWEEN 1 AND 10`。程式有 bug 時交易會失敗（500），而不是存進 11。
4. `@@unique([userId, variantId])`（已經有）保證 R1 一個規格一行。

**庫存的保證範圍**：購物車不保留庫存（規格 §3、ADR-001），所以只保證「寫入那一刻數量不超過當時的庫存」。之後別人下單把庫存買走，購物車的數量就可能比庫存多：GET 時這一行 `available: false`、標 `庫存不足，剩 N 件`、不算金額（R11）；下單時由 004 的條件式扣庫存擋下。constitution §3 的「不准先查再扣」講的是扣庫存；購物車不扣庫存，所以這裡讀庫存再比較是可以的。

### 3.5 讀購物車（`getCart`，R6、R11）
- 查這位會員的 `cart_items`，join 規格與商品，價格一律用**目前的** `variant.price`（R6），`subtotal = price × quantity`。
- 每一行算 `available`（`lineIssue(...) === null`），已下架、規格已刪除、數量超過庫存的行**照樣回傳**，`calcTotals` 只加 `available` 的行（R11、AC-19）。
- 排序：`createdAt asc, id asc`（先放的在上面）。
- 回傳前用 mapper 組成契約的 `CartItem`，不回 Prisma 物件（constitution §2）。
- 跟 004 的關係：004 R2 用「資料庫購物車」計算訂單金額，但有不能買的行時 004 會直接拒絕下單（下架 400、庫存不足 409），所以客人實際能付的金額一定等於購物車頁顯示的金額。

### 3.6 API 的格式錯誤（規格 v1.4 的錯誤訊息表）
| 情況 | 回應 |
| ---- | ---- |
| 路徑的 `variantId` 不是正整數（PUT、DELETE） | 404 `找不到這個規格` |
| `quantity` 不是整數或沒給（POST、PUT） | 400 `資料格式不正確` |
| `quantity` < 1／> 10（POST、PUT） | 400 `數量至少 1`／`每個規格最多 10 件` |
| body 不是 JSON | 400 `資料格式不正確` |
| merge：`items` 不是陣列或沒給、超過 50 行 | 400 `資料格式不正確`；個別壞掉的行由 service 略過（§3.3） |

- `資料格式不正確` 跟 001 R8a 是同一句，搬到 `lib/messages.ts` 的 `COMMON_MESSAGES.badRequest`（這個檔案不 import 任何東西，所以 `rules.ts` 引用它仍然是純的）；`CART_MESSAGES.badRequest`、`AUTH_MESSAGES.badRequest`、`lib/http.ts` 的 zod fallback 都引用它，不要寫第二份字串（2026-12-15 決定）。
- 所有購物車 API 都只用 `requireUser(req)` 拿到的 `user.id`，路徑或 body 裡都沒有 userId，沒有 IDOR 的空間（constitution §4）；做完照 `docs/security-checklist.md` 跑一次 `security-reviewer`。

## 4. 測試計畫
| AC | 測試檔 | 種類 |
| -- | ------ | ---- |
| AC-01、AC-02 | `tests/integration/cart-add.test.ts`；`tests/unit/guest-cart.test.ts` | 資料庫：一行、數量 2、小計 900；再加 × 3 還是一行、數量 5。單元：訪客購物車同樣的兩個情境，再加一次時價格與庫存換成新的（R10） |
| AC-03 | `tests/unit/cart-rules.test.ts` + `cart-add.test.ts` | 單元：`checkAdd` 8 + 3 → 400；資料庫：回 400、資料庫數量還是 8 |
| AC-04 | 同上 | 單元 + 資料庫：409 `庫存不足，剩 3 件`，購物車不變；另測已有 1、庫存 3、加 3 → 仍是 `剩 3 件` |
| AC-05 | `cart-add.test.ts` | 資料庫：下架商品 400 `這個商品已下架`；另測已刪除規格、不存在的規格 404 `找不到這個規格` |
| AC-06～AC-08 | `cart-rules.test.ts` + `tests/integration/cart-get.test.ts` | 單元：`calcTotals` 999／1000／空；資料庫：GET 回的金額欄位一致、改價後 GET 跟著變（R6） |
| AC-09～AC-11 | `cart-rules.test.ts`（`mergedQuantity`）+ `tests/integration/cart-merge.test.ts` | 資料庫：相加、上限調成 10、庫存調成 4、下架／售完／不存在／已刪除都略過且原本那一行不動、同一個 variantId 出現兩次、空的 items、個別壞掉的行略過、數量 15 當 10 |
| AC-12 | `cart-get.test.ts` + 每支 API 各一個 | 資料庫：不帶 token → 401 `請先登入`；cookie 登入的 POST／PUT／DELETE 沒帶本站 Origin → 403 |
| AC-13、AC-16 | `tests/integration/cart-update.test.ts` | 資料庫：PUT 11 → 400；PUT 下架商品 → 400 且數量還是 1；PUT 不在購物車 → 404 `購物車裡沒有這個商品`；PUT／DELETE 的 `variantId=abc` → 404 `找不到這個規格`；`quantity: 2.5` → 400 `資料格式不正確`；DELETE 不在購物車也 200 |
| AC-14 | `guest-cart.test.ts` + `tests/e2e/cart-guest.spec.ts` | 單元：`setGuestQuantity` 11 → 上限訊息、庫存 3 改 4 → 庫存訊息、數量不變（用存著的庫存）；Playwright：畫面上顯示同樣的訊息 |
| AC-15 | `cart-guest.spec.ts` | Playwright：沒登入、購物車有商品，金額下方有那句話；登入後那句話不見 |
| AC-17 | `cart-rules.test.ts` + `cart-add.test.ts` + `guest-cart.test.ts` | 單元：庫存 0 → 409 `這個規格已售完`（會員與訪客）；資料庫：API 回 409、購物車不變 |
| AC-18 | `cart-rules.test.ts` + `cart-merge.test.ts` | 單元：`mergedQuantity` 7 + 1、庫存 4 → 4；資料庫：同樣情境、不報錯 |
| AC-19 | `cart-rules.test.ts` + `cart-get.test.ts` + `tests/e2e/cart-member.spec.ts` | 單元：`calcTotals` 只算 available；資料庫：三行都回、B／C 的 `available` 是 false、小計 900／運費 80／總額 980；Playwright：B 標 `這個商品已下架`、C 標 `庫存不足，剩 2 件` |
| AC-20 | `cart-merge.test.ts` | 資料庫：`items` 不是陣列、沒給、51 行 → 400 `資料格式不正確`，購物車不變 |
| 並行（R2、R3） | `tests/integration/cart-concurrency.test.ts` | 資料庫：同一位會員同時兩個「加 6」→ 一個成功一個 400，最後是 6；同時兩次合併（各 6、庫存 50）→ 10；名稱用 `AC-03`／`AC-10` 開頭 |
| CHECK | `cart-concurrency.test.ts` | 資料庫：直接用 Prisma 寫 quantity 11 會失敗（確認 init migration 的 CHECK 有生效） |
| 合併流程 | `tests/e2e/cart-merge.spec.ts` | Playwright：訪客加兩樣 → 登入 → 購物車頁看到相加後的數量、`localStorage` 被清掉；註冊也一樣；`AC-09` 開頭 |
| 全部 API | 每個整合測試都呼叫 `expectContract` | 契約（200 和錯誤都驗） |
| `rules.ts` 不含伺服器程式 | `cart-rules.test.ts` | 單元：讀檔案內容，只能 import 型別和 `lib/messages.ts` |

## 5. 風險
- **合併送了但回應沒收到**（網路斷在伺服器 commit 之後）：瀏覽器不清 `localStorage`，下次會再合併一次，數量會多加一次（最多到 10 或庫存）。要完全避免得加「合併請求編號」與一張紀錄表；**這一版接受這個風險，不做**（§6 Q12）。
- **共用電腦**：A 當訪客放了東西、沒登入就走，B 登入時會把 A 的東西合併進 B 的購物車。規格 R7 本來就是這樣，只記錄下來。
- **訪客估算跟登入後不同**：價格（R10）和庫存（R9）都是加入當時的值，客人放了幾天後在購物車頁看到的可能已經不對；畫面有提示，合併後以後端為準，被調整的不另外通知（規格 §3）。
- **`localStorage` 被改**：訪客畫面可能顯示亂改的價格；只影響他自己的畫面，合併時伺服器只收 `variantId`、`quantity`，金額一律用資料庫的（constitution §3）。
- **advisory lock**：要確認 Prisma 7 + `@prisma/adapter-pg` 的互動式交易裡 `$queryRaw` 跟後面的查詢用同一條連線（T4 的並行測試會抓到）。
- **`navigator.locks`**：舊瀏覽器沒有，退回不鎖；多分頁同時合併的後果同第一點，最多到 10 或庫存。
- **購物車寫入占住連線池**（T11 審查 F1、tasks T12）：`addItem`、`setQuantity`、`mergeCart` 先開 `prisma.$transaction`（占一條連線），才在 `lockCart` 排隊等 `pg_advisory_xact_lock`。同一位會員大量同時送寫入（例如幾十個 `POST /api/cart/merge`），會把 `PrismaPg` 的預設連線池占滿，其他客人的請求拿不到連線。**這一版接受這個風險，不做**（2026-12-15，接案工程師）；部署時依 Vercel 與雲端 PostgreSQL 的連線上限再評估，可能的做法：`pg_try_advisory_xact_lock` 拿不到就回 409／429（契約要升版）、`$transaction` 明確設定 `maxWait`／`timeout`、`/api/cart/**` 限制請求頻率。
- **契約加了必填的 `available`**：`openapi.d.ts` 要重新產生（T2），之後 `contract:check` 才會過。
- **Next 16**：`useSyncExternalStore`、`router.refresh()`、明細頁加讀 session 的部分，寫之前先查 `node_modules/next/dist/docs/`；明細頁加 `getSession()` 不能讓 002 的頁面變成 build 時連資料庫（T9 做完跑 `npm run build`）。

## 6. 已決定（2026-12-15）
林店長決定（規格升 v1.4、契約 1.4.0，commit `spec(003-cart): v1.4 …`）：
- **Q1**：已下架、規格已刪除、數量超過庫存的行照樣列出、標示原因、不算金額；契約 `CartItem` 加 `available`（規格 R11、AC-19；§3.2、§3.5）。
- **Q2**：`庫存不足，剩 N 件` 的 N = 目前庫存（規格 R3；§3.1）。
- **Q3**：庫存 0 改回 409 `這個規格已售完`（新訊息，規格 v1.4、AC-17；§3.1）。
- **Q4**：合併時資料庫原本的數量已經超過庫存，也調成庫存（規格 R7、AC-18；§3.1）。
- **Q5**：合併時被調整或略過的商品不通知，寫進規格「不做」（§3.3）。
- **Q6**：訪客改數量用加入當時存的庫存，合併時以後端為準（規格 R9；§3.2）。
- **Q7**：訪客同一個規格再加一次，瀏覽器存的價格與庫存換成最新的（規格 R10；§3.2）。

接案工程師同意建議：
- **Q8**：merge 整包格式錯（不是 JSON、`items` 不是陣列、超過 50 行）→ 400 `資料格式不正確`；個別壞掉的行略過、數量大於 10 的當 10（規格 R7、AC-20、契約 merge 加 400；§3.3、§3.6）。
- **Q9**：`quantity` 不是整數或沒給 → 400 `資料格式不正確`；路徑的 `variantId` 不是正整數 → 404 `找不到這個規格`（規格錯誤訊息表、契約 DELETE 加 404；§3.6）。
- **Q10**：cookie 過期時加入購物車收到 401 → 顯示 `請先登入` 和登入連結（帶 `next`），不改存到瀏覽器（§3.2）。
- **Q11**：頁首放「購物車」連結，不顯示件數（§2）。
- **Q12**：合併回應遺失會重複合併一次（最多到 10 或庫存），接受；寫在 §5。

做 T2 時發現（接案工程師，2026-12-15）：
- `cart_items_quantity_check` 在 init migration 裡就有了，不新增 migration（§2）；T2 的其他小決定記在 tasks.md 開頭。

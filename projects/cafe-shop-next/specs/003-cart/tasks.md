# 003 購物車：工作清單

> 一次做一個任務。做完：跑測試、在任務前打勾、commit（`feat(003-cart): T? … [AC-..]`），然後停下來讓人檢查。
> 每個任務都寫對應的 AC；先寫測試看到紅燈，再實作。做法見 `plan.md`（對應規格 v1.4、契約 1.4.0）。
> 畫面任務沒有新的 AC 時，Playwright 測試名稱以 `smoke:` 開頭；有 AC 的照 AC 編號開頭。
> 冒煙測試要測的功能如果已經實作好，照 002 tasks.md 開頭的做法（記錄實際結果、暫時改錯一個預期值確認會失敗、再改回來，回報時註明）。
>
> **已決定（2026-12-15）**：plan §6 的 Q1～Q12 都已回答（Q1～Q7 林店長，規格升 v1.4；Q8～Q12 接案工程師同意建議）。
>
> **已決定（2026-12-15，寫完 plan 之後，接案工程師）**：
> - 購物車裡全部都是不能買的行時，運費 0（規格 R5「沒有可購買的行」；T1、T3）。
> - 檢查順序：售完 → 上限 → 庫存；庫存 0 一律回 409 `這個規格已售完`，不管數量多少（plan §3.1；T1）。
> - 已下架**而且**庫存 0 的行，畫面顯示「售完」而不是「已下架」：契約只給 `available`、`stock`、`quantity`，畫面分不出來。這一版接受，不加原因欄位（plan §3.2；T8）。
> - 合併 API 回 400 時清掉瀏覽器的購物車（再送也一樣會失敗）；401、5xx、網路錯誤才保留（plan §3.3；T10）。
> - 購物車頁的金額不含不能買的行，004 R2 是全部加總：有不能買的行時 004 會拒絕下單，客人實際付的金額不會不同，不改 004（plan §3.5）。
> - 客戶確認截圖（`specs/003-cart/客戶確認/`）之後補。
> - `資料格式不正確` 只有一份：放在新的 `lib/messages.ts`（`COMMON_MESSAGES.badRequest`，這個檔案**不 import 任何東西**）。`CART_MESSAGES`、`AUTH_MESSAGES.badRequest`、`lib/http.ts` 的 zod fallback 都引用它。`rules.ts` 只能 import 型別和 `lib/messages.ts`，單元測試照這個檢查（plan §3.1、§3.6；T1）。

> **已決定（2026-12-15，做 T2 時，接案工程師）**：
> - 不新增 `cart_quantity_check` migration：init migration（`20261214182312_init/migration.sql`）已經有同名的 `cart_items_quantity_check CHECK (quantity BETWEEN 1 AND 10)`，再加一次會因為約束已存在而失敗。T2 只用 `cart-concurrency.test.ts` 確認它有效（plan §2）。
> - 網址的 `variantId` 不合格時，zod 訊息是 `找不到這個規格`；`handle()` 遇到 ZodError 一律回 400，所以 route 用 `safeParse` 轉成 `BizError(404)`（T5）。
> - body 的 `variantId` 不是正整數 → 400 `資料格式不正確`（錯誤表的「請求格式不對」）。
> - `variantId` 超過 PostgreSQL integer 上限（2147483647）也當不合格：網址 → `找不到這個規格`，body → `資料格式不正確`（不擋的話查資料庫會 500）。

> **已決定（2026-12-15，T11 安全審查之後，接案工程師）**：
> - T12（連線池耗盡）這一版**不做**，接受風險：寫進 plan §5「風險」，部署時依 Vercel 與 PostgreSQL 的連線上限再評估。T12 標成「決定不做」並打勾。
> - T13（確認 CHECK 違反時錯誤的 `name`，必要時把 `loggable()` 改成白名單）要做。
> - T14（補「cookie 登入但沒帶 Origin → 403」的測試）要做。
> - T15（`GuestCartMerger` 收到 403）要做，做法：403 時**保留** `localStorage`、這個分頁不再重試（記在 `sessionStorage`）、用 `console.error` 留紀錄、畫面**不顯示**訊息。不採用「清掉 `localStorage`、顯示 `請重新登入`」：403 只會是 Origin 不符（網域或 proxy 設定），重新登入也解決不了；清掉會讓客人的購物車因為不是他造成的問題而不見；而且規格寫明合併「不另外通知客人」，`請重新登入` 也不在錯誤訊息表裡。這個做法不用改規格。

- [x] **T1 共用規則** — `lib/cart/rules.ts`（`MAX_QTY`、`MAX_MERGE_LINES`、`FREE_SHIPPING_THRESHOLD`、`SHIPPING_FEE`、`CART_MESSAGES`、`checkQuantity`、`checkAdd`、`checkSetQuantity`、`lineIssue`、`calcTotals`、`mergedQuantity`）。先寫 `tests/unit/cart-rules.test.ts`：8 + 3 → 400 上限；庫存 3 加 4 → 409 `庫存不足，剩 3 件`；已有 1、庫存 3、加 3 → 還是 `剩 3 件`；庫存 0 → 409 `這個規格已售完`；檢查順序（售完 > 上限 > 庫存）；下架 → 400；`quantity` 2.5 → 400 `資料格式不正確`；小計 999／1000／空的運費與 gap；`calcTotals` 只算 available（AC-19 的數字）；合併 7 + 6（庫存 50）→ 10、0 + 6（庫存 4）→ 4、7 + 1（庫存 4）→ 4；`rules.ts` 只 import 型別和 `lib/messages.ts`（新增，`資料格式不正確` 搬到這裡，`AUTH_MESSAGES`、`lib/http.ts` 改成引用它）。[AC-03, AC-04, AC-06..AC-08, AC-10, AC-13, AC-17, AC-18, AC-19]
- [x] **T2 資料庫 CHECK、契約型別、請求檢查** — 資料庫 CHECK：init migration 已經有 `cart_items_quantity_check`，不新增 migration，只寫測試確認；`npm run contract:types` 重新產生 `lib/contract/openapi.d.ts`（契約 1.4.0），`npm run contract:check` 要過；`lib/types.ts` 補 `Cart`、`CartItem`、`CartItemRequest`；`lib/validation/cart.ts`（plan §3.6 的表）；`tests/integration/helpers/cart-fixtures.ts`。先寫：`tests/unit/cart-validation.test.ts`（0 → `數量至少 1`、11 → `每個規格最多 10 件`、2.5／沒給 → `資料格式不正確`、`variantId=abc` → 不合格、merge 的 `items` 不是陣列／51 行 → 不合格、merge 個別壞掉的行**不**在 zod 擋）；`tests/integration/cart-concurrency.test.ts` 的「直接寫 quantity 11 會失敗」。[AC-13, AC-20 的格式部分]
- [x] **T3 讀購物車** — `getCart`、`app/api/cart/route.ts`。先寫 `tests/integration/cart-get.test.ts`：不帶 token 401 `請先登入`；金額欄位（999 → 運費 80、總額 1079、gap 1；1000；空的）；改價後跟著變（R6）；依加入順序排；AC-19（三行都回、B／C `available: false`、小計 900／運費 80／總額 980）；全部不能買時運費 0；`expectContract`。[AC-06..AC-08, AC-12, AC-19]
- [x] **T4 加入購物車** — `addItem`（advisory lock + 交易，plan §3.4）、`app/api/cart/items/route.ts`。先寫 `tests/integration/cart-add.test.ts`：AC-01～AC-05、AC-17、已刪除／不存在的規格 404、`quantity` 2.5 → 400、cookie 登入沒帶本站 Origin → 403、`expectContract`；`cart-concurrency.test.ts`：同時兩個「加 6」→ 最後 6、其中一個 400。[AC-01..AC-05, AC-12, AC-17]
- [x] **T5 改數量、刪除** — `setQuantity`、`removeItem`、`app/api/cart/items/[variantId]/route.ts`。先寫 `tests/integration/cart-update.test.ts`：PUT 11 → 400；PUT 超過庫存 → 409；PUT 已下架 → 400 且數量不變；PUT 不在購物車 → 404 `購物車裡沒有這個商品`；PUT／DELETE `variantId=abc` → 404 `找不到這個規格`；庫存不足的行改到庫存以內 → 200 且變回 `available: true`；DELETE 不在購物車也 200；401／403；`expectContract`。[AC-13, AC-16, AC-12, AC-19]
- [x] **T6 合併 API** — `mergeCart`、`app/api/cart/merge/route.ts`。先寫 `tests/integration/cart-merge.test.ts`：3 + 2 → 5；7 + 6 → 10；庫存 4 → 4；原本 7、庫存 4、瀏覽器 1 → 4；下架／售完／不存在／已刪除都略過且原本那一行不動；同一個 variantId 兩次先相加；個別壞掉的行略過、數量 15 當 10；空的 items 回原本的購物車；`items` 不是陣列／沒給／51 行 → 400 `資料格式不正確` 且購物車不變；401／403；`expectContract`。`cart-concurrency.test.ts`：同時兩次合併（各 6）→ 10。[AC-09..AC-12, AC-18, AC-20]
- [x] **T7 訪客購物車（不含畫面）** — `lib/cart/guest-cart.ts`（純函式）、`components/cart/guest-cart-store.ts`（`localStorage` + `useSyncExternalStore` + `storage` 事件）。先寫 `tests/unit/guest-cart.test.ts`：加入新規格／同規格相加；再加一次時價格與庫存換成新的、用新的庫存檢查（R10）；改成 11 → 上限訊息且數量不變；庫存 3 改 4 → 庫存訊息且數量不變（用存著的庫存，R9）；庫存 0 加入 → `這個規格已售完`；`toCart` 的金額跟 `calcTotals` 一致、每行 `available: true`；壞掉的 JSON／欄位／數量被丟掉。[AC-01, AC-02, AC-14, AC-17]
- [x] **T8 購物車頁** — `components/cart/CartView.tsx`、`components/cart/useCartStore.ts`（`useGuestCart`、`useMemberCart`，401 顯示 `請先登入` + 登入連結）、`app/cart/page.tsx`、頁首「購物車」連結（不顯示件數）。先寫 `tests/e2e/cart-guest.spec.ts`：`AC-14` 畫面上改成 11／超過庫存看到訊息；`AC-15` 訪客看到估算提示。`tests/e2e/cart-member.spec.ts`：`AC-19` 不能買的行標原因、金額不含它們、已下架的行只能刪除；`smoke: 會員購物車頁顯示資料庫的購物車`；`smoke: 刪除一行`；`smoke: 登入過期時顯示請先登入`。做完跑 `npm run build`。[AC-14, AC-15, AC-19]
- [x] **T9 明細頁加入購物車** — `components/cart/AddToCart.tsx`、`app/products/[id]/page.tsx` 傳 `mode`。在 `cart-guest.spec.ts` 加：`smoke: 訪客從明細頁加入、購物車頁看到`、`smoke: 會員從明細頁加入、重新整理還在`、`smoke: 售完的規格按鈕停用`。做完跑 `npm run build`（確認 002 的頁面沒有變成 build 時連資料庫）。[AC-01, AC-02, AC-17 的畫面]
- [x] **T10 登入後合併** — `components/cart/GuestCartMerger.tsx`（`navigator.locks`、200／400 清 `localStorage`、401／5xx／網路錯誤保留、`router.refresh()`），放進 `SiteHeader` 的已登入分支。先寫 `tests/e2e/cart-merge.spec.ts`：`AC-09` 訪客加 × 3、會員原本 × 2 → 登入後 5 且 `localStorage` 清掉；`AC-10` 超過時調整、畫面沒有錯誤訊息；`smoke: 註冊後也合併`；`smoke: 合併 API 5xx 時 localStorage 保留`。[AC-09, AC-10]
- [x] **T11 安全審查** — 用 `security-reviewer` 審 `app/api/cart/**`、`lib/services/cart.ts`、`GuestCartMerger`（IDOR、CSRF、瀏覽器送來的資料、log）。發現的問題列成新任務，不在這個任務裡改。[全部]

### T11 安全審查另開的任務（2026-12-15）
> 審查結論：**沒有必修的問題**。IDOR（S2）、權限（S1）、cookie 非 GET 的 Origin 檢查（ADR-002）、多餘欄位（S3）、金額只用資料庫價格（S4）、輸入檢查（含 `Infinity`／`NaN`／`1e400`／超過 int 上限／NUL／全形數字）、advisory lock 的 key、錯誤訊息（S9）、localStorage 被竄改的處理都已檢查，沒有問題。
> 已知而且已接受的風險，不另開任務：共用電腦時，上一位訪客的購物車會合併進下一個登入的帳號（plan §5、R7）；合併的回應遺失時會重複合併，但最多到 10 件或庫存（Q12）。
> F1、F2 標「需要人確認」：要不要做、怎麼做，由接案工程師決定。

- [x] **T12（建議）購物車寫入的連線池耗盡（審查 F1）——決定不做（2026-12-15），風險寫進 plan §5，部署時再看** — `lib/services/cart.ts` 的 `addItem`、`setQuantity`、`mergeCart` 先開 `prisma.$transaction`（占一條連線），**才**在 `lockCart` 排隊等 `pg_advisory_xact_lock`；`lib/db.ts` 用 `PrismaPg` 的預設連線池。登入的人同時送幾十個 `POST /api/cart/merge` 就可能把連線池占滿，其他客人的請求拿不到連線。可以考慮的做法：(a) 改用 `pg_try_advisory_xact_lock`，拿不到就回 409／429（契約要加回應，升版）；(b) `$transaction` 明確設定 `maxWait`、`timeout`；(c) `/api/cart/**` 限制請求頻率。先確認部署環境（Vercel + 雲端 PostgreSQL）的連線上限，再決定要不要做、用哪一種；要做就先寫 `cart-concurrency.test.ts` 的測試。[AC-12]
- [x] **T13（低）確認 CHECK 違反時錯誤的 `name`（審查 F2）——2026-12-15 實測是 `PrismaClientKnownRequestError`（code `P2039`），`loggable()` 已經只印 `{ name, code }`，不改 `lib/http.ts`；`cart-concurrency.test.ts` 補兩個 `AC-13 S12` 測試固定這個行為** — `lib/http.ts` 的 `loggable()` 只把 `name` 是 `PrismaClient*` 開頭的錯誤縮成 `{ name, code }`；如果 Prisma 7 + adapter-pg 在 CHECK／約束違反時丟出的錯誤 name 不是這樣，PostgreSQL 的 `detail`（`Failing row contains (...)`）會整段寫進 log。購物車只會印出 id 和數量，但 001 的會員 API 也用同一個 `handle()`。先在 `cart-concurrency.test.ts`（直接寫 quantity 11）記下實際的 `e.name`；如果不是 `PrismaClient*`，把 `loggable()` 改成白名單（只印 `name`、`code`、`message` 的前段），並在 `tests/unit/` 補測試。[S12]
- [x] **T14（低）補「cookie 登入但沒帶 Origin → 403」的測試（審查 F3）——2026-12-15 確認已經涵蓋，不改測試（接案工程師選擇不拆成獨立測試）**：審查說「只測了 `evil.example`」不對，三個檔案的 AC-12「cookie 登入沒帶本站 Origin → 403」測試裡，都先用只帶 `{ cookie }` 的請求測不帶 Origin（請求 helper 是 `if (origin) headers.set('origin', origin)`，沒傳就不帶 header）：`tests/integration/cart-add.test.ts:170`（POST）、`tests/integration/cart-merge.test.ts:264`（POST）、`tests/integration/cart-update.test.ts:236`（PUT）、`:238`（DELETE）。接案工程師實測：暫時把 `lib/auth.ts:55` 改成沒帶 Origin 就放行，三個檔案各有 1 個 AC-12 測試失敗（3 failed | 60 passed）；改回後 `git status` 乾淨。原本的任務說明： — 程式已經擋了（`lib/auth.ts` 的 `requireUser`），但 `cart-add`、`cart-merge`、`cart-update` 三個測試檔都只測了 `Origin: https://evil.example`。各加一個 `AC-12 cookie 登入、不帶 Origin → 403 沒有權限，購物車不變`（PUT 和 DELETE 都要測），避免以後有人改成跟登入 API 一樣「沒帶 Origin 就放行」時沒人發現。測試會直接綠燈：照 002 tasks.md 開頭的做法，暫時改錯一個預期值確認會失敗，回報時註明。[AC-12；ADR-002]
- [x] **T15（低）`GuestCartMerger` 收到 403 一直重試（審查 F4）** — `components/cart/GuestCartMerger.tsx` 把 403 跟 401、5xx 一樣當成「保留、下次再試」。如果網域設定讓 Origin 永遠對不上（預覽網址、自訂網域），每換一頁就會再送一次 merge，而且永遠失敗，客人也看不到提示。**做法（已決定 2026-12-15，理由見開頭「已決定」）**：403 時保留 `localStorage`，這個分頁不再重試（記在 `sessionStorage`），用 `console.error` 留紀錄，畫面不顯示訊息；401、5xx、網路錯誤照舊（保留、下次再試）。先在 `tests/e2e/cart-merge.spec.ts` 加 `smoke: 合併 API 403 時 localStorage 保留、畫面沒有錯誤訊息、換頁不再送`。[AC-09]

## 驗收紀錄
- （`/acceptance 003-cart` 的結果、需要手動驗收的 AC 怎麼驗的）

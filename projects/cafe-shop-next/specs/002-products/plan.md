# 002 商品與分類：技術計畫

> 對應規格 v1.1。規格寫「做什麼」，這份寫「怎麼做」。不可以違反 `specs/constitution.md`。
> API 欄位以 `specs/contracts/openapi.yaml` 為準（`/api/categories`、`/api/products`、`/api/products/{id}`）。

## 1. 做法摘要
三支公開的 GET API，都是「route.ts 讀參數 → zod 整理 → 呼叫 `lib/services/catalog.ts` → 包成 `AppResponse`」。
列表在資料庫裡篩選、排序、分頁；價格排序用 `products.min_price`（起始價，006 改規格時重算），不用把整張表撈回來排。
分類用 Next.js 16 的 `'use cache'` + `cacheTag('categories')` 快取，後台改分類的 Server Action 呼叫 `updateTag('categories')`。
「跟契約一致」靠三層：從 openapi 產生的型別（編譯期）、zod（請求）、契約測試（回應）。見 §3.4。

## 2. 檔案
| 層 | 檔案 | 做什麼 |
| -- | ---- | ------ |
| 資料庫 | `prisma/schema.prisma` | 不用改（`Product.minPrice`、`ProductVariant.deletedAt` 已經有） |
| 共用 | `lib/db.ts` | PrismaClient + `@prisma/adapter-pg`，開發時掛在 `globalThis` 避免熱更新開太多連線 |
| 共用 | `lib/http.ts` | `BizError(status, message)`、`ok(data)`、`handle(fn)`：把 BizError／zod 錯誤／未預期錯誤轉成 `AppResponse`（constitution §2） |
| 契約 | `lib/contract/openapi.d.ts`（產生的，要 commit） | `openapi-typescript` 從 `openapi.yaml` 產生；`npm run contract:types` |
| 契約 | `lib/types.ts` | 從產生的型別取出 `Category`、`ProductListItem`、`ProductPage`、`ProductDetail`、`Variant` 再匯出；service 回傳這些型別 |
| 請求檢查 | `lib/validation/catalog.ts` | `productListQuery`（zod）：categoryId、keyword、sort、page、size 的整理規則 |
| service | `lib/services/catalog.ts` | `listCategories()`、`listProducts(query)`、`getProduct(id)` |
| 快取 | `lib/cache/categories.ts` | `getCachedCategories()`：`'use cache'` + `cacheTag('categories')`，裡面呼叫 `listCategories()`；`CATEGORIES_TAG` 常數給 006 用 |
| API | `app/api/categories/route.ts`、`app/api/products/route.ts`、`app/api/products/[id]/route.ts` | 只做讀參數、zod、呼叫 service／快取、`handle()` |
| 頁面 | `app/products/page.tsx`、`components/catalog/*` | 商品列表頁：搜尋框、分類篩選、排序、分頁（§3.6） |
| 頁面 | `app/products/[id]/page.tsx` | 商品明細頁：名稱、描述、圖片、規格（名稱、價格、庫存／售完） |
| 測試工具 | `tests/helpers/contract.ts`、`tests/integration/helpers/db.ts`、`tests/integration/helpers/catalog-fixtures.ts` | 契約驗證、清資料庫、建測試商品 |

不在這份計畫：明細頁的「加入購物車」（003）、後台的商品／分類管理（006）。

## 3. 關鍵設計

### 3.1 列表查詢（R1～R4）
- 條件固定有 `status = ON_SALE`（R1）；`categoryId` 有給就加；`keyword` 去掉前後空白後非空才加 `name contains keyword`（`mode: 'insensitive'`）。
- 排序：
  | sort | orderBy |
  | ---- | ------- |
  | `price,asc` | `minPrice asc, id asc` |
  | `price,desc` | `minPrice desc, id asc` |
  | `createdAt,desc` | `createdAt desc, id desc` |
  | 其他或沒給 | `sortOrder asc, id asc`（R2） |
  每種都加 `id` 當第二排序，換頁時順序才穩定。
- 分頁：`skip = page * size`、`take = size`；`count` 與 `findMany` 用同一個 where，放在 `$transaction([...])` 裡（同一個快照）。`totalPages = ceil(totalElements / size)`。
- 每個商品帶 `category.name`，以及**沒被刪除**的規格的 `stock`（`where: { deletedAt: null }`），算 `soldOut = 所有規格 stock 都是 0`。
- `price` 直接用 `minPrice`（002 R4 v1.1：沒刪除的規格裡最便宜的，不管庫存）。

### 3.2 參數整理（zod，R2、R3）
規格要求「給錯不報錯」，所以 zod 用來**整理**，不是拒絕：
- `sort`：不在三個值裡 → `undefined`（用預設順序）。AC-04。
- `size`：沒給 → 12；超過 50 → 50（AC-05）。
- `page`：沒給 → 0。
- 其他不合理的值一律**回到預設值、不報錯**（§6 Q1）：
  | 參數 | 不合理的例子 | 變成 |
  | ---- | ------------ | ---- |
  | `page` | `-1`、`abc`、`1.5` | 0 |
  | `size` | `0`、`-3`、`abc` | 12（超過 50 → 50） |
  | `categoryId` | `abc`、`0`、`-1` | 不篩選 |
  | `keyword` | 只有空白 | 不篩選 |
- `page` 超過最後一頁：`content` 是空陣列，`totalElements`／`totalPages` 照實（§6 Q2）。
這是純函式，放單元測試（不用資料庫）。列表頁的 `searchParams` 也用同一個函式整理，網址亂打也不會壞。

### 3.3 明細（R1、R4）
- `id` 不是正整數、找不到、`OFF_SHELF` → 一律 `BizError(404, '找不到這個商品')`（AC-06）。
- `variants`：沒被刪除的，依 `sortOrder, id` 排；只回 `id, name, sku, price, stock`。
- 回傳前用明確的 mapper 組成 `ProductDetail`，不直接回 Prisma 物件（constitution §2）。

### 3.4 怎麼確保回應跟 `openapi.yaml` 一致
1. **型別（編譯期）**：`openapi-typescript` 產生 `lib/contract/openapi.d.ts`，`lib/types.ts` 從裡面取型別：
   ```ts
   import type { components } from './contract/openapi';
   export type ProductListItem = components['schemas']['ProductListItem'];
   ```
   service 與 mapper 的回傳型別都用它，少欄位、型別錯（例如 `price` 變成字串）`tsc` 就會擋下。
   產生的檔案要 commit；`npm run contract:check` = 重新產生 + `git diff --exit-code`，改了 yaml 沒重新產生就失敗。
2. **請求（執行期）**：route.ts 用 zod 整理參數（§3.2）。zod schema 跟 yaml 的 parameters 對照寫，契約測試會用 yaml 的 `enum`／`maximum` 檢查 zod 的結果落在範圍內（例如 `size` 永遠在 1～50）。
3. **回應（契約測試）**：`tests/helpers/contract.ts`
   - 用 `yaml` 讀 `openapi.yaml`，用 Ajv（`ajv/dist/2020`，OpenAPI 3.1 = JSON Schema 2020-12）+ `ajv-formats` 編譯「某 path + method + status」的回應 schema（`$ref` 交給 Ajv 解析，把整份 `components` 加進去）。
   - `expectContract(res, 'get', '/api/products', 200)`：檢查 HTTP 狀態碼、`Content-Type`、body 符合 schema、`body.code === HTTP 狀態碼`。
   - **嚴格模式**：契約的回應 schema 沒寫 `additionalProperties: false`，多送欄位也會過，擋不住「把 Prisma 物件整個送出去」。測試工具在編譯前替回應裡的 object 加上 `unevaluatedProperties: false`（只在測試裡加，不改 yaml），多一個欄位就失敗。
   - 每支 API 的每個 AC 測試都呼叫 `expectContract`；錯誤回應（404）也驗 `AppResponse`、`data: null`。
4. **測試怎麼打 API**：整合測試直接 `import { GET } from '@/app/api/products/route'`，用 `new NextRequest(url)` 呼叫，不用開伺服器；Playwright 另外有一個打真的伺服器的冒煙測試（AC-07）。

### 3.5 分類快取（R5、AC-08）
- `getCachedCategories()` 用 `'use cache'`、`cacheTag('categories')`、`cacheLife('days')`。006 的分類 Server Action 改完呼叫 `updateTag(CATEGORIES_TAG)`。
- `listCategories()`（沒有快取）留在 service，單元／整合測試測它；`'use cache'` 只在 Next.js 執行環境有作用，所以 AC-08 用 Playwright 測（要等 006 的分類管理做好）。
- `cacheComponents: true` 時，沒有讀 request 的 GET route 會在 build 時預先產生 → `/api/categories` 會在 build 時連資料庫。決定：route 裡先 `await connection()` 讓它在請求時執行，資料快取交給 `'use cache'`。見 §5 風險。

### 3.6 前台頁面
- 都是 Server Component，**直接呼叫 service**（`listProducts`、`getProduct`、`getCachedCategories`），不打自己的 API、不直接用 Prisma（constitution §2）。
- 列表頁 `/products`：狀態全部放在網址（`?keyword=&categoryId=&sort=&page=`），用 §3.2 的函式整理；搜尋框是 `<form method="get">`，分類、排序、分頁都是連結，不需要 client 端 JS 也能用。每張卡片顯示圖片（沒有就用佔位圖）、名稱、「NT$ 起始價 起」、售完標示；沒有結果時顯示「找不到符合的商品」。
- 明細頁 `/products/[id]`：`getProduct` 丟 404 → 呼叫 `notFound()`；列出規格名稱、價格、庫存（0 顯示「售完」）。加入購物車的按鈕留給 003。
- `cacheComponents: true`：讀 `searchParams`／`params` 的部分要包在 `<Suspense>` 裡（照 Next 16 文件），寫之前先查 `node_modules/next/dist/docs/`。
- 畫面沒有 AC，用 Playwright 冒煙測試確認主要路徑能走（§4）。

## 4. 測試計畫
| AC | 測試檔 | 種類 |
| -- | ------ | ---- |
| AC-01 | `tests/integration/catalog-products.test.ts` | 資料庫：建 13 個上架 + 1 個下架，第一頁 12 筆、`page` 0、`totalElements` 13、沒有下架的 |
| AC-02 | 同上 | 資料庫：`keyword=耶加` 只回名稱含「耶加」的；另測前後空白、大小寫 |
| AC-03 | 同上 | 資料庫：`price,asc` 起始價遞增；起始價不看已刪除的規格、不看庫存（002 R4 v1.1） |
| AC-04 | `tests/unit/catalog-query.test.ts` + 整合 | 單元：`sort=亂寫` 整理成 `undefined`；資料庫：回 200、照 `sortOrder` |
| AC-05 | `tests/unit/catalog-query.test.ts` + 整合 | 單元：`size=500` → 50；資料庫：60 個商品最多回 50 筆 |
| AC-06 | `tests/integration/catalog-product-detail.test.ts` | 資料庫：下架、不存在、`id=abc` 都是 404 `找不到這個商品`；明細不列已刪除的規格 |
| AC-07 | 上面兩個檔 + `tests/e2e/catalog-public.spec.ts` | 資料庫：不帶 token 三支都 200；Playwright：對真的伺服器不帶 cookie 打三支 |
| AC-08 | `tests/e2e/catalog-categories-cache.spec.ts` | Playwright：先查分類 → 後台改名 → 再查看到新名稱（等 006） |
| 全部 | 每個整合測試都呼叫 `expectContract` | 契約 |
| — | `tests/unit/contract.test.ts` | 單元：`openapi.yaml` 能被 Ajv 編譯；契約工具會擋下多出來的欄位 |
| R2、R3 | `tests/unit/catalog-query.test.ts` | 單元：§3.2 表格裡每個不合理的值都回到預設值；整合：`page` 超過最後一頁回空的 `content` |
| 畫面（沒有 AC） | `tests/e2e/catalog-pages.spec.ts` | Playwright 冒煙：列表頁有商品；搜尋「耶加」只剩相關商品；點分類只剩那一類；第二頁有商品；點商品進明細看到規格與價格；下架商品的明細網址顯示 404 頁 |

資料庫測試前：`TEST_DATABASE_URL` 要先跑 migration（`npm run test:db:prepare` = `prisma migrate deploy`，連測試資料庫）。每個測試檔 `beforeEach` 清空相關資料表，自己建資料，不依賴 seed。

## 5. 風險
- **`/api/categories` 在 build 時被預先產生**：要嘛 build 也要連得到資料庫，要嘛照 §3.5 用 `connection()`。T5 做完要跑一次 `npm run build` 確認。
- **Vercel 上的 `'use cache'`**：文件說 serverless 環境用預設的記憶體快取，不同請求之間不一定共用。分類本來就小，快取沒中只是多查一次；但 AC-08（改了之後看到新的）不受影響。部署時再看要不要設 cache handler。
- **keyword 裡的 `%`、`_`**：要確認 Prisma 的 `contains` 會不會把它們當萬用字元；T3 加一個測試，搜尋 `%` 不能回全部商品。
- **`minPrice` 跟規格不同步**：只有 006 的商品 service 會改規格，在同一個交易裡重算；006 的計畫要寫進去，並加測試。
- **新套件**：`openapi-typescript`、`ajv`、`ajv-formats`、`yaml`（都是 devDependency）。

- **冒煙測試的資料**：Playwright 用 seed 的資料（名稱含「耶加」、15 個上架商品、1 個下架），跑之前要 `npx prisma db seed`；測試只認名稱、不認 id。

## 6. 已決定（2026-12-14，你）
- **Q1**：不合理的參數回到預設值，不報錯（§3.2）。
- **Q2**：`page` 超過最後一頁回空的列表。
- **Q3**：商品列表頁（搜尋、分類、分頁）與明細頁放進 002；畫面沒有 AC，用 Playwright 冒煙測試（§3.6、§4）。

# 002 商品與分類：工作清單

> 一次做一個任務。做完：跑測試、在任務前打勾、commit（`feat(002-products): T? … [AC-..]`），然後停下來讓人檢查。
> 每個任務都寫對應的 AC；先寫測試看到紅燈，再實作。做法見 `plan.md`。
> 畫面任務（T7、T8）沒有 AC，用 Playwright 冒煙測試，測試名稱以 `smoke:` 開頭。
>
> **已決定（2026-12-14，T6 開始前）**
> - Playwright 測試一律放 `tests/e2e/`；`playwright.config.ts` 的 `testDir` 改成 `./tests/e2e`（根目錄的空 `e2e/` 不用）。
> - 冒煙測試要測的功能如果已經實作好（例如 T6 的 API 在 T3～T5 就做完了），紅燈不會是「還沒實作」：記錄第一次跑的實際結果，再暫時把一個預期值改錯，確認測試會失敗，然後改回規格的值。回報時要註明這樣做過。

- [x] **T1 共用基礎與契約工具** — 裝 `openapi-typescript`、`ajv`、`ajv-formats`、`yaml`（devDependency）；`npm run contract:types`／`contract:check`、`test:db:prepare`；產生 `lib/contract/openapi.d.ts`；`lib/types.ts`、`lib/db.ts`、`lib/http.ts`（`BizError`、`ok`、`handle`）；`tests/helpers/contract.ts`（Ajv 2020 + 嚴格模式）、`tests/integration/helpers/db.ts`。先寫 `tests/unit/contract.test.ts`（yaml 能編譯；多一個欄位會被擋）、`tests/unit/http.test.ts`（BizError → `{ code, message, data: null }`）。001 先做的話，已經有的就沿用、只補缺的。[契約基礎，沒有 AC]
- [x] **T2 列表參數整理** — `lib/validation/catalog.ts`；先寫 `tests/unit/catalog-query.test.ts`：`sort` 亂寫 → 預設、`size=500` → 50、沒給 → `page` 0／`size` 12；plan §3.2 表格裡每個不合理的值（`page=-1`／`abc`／`1.5`、`size=0`／`abc`、`categoryId=abc`／`0`、只有空白的 keyword）都回到預設值、不報錯。[AC-04, AC-05]
- [x] **T3 商品列表** — `lib/services/catalog.ts` 的 `listProducts`、`app/api/products/route.ts`、`tests/integration/helpers/catalog-fixtures.ts`；先寫 `tests/integration/catalog-products.test.ts`：只有上架、分頁、keyword（含前後空白、大小寫、`%`）、分類篩選、三種排序、起始價不看已刪除規格與庫存、`soldOut`、`page` 超過最後一頁回空的 `content`、不帶 token 200，每個測試都 `expectContract`。[AC-01..AC-05, AC-07]
- [x] **T4 商品明細** — `getProduct`、`app/api/products/[id]/route.ts`；先寫 `tests/integration/catalog-product-detail.test.ts`：下架／不存在／`id=abc` 都 404 `找不到這個商品`、不列已刪除的規格、規格依 `sortOrder` 排、不帶 token 200、`expectContract`（200 和 404 都驗）。[AC-06, AC-07]
- [x] **T5 分類列表與快取** — `listCategories`、`lib/cache/categories.ts`（`'use cache'`、`cacheTag`、`CATEGORIES_TAG`）、`app/api/categories/route.ts`（先 `await connection()`）；先寫 `tests/integration/catalog-categories.test.ts`：依 `sortOrder` 排、不帶 token 200、`expectContract`（測 `listCategories` 與 route）。做完跑一次 `npm run build`，確認 build 不需要連資料庫。[AC-07；AC-08 的快取部分]
- [x] **T6 公開 API 冒煙測試** — `tests/e2e/catalog-public.spec.ts`：對 `npm run dev` 起來的伺服器，不帶 cookie／token 打三支 API 都 200，回應符合契約。[AC-07]
- [x] **T7 商品列表頁** — `app/products/page.tsx`、`components/catalog/*`（卡片、搜尋框、分類連結、排序、分頁）；Server Component 直接呼叫 `listProducts`／`getCachedCategories`，`searchParams` 用 T2 的函式整理；讀 `searchParams` 的部分包 `<Suspense>`（先查 `node_modules/next/dist/docs/`）。先寫 `tests/e2e/catalog-pages.spec.ts`（先跑 `npx prisma db seed`）：`smoke: 列表頁有商品`、`smoke: 搜尋耶加`、`smoke: 點分類篩選`、`smoke: 第二頁有商品`、`smoke: 亂打網址參數不壞`。[畫面，沒有 AC；R1～R4]
- [x] **T8 商品明細頁** — `app/products/[id]/page.tsx`；呼叫 `getProduct`，404 → `notFound()`；規格列出名稱、價格、庫存（0 顯示「售完」）；不做加入購物車（003）。在 `catalog-pages.spec.ts` 加：`smoke: 從列表點進明細看到規格與價格`、`smoke: 下架商品的明細顯示 404 頁`。[畫面，沒有 AC；R1、R4]
- [x] **T9 分類快取被清掉（等 006）** — 006 的分類 Server Action 呼叫 `updateTag(CATEGORIES_TAG)` 之後才做；`tests/e2e/catalog-categories-cache.spec.ts`：查分類 → 管理員改名 → 再查看到新名稱。[AC-08]

## 驗收紀錄
- （`/acceptance 002-products` 的結果、需要手動驗收的 AC 怎麼驗的）
- **T9（2026-12-19 驗收時打勾）**：006 T3 的分類 action 成功後呼叫 `updateTag(CATEGORIES_TAG)`（`app/admin/_actions/categories.ts`），`tests/e2e/catalog-categories-cache.spec.ts` 在完整 e2e 通過（54 個全過）。突變：註解掉 `updateTag` → 失敗 `Expected value: "器材E2E66755" Received array: ["咖啡豆", "濾掛包", "器材"]`，改回來。測試的錯誤訊息檢查改成只看有文字的 `role="alert"`（Next.js 換頁會放一個空的），見 006 驗收紀錄 2026-12-19。

---
title: 三層測試：Vitest 與 Playwright
routeAlias: ch12
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code · A 線
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    三層測試：Vitest 與 Playwright
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「測試通過不算數，要看過它失敗」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
這一集整理前面一路寫下來的測試。一個人接案，沒有測試人員，測試就是你的同事。重點不在測試工具怎麼用，那些 AI 都會寫；重點在怎麼判斷 AI 寫的測試有沒有在檢查東西。
-->

---

# 今天要學會的三件事

<v-clicks>

- **三層測試**：單元（不用資料庫）、整合（真的資料庫）、瀏覽器（Playwright）
- **證明測試有用**：紅燈、故意改錯預期值、突變
- **誠實的回報**：沒驗到的、偶爾失敗的，都要寫出來

</v-clicks>

<!--
三件事。

（下一步）三層測試。單元測試不用資料庫，最快；整合測試連真的資料庫；瀏覽器測試用 Playwright 開瀏覽器點。

（下一步）證明測試有用。三種方法：先看到紅燈、故意改錯預期值、故意改壞程式。

（下一步）誠實的回報。沒驗到的、偶爾失敗的，AI 有沒有寫出來，你有沒有看。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 三台試喝機

<!--
先講故事。
-->

---

# 故事：三台自動試喝機

<v-clicks>

- **量杯機**：只量配方的比例，不用開火，一秒一杯——每改一次配方都跑
- **試煮機**：真的接水接電、真的煮一杯，要準備一台**專門試煮的機器**，不能用營業中那台
- **神秘客**：從門口走進來、點餐、付錢、拿到杯子，最慢，只走最重要的幾條路
- 還有一個習慣：新買的試喝機，先**故意放一杯錯的**，看它會不會叫

</v-clicks>

<!--
轉角咖啡有三台自動試喝機。

（下一步）量杯機。只量配方的比例，不用開火，一秒一杯。每改一次配方都跑一次。

（下一步）試煮機。真的接水接電，真的煮一杯。要準備一台專門試煮的機器，不能用營業中那台，不然試煮的咖啡會跑到客人桌上。

（下一步）神秘客。真的從門口走進來、點餐、付錢、拿到杯子。最慢，所以只走最重要的幾條路。

（下一步）還有一個習慣：新買的試喝機，先故意放一杯錯的，看它會不會叫。不會叫的試喝機，比沒有更危險，因為你以為有人在把關。
-->

---

# 對應到專案

<Pairs left="轉角咖啡" right="cafe-shop" rows="cup,量杯機=code,npm test：單元測試，不用資料庫|machine,試煮機（專用機器）=server,npm run test:db：連 TEST_DATABASE_URL|customer,神秘客=browser,npm run e2e：Playwright 冒煙測試|no,故意放一杯錯的=no,紅燈、改錯預期值、突變" />

<!--
對應到專案。

（下一步）量杯機是 npm test，單元測試，不用資料庫。

（下一步）試煮機是 npm run test:db，連一個專門的測試資料庫。

（下一步）神秘客是 npm run e2e，Playwright 開瀏覽器走一遍。

（下一步）故意放一杯錯的，就是今天的重點：紅燈、改錯預期值、突變。
-->

---

<Poll question="資料庫測試為什麼要另外一個 TEST_DATABASE_URL？" options="比較快｜測試會清空資料，不能碰開發或正式的資料｜Prisma 規定的｜為了省錢" answer="2" />

<!--
想一想：資料庫測試為什麼要另一個資料庫？

（下一步）因為測試每次都會清空資料、重新建立。連到開發用的資料庫，你手動建的測試商品會不見；連到正式的，那就是事故了。所以設定檔裡，沒設定 TEST_DATABASE_URL 就直接丟錯，不給跑。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 三層的設定

<!--
來看設定。
-->

---

# Vitest：一個設定檔，兩個 project

```ts {all|7|8-17|14}
// vitest.config.ts
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    passWithNoTests: true,
    projects: [
      { extends: true, test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] } },
      {
        extends: true,
        test: {
          name: 'db',
          include: ['tests/integration/**/*.test.ts'],
          setupFiles: ['tests/integration/setup.ts'],
          fileParallelism: false,
        },
      },
    ],
  },
});
```

<!--
Vitest 的設定。一個設定檔，兩個 project。

（下一步）unit：tests/unit 底下的，npm test 跑這一組。

（下一步）db：tests/integration 底下的，npm run test:db 跑這一組。setupFiles 先跑一個設定，把 DATABASE_URL 換成測試資料庫，沒設定就丟錯。

（下一步）fileParallelism false：一次只跑一個檔案。每個測試檔都會清資料，兩個檔案同時跑，會互相清掉對方的資料。
-->

---

# 整合測試：直接呼叫 route，不用開伺服器

<v-clicks>

- 測試直接 `import { GET } from '@/app/api/products/route'`，丟一個 `Request` 進去
- 每個回應都過 `expectContract()`：拿 `openapi.yaml` 的 schema 驗
- 測試裡把 schema 變嚴格：每個物件加 `unevaluatedProperties: false`，**多一個欄位就失敗**（yaml 不改）
- 第四集的實驗：多回一個 `createdAt`，`tsc` 通過，`test:db` 失敗 5 個

</v-clicks>

<!--
整合測試怎麼寫？

（下一步）不用開伺服器。測試直接 import route.ts 的 GET 函式，丟一個 Request 進去，拿回 Response。快，而且是真的資料庫。

（下一步）每個回應都經過 expectContract，用契約檔的 schema 驗。

（下一步）關鍵在這裡：契約檔沒寫「不能有多的欄位」，所以測試裡把 schema 變嚴格，多一個欄位就失敗。這是第四集 T1 的設計，用來防止把密碼 hash 之類的欄位不小心回出去。

（下一步）第四集我做過實驗：故意多回一個 createdAt，TypeScript 編譯通過，因為我用 as object 騙過它；可是資料庫測試失敗 5 個。型別檢查擋不住的，契約測試擋得住。
-->

---

# Playwright：只走最重要的路

```ts
// playwright.config.ts
export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://localhost:3000', trace: 'off' },
  webServer: { command: 'npm run dev', url: 'http://localhost:3000', reuseExistingServer: true },
});
```

<v-clicks>

- 冒煙測試以 `smoke:` 開頭：商品列表、搜尋、明細頁、註冊、登入、登出
- 用**名字**找商品，不寫死 id；要找下架商品的 id，T8 直接用 SQL 查（Prisma client 在 Playwright 裡載入不了）
- 檢查**畫面**，不只檢查狀態碼：`notFound()` 在串流開始後，狀態碼是 200

</v-clicks>

<!--
Playwright 的設定很短：測試放哪裡、網址、怎麼開伺服器。testDir 這一行，就是第六集讓 AI 問了三次的那一行。

（下一步）冒煙測試名稱以 smoke 開頭。只走最重要的路：商品列表、搜尋、明細頁、註冊、登入、登出。

（下一步）用名字找商品，不寫死 id，因為 seed 重跑 id 會變。要找下架商品的 id，畫面上找不到，T8 直接用 SQL 查，因為 Prisma client 在 Playwright 裡載入不了。這種「這條路走不通，換一條」的細節，AI 會寫在回報裡。

（下一步）檢查畫面，不只檢查狀態碼。第六集講過：Next.js 的 notFound 在串流開始之後，狀態碼是 200。只檢查 404，測試會失敗；檢查畫面上的「找不到這個商品」，才是客人真的看到的東西。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 故意放一杯錯的

<!--
接下來是這一集最重要的部分：怎麼證明測試有在檢查。
-->

---

# 三種方法

<v-clicks>

- **紅燈**：先寫測試，因為「還沒實作」而失敗
  - 001 T3：`expected '尚未實作' to be '請填寫姓名'` ✔
- **故意改錯預期值**：功能已經存在時用
  - 001 T8：8 個測試各改錯一個值 → 8 個都停在被改的那一行，改回後 `git diff` 是空的
- **突變**：預期值不動，故意把程式改壞
  - 001 T4：「暫時拿掉 P2002 的處理，3 個 AC-14 測試都變紅燈（回 500）」

</v-clicks>

<!--
三種方法。

（下一步）紅燈。先寫測試，跑一次，因為還沒實作而失敗。失敗的原因要看：001 的 T3，訊息是「預期請填寫姓名，實際是尚未實作」，這才是對的紅燈。如果是編譯錯誤、找不到檔案，那不算。

（下一步）故意改錯預期值。功能已經存在的時候用，例如冒煙測試。001 的 T8，八個測試各改錯一個值，八個都失敗，而且都停在被改的那一行。改回來之後 git diff 是空的，證明沒有偷改測試。

（下一步）突變。預期值不動，故意把程式改壞。001 的 T4，拿掉處理同時註冊的那段程式，三個測試都變紅燈。這證明測試真的會抓到「同時註冊」這個問題。
-->

---

# 一開始就通過的測試，要說出來

AI 回報裡的原話：

<v-clicks>

- 002 T1：「另外 3 個『會被擋下』的測試……在空殼上也通過了……**這 3 個在紅燈階段沒有被證明有效**，要靠綠燈之後才算數。」
- 002 T8：「下架商品 404」第一次就通過，「因為整條路由還不存在」
- 003 T1：「import 檢查沒有驗過抓不抓得到錯……所以這個測試目前**只確定『沒違規時會過』**。」
- 001 T11：紅燈 4 個，「其他 6 個新測試在實作前就是綠燈，因為它們測的是本來就該通過的情況。」

</v-clicks>

<!--
一開始就通過的測試，不一定是壞事，但要說出來。這是 AI 回報裡的原話。

（下一步）002 的 T1：三個「會被擋下」的測試，在空殼上也通過了，因為空殼什麼都丟錯。它說這三個在紅燈階段沒有被證明有效。

（下一步）002 的 T8：下架商品顯示 404，第一次就通過，因為整個頁面還不存在。

（下一步）003 的 T1：檢查「不能 import zod」的測試，它想故意加一行 import 看測試會不會失敗，可是那個指令要我核准，它就跳過了。所以它說：這個測試目前只確定沒違規時會過。

（下一步）001 的 T11：紅燈 4 個，另外 6 個本來就該通過。

這些話是 /next-task 的規則逼出來的：回報要寫紅燈和綠燈各是什麼結果。你要做的，是讀到這些句子時停一下，決定要不要補驗。
-->

---

# 偶爾失敗的測試

001 T13 的回報：

<div class="mt-2 p-3 bg-gray-50 border-l-4 border-teal-400 text-gray-700 text-sm">
<code>npm run test:db</code>：第 1 次跑有 1 個檔案、3 個測試失敗。<b>我當時只看了最後幾行輸出，沒有保留是哪個檔案、哪些測試、什麼錯誤。</b><br>
之後連跑 4 次都是 7 個檔案、128 個測試全過。<br>
原因我沒查出來，不能確定跟這次的修改無關。如果再出現，要把整段輸出留下來看。
</div>

<v-click>

- 沒有說「應該是偶發的，不用管」，也沒有只報最後一次的綠燈
- 你的動作：記進 tasks.md，下次出現時保留完整輸出

</v-click>

<!--
最後一種：偶爾失敗的測試，flaky test。001 的 T13，資料庫測試第一次跑失敗 3 個，之後連跑 4 次都通過。

它的回報很老實：我當時只看了最後幾行，沒有保留是哪個檔案。原因沒查出來，不能確定跟這次的修改無關。如果再出現，要留下完整輸出。

（下一步）它沒有說「應該是偶發的，不用管」，也沒有只報最後一次綠燈，好像什麼都沒發生。你的動作：記下來，下次出現時保留完整輸出。偶爾失敗的測試最難查，但每一次都是線索。
-->

---

# 兩天後，它又出現了

做 006 後台時，`test:db` 又是 **1 個檔案、3 個測試**失敗，這次有留下輸出：

<div class="mt-2 p-3 bg-gray-50 border-l-4 border-teal-400 text-gray-700 text-sm">
<code>AC-08 Bearer token 被改過一個字元 → 401 請先登入</code><br>
<code>Error: GET /api/cart：HTTP 狀態碼是 200，預期 401</code>
</div>

<v-clicks>

- 它的猜測：測試把簽章**最後一個字元**換成 `A`，但最後一個字元只有 4 個位元有用，`A`～`D` 解出來一樣
- 「這個猜測**還沒證實**：我想寫個小腳本驗證，但寫檔的權限被擋了，所以我停下來」
- 我替它驗證：簽 2000 個 token，改過還驗得過的有 **129 個（約 1/16）**
- 改成換簽章**中間**的字元，預期值不動。001 那次很可能就是它：**測試本身寫錯了，不是程式**

</v-clicks>

<!--
這個故事有後續。兩天後做 006 後台，資料庫測試又失敗了，一樣是一個檔案、三個測試。這次輸出有留下來：會員的 token 被改過一個字元，應該回 401，結果回了 200。

（下一步）它的猜測是這樣：測試把 JWT 簽章的最後一個字元換成 A。可是簽章是 32 個位元組，用 base64url 寫成 43 個字元，最後一個字元只有 4 個位元算數，A、B、C、D 解出來是同一個值。如果簽章剛好以這四個字母之一結尾，「改過的」token 其實沒改到，還是有效的。

（下一步）注意它怎麼說：這是猜測，還沒證實。它想寫個小腳本驗證，權限不夠，就停下來，沒有換方法繞過去，也沒有直接改測試讓它過。

（下一步）我替它驗證：簽兩千個 token，照測試的方式改最後一個字元，有一百二十九個改完還是驗得過，大約十六分之一。

（下一步）修法很簡單：換簽章中間的字元，預期值不動，還是 401。回頭看 001 那次一個檔案、三個測試的失敗，很可能就是它。這個例子要記住的是：偶爾失敗，不一定是程式有問題，也可能是測試本身寫錯。那次留下「下次保留完整輸出」，這次才查得出來。
-->

---

<Poll question="AI 回報：「測試全部通過」。你最該先看哪一段？" options="改了哪些檔案｜紅燈是什麼原因失敗、有沒有一開始就通過的測試｜測試的數量有沒有變多｜花了多久" answer="2" />

<!--
想一想：AI 回報測試全部通過，你最該先看哪一段？

（下一步）紅燈。是因為還沒實作而失敗嗎？有沒有一開始就通過的？綠燈誰都會給你，紅燈才告訴你這個綠燈值不值得相信。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="cafe-shop" rows="cup,量杯機=code,單元測試：npm test|machine,專用的試煮機=server,整合測試：測試資料庫，直接呼叫 route|customer,神秘客=browser,Playwright 冒煙測試，看畫面|no,故意放一杯錯的=no,紅燈、改錯預期值、突變|paper,試喝紀錄=doc,一開始就通過的、偶爾失敗的，都寫出來" />

<!--
整理一下。

三層測試：單元、整合、瀏覽器。整合測試用專用的測試資料庫，直接呼叫 route，每個回應過契約。瀏覽器測試只走最重要的路，看畫面。證明測試有用：紅燈、改錯預期值、突變。最後，一開始就通過的、偶爾失敗的，都要寫出來，你要讀。
-->

---
layout: end
---

# 下一集：AI 審查清單

規格審查、程式審查、安全審查

<!--
下一集講審查：規格審查、程式審查、安全審查，三個代理，三份清單。我們下一集見。
-->

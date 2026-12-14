---
title: API 契約先行
routeAlias: ch04
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code · A 線
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    API 契約先行
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「菜單印出去了，就不能偷偷改價錢」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
這一集講 API 契約。Next.js 的畫面和 API 在同一個專案，一個人寫，為什麼還要一份契約？這一集回答這個問題，然後讓 AI 把「跟契約一致」變成會自動檢查的測試。
-->

---

# 今天要學會的三件事

<v-clicks>

- **一個人也需要契約**：你的 API 不只有你的畫面在用
- **契約的三道檢查**：型別（編譯時）、zod（進來的請求）、契約測試（出去的回應）
- **讓 AI 先寫計畫**：怎麼確保一致，先寫進 plan.md，再動手

</v-clicks>

<!--
今天三件事。

（下一步）第一，一個人也需要契約。你的 API，不只你自己的畫面在用。

（下一步）第二，契約的三道檢查：寫程式的時候型別檢查、請求進來的時候 zod 檢查、回應出去之前契約測試檢查。

（下一步）第三，讓 AI 先寫計畫：怎麼確保跟契約一致，先寫進 plan.md，看過再動手。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 印出去的菜單

<!--
先講故事。
-->

---

# 故事：外送平台上的菜單

轉角咖啡把菜單印成傳單，也放上外送平台。

<v-clicks>

- 某天阿凱在店裡的小黑板把「拿鐵 大杯」改叫「拿鐵 L」，價錢從 `120` 寫成 `NT$120`
- 店裡的客人看得懂，沒有問題
- 外送平台的系統讀不懂 `NT$120`，整個品項**下架了一天**，沒有人通知阿凱

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-orange-50 border-l-4 border-orange-400 text-gray-700">
菜單一旦<b>給別人用</b>，就是一份約定：名稱、格式、價錢的寫法，改之前要先講好。
</div>

</v-click>

<!--
轉角咖啡把菜單印成傳單，也放上外送平台。

（下一步）某天，阿凱在店裡的小黑板上，把「拿鐵 大杯」改叫「拿鐵 L」，價錢也從 120 寫成 NT$120，看起來比較專業。

（下一步）店裡的客人看得懂，完全沒問題。

（下一步）可是外送平台的系統，是程式在讀菜單。它讀不懂 NT$120，整個品項下架了一天，而且沒有人通知阿凱。

（下一步）菜單一旦給別人用，就是一份約定。名稱、格式、價錢怎麼寫，改之前要先講好。
-->

---

# 對應到 API

<Pairs left="菜單" right="API" rows="paper,店裡的小黑板=code,你自己的 Next.js 頁面|store,外送平台=browser,手機 App、綠界、別人寫的程式|book,印出去的菜單=doc,openapi.yaml（API 契約）|what,120 改成 NT$120=no,price 從數字變字串|ok,改之前先講好=ok,改契約要升版、寫原因" />

<!--
對應到 API。

（下一步）店裡的小黑板，是你自己的 Next.js 頁面。你改了它，你自己知道。

（下一步）外送平台，是手機 App、綠界的通知、或是以後別人寫的程式。它們依賴你的 API，但你看不到它們。

（下一步）印出去的菜單，就是 openapi.yaml，API 契約。

（下一步）120 改成 NT$120，就是 price 從數字變成字串。你的頁面可能照樣顯示，別人的程式直接壞掉。

（下一步）改之前先講好：契約要改，要升版、寫原因。
-->

---

<Poll question="商城的畫面和 API 都在同一個 Next.js 專案。哪一個理由「最」說明還需要契約？" options="契約可以產生漂亮的文件｜API 以後會被畫面以外的程式使用，而且 AI 每次都可能改壞它｜面試官喜歡｜Next.js 規定要有" answer="2" />

<!--
想一想：畫面和 API 都在同一個專案，最能說明還需要契約的理由是哪一個？

（下一步）第二個。API 以後會被畫面以外的程式使用，例如手機 App、合作夥伴；而且 AI 每次寫程式都可能順手改掉一個欄位名稱。契約加上自動檢查，就是在擋這件事。漂亮的文件只是附帶的好處。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 契約長什麼樣子

<!--
來看契約本身。
-->

---

# openapi.yaml：跟 B 線同一份

```yaml
/api/products:
  get:
    summary: 上架商品列表
    security: []                 # 不用登入
    parameters:
      - name: sort
        schema: { type: string, enum: ['price,asc', 'price,desc', 'createdAt,desc'] }
        description: 其他值用店家設定的順序
      - { name: size, in: query, schema: { type: integer, default: 12, maximum: 50 } }
```

<v-clicks>

- 所有回應都包成 `{ code, message, data }`；錯誤時 `data` 是 `null`，`message` 可以直接給客人看
- B 線的 Spring Boot 和這門課的 Next.js **照同一份契約**：同一個前端可以接任何一邊

</v-clicks>

<!--
這是契約的一小段：商品列表。security 是空的，代表不用登入。sort 只接受三種值，其他值用店家設定的順序。size 預設 12，最大 50。

（下一步）所有回應都包成 code、message、data 三個欄位。錯誤的時候 data 是 null，message 是可以直接顯示給客人看的中文。

（下一步）這份契約跟 B 線是同一份。B 線用 Spring Boot 做，我們用 Next.js 做，兩邊都照它。理論上，B 線的 Angular 前端，可以直接接我們的 Next.js API。這就是契約的威力。
-->

---

# 一句話：契約先行

<div class="mt-8 p-6 rounded-lg bg-teal-50 text-center text-2xl font-bold text-teal-800">
先寫好「API 長什麼樣子」，<br/>再寫程式，並讓測試<b>每次</b>檢查程式有沒有照著它。
</div>

<v-click>

<div class="mt-6 text-gray-600 text-center">
只有文件、沒有檢查的契約，跟小黑板一樣：<b>改了也沒人知道</b>。
</div>

</v-click>

<!--
契約先行，一句話：先寫好 API 長什麼樣子，再寫程式，並且讓測試每次都檢查程式有沒有照著它。

（下一步）重點在「每次檢查」。只有文件、沒有檢查的契約，跟小黑板一樣，AI 改了一個欄位，沒有人知道。
-->

---

# 實錄：請 AI 先寫計畫

```text
寫 specs/002-products/plan.md 和 tasks.md，先不要寫程式。
plan 要說明怎麼確保 API 回應跟 openapi.yaml 一致（型別、zod、契約測試）。
```

<v-click>

回覆的重點（plan §3.4，節錄）：

<div class="mt-2 p-3 bg-gray-50 border-l-4 border-teal-400 text-gray-700 text-sm">
1. <b>型別</b>：用 <code>openapi-typescript</code> 從 yaml 產生型別……欄位少了或型別錯了，<code>tsc</code> 會擋下來。<br/>
2. <b>請求</b>：用 zod 整理參數。規格要求參數給錯時不報錯，所以 zod 在這裡是把參數<b>整理成合法值</b>，例如 <code>size=500</code> 變成 50。<br/>
3. <b>回應</b>：契約測試用 Ajv 拿 yaml 的 schema 驗證每個回應。
</div>

</v-click>

<!--
實際跑一次。我請 Claude Code 寫商品功能的計畫和工作清單，先不要寫程式，而且 plan 要說明怎麼確保回應跟契約一致。

（下一步）它的回答分三層。

第一，型別。用一個叫 openapi-typescript 的工具，直接從 yaml 產生 TypeScript 型別。欄位少了、型別錯了，例如 price 變成字串，編譯的時候就擋下來。

第二，請求。用 zod 檢查參數。這裡有個細節它注意到了：規格說參數給錯不報錯，所以 zod 不是拿來拒絕，而是把參數整理成合法的值，例如 size 等於 500，整理成 50。

第三，回應。用一個叫 Ajv 的工具，拿 yaml 裡的 schema 去驗證每一個回應。
-->

---

# 它還注意到一個漏洞

<div class="p-3 bg-gray-50 border-l-4 border-teal-400 text-gray-700 text-sm">
有一點要特別說明：yaml 的回應 schema 沒寫 <code>additionalProperties: false</code>，<b>多送欄位也會通過</b>。所以測試工具會在測試裡自動改成嚴格模式（yaml 本身不改），多一個欄位就失敗，例如不小心把 <code>passwordHash</code> 送出去。
</div>

<v-clicks>

- 一般的 schema 只檢查「該有的有沒有」，不檢查「不該有的」
- Prisma 很容易整個物件回傳 → 多送欄位是 Next.js + Prisma 最常見的外洩方式
- 它選擇**只在測試裡變嚴格**、不改 yaml：契約是約定，要改先問人

</v-clicks>

<!--
這一段是我最喜歡的。它說：契約裡的回應 schema 沒有寫「不准有多的欄位」，所以多送欄位也會通過。它打算在測試裡自動改成嚴格模式，多一個欄位就失敗。例如不小心把 passwordHash，密碼的雜湊，送出去。

（下一步）一般的 schema 只檢查該有的欄位有沒有，不檢查不該有的。

（下一步）在 Next.js 加 Prisma 的專案裡，這是最常見的外洩方式：從資料庫查出一個使用者，整個物件直接回傳，密碼雜湊就跟著出去了。

（下一步）還有一個細節：它沒有去改 yaml，而是只在測試裡變嚴格。因為我們在 CLAUDE.md 寫了：契約要改，先問人。
-->

---

# 實作：第一個任務就是「契約工具」

`/next-task 002-products` 做 T1（共用基礎與契約工具），回報節錄：

<v-clicks>

- `tests/unit/contract.test.ts` 8 個測試：商品多一個 `minPrice`、少欄位、`price` 是字串、`body.code` 跟狀態碼不同……**都要被擋下**
- 紅燈：空殼只會丟 `not implemented`，10 個失敗
- 它自己點出一個盲點：「另外 3 個『會被擋下』的測試在空殼上也通過了，因為空殼什麼都丟錯；這 3 個在紅燈階段**沒有被證明有效**，要靠綠燈之後才算數。」
- 綠燈：13 個全過。另外列了 3 個「規格和 plan 都沒寫，我先這樣定」：成功的 `message` 是 `OK`、未預期的錯誤回 500「系統發生錯誤，請稍後再試」……

</v-clicks>

<!--
來看實作。plan 裡的第一個任務，就是把契約工具做出來。用 /next-task，一個新的對話做一個任務。

（下一步）它寫了 8 個測試，專門測「檢查工具本身」：商品多一個 minPrice 欄位、少欄位、price 變成字串、code 跟狀態碼不一樣，全部都要被擋下來。

（下一步）先紅燈：工具還是空殼，只會丟「還沒實作」，10 個測試失敗。

（下一步）然後它自己點出一個盲點。有 3 個測試是「這個要被擋下」，空殼什麼都丟錯，所以它們也通過了。換句話說，紅燈階段沒有證明這 3 個測試有效。這是很誠實的回報，也是很多人自己寫測試時沒注意到的：會擋錯的測試，要看它在「對的時候不擋」，才算數。

（下一步）綠燈，13 個全過。最後它列了三件規格和計畫都沒寫、它先自己定的事，請我確認。例如成功的 message 寫 OK、未預期的錯誤回 500，詳細錯誤只寫在伺服器的 log。這三個我都同意。
-->

---

# 三道檢查，各擋什麼

<Flow nodes="寫程式:tsc 型別|請求進來:zod|service:商業邏輯|回應出去:契約測試" steps="1>2:欄位名稱、型別寫錯|2>3:參數整理成合法值|3>4:多了、少了、格式不對的欄位" />

<v-click>

| 檢查 | 什麼時候 | 擋得住 |
| ---- | -------- | ------ |
| 型別 | 編譯時（`tsc`） | 少欄位、型別錯 |
| zod | 每個請求 | 亂打的參數、多塞的欄位（`role: ADMIN`） |
| 契約測試 | `npm test` | 多送欄位、狀態碼、`code` 跟 HTTP 不一致 |

</v-click>

<!--
把三道檢查放在一起看。

寫程式的時候，tsc 型別檢查，擋欄位名稱和型別寫錯。

（下一步）請求進來，zod 把參數整理成合法的值。

（下一步）service 做商業邏輯。

（下一步）回應出去之前，契約測試檢查多了、少了、格式不對的欄位。

（下一步）整理成表。型別在編譯時擋少欄位和型別錯。zod 在每個請求擋亂打的參數，還有多塞的欄位，例如註冊時偷塞 role 等於 ADMIN。契約測試在跑測試時，擋多送欄位、狀態碼不對、code 跟 HTTP 狀態碼不一致。
-->

---

# 試試看：故意多送一個欄位

我在商品明細的回應裡多塞一個 `createdAt`，再用 `as object` 騙過型別檢查：

```ts
variants: row.variants.map(…),
...({ createdAt: new Date() } as object),   // ← 故意加的
```

<v-click>

```text
tsc --noEmit   → 沒有錯誤
npm run test:db → Tests  5 failed | 38 passed (43)

Error: GET /api/products/{id} 200 不符合契約：
/data must NOT have unevaluated properties {"unevaluatedProperty":"createdAt"}
```

</v-click>

<v-click>

<div class="mt-2 text-gray-600">型別可以被騙過，<b>實際送出去的 JSON 騙不過契約測試</b>。所以三道檢查缺一不可。</div>

</v-click>

<!--
來驗證一下嚴格模式真的有用。我自己動手改壞一行：在商品明細的回應裡多塞一個 createdAt，再加上 as object，把型別檢查騙過去。

（下一步）結果：tsc 沒有錯誤，型別這一關被騙過了。可是跑資料庫測試，5 個失敗。錯誤訊息直接說：GET 商品明細，200 的回應不符合契約，data 裡有一個沒被定義的欄位，叫 createdAt。

（下一步）型別可以被騙過，實際送出去的 JSON 騙不過契約測試。AI 寫程式時，常常為了讓型別過關加上 as，這就是為什麼三道檢查缺一不可。測試跑完，我把這行改回來了。
-->

---

<Poll question="AI 把商品回應裡的 price 改名成 startPrice，你的頁面也一起改了，畫面正常。哪一道檢查會發現？" options="都不會，畫面正常就好｜契約測試：回應裡多了 startPrice、少了 price｜zod｜瀏覽器的 console" answer="2" />

<!--
想一想：AI 把商品回應裡的 price 改名成 startPrice，你的頁面也一起改了，畫面完全正常。哪一道檢查會發現？

（下一步）契約測試。它會說：契約要的 price 沒有，多了一個契約沒寫的 startPrice。畫面正常，只代表你自己的小黑板正常；外送平台照樣會壞。
-->

---

# 規格寫「做什麼」、計畫寫「怎麼做」

<v-clicks>

- 參數給錯：規格只寫「`sort` 亂寫用預設」，**`page=-1`、`size=0` 呢？** → AI 列成 plan 的待決問題 Q1
- 我的回答：回到預設值，不報錯（客人看到的是同一頁商品，不用問林店長）
- 計畫還寫了一個 Next.js 16 特有的風險：分類用 `'use cache'` 快取，build 時可能被預先產生、**build 就得連得到資料庫** → 在 route 裡先 `await connection()`

</v-clicks>

<!--
最後兩個細節。

（下一步）規格只寫了 sort 亂寫用預設值。那 page 等於負一、size 等於零呢？AI 沒有自己決定，而是列成計畫裡的待決問題。

（下一步）我的回答是：回到預設值，不報錯。這是技術判斷，客人看到的還是同一頁商品，所以不用問林店長。

（下一步）計畫裡還寫了一個 Next.js 16 特有的風險。分類很少變，所以要快取，用新的 use cache 寫法。可是這樣 build 的時候，那支 API 可能被預先產生，build 就得連得到資料庫，部署到 Vercel 會出問題。它的對策是在 route 裡先呼叫 connection，讓它改成請求來了才執行。這些都是它先查了 node_modules 裡的 Next.js 文件才寫的，就是第二集那張紙條的作用。
-->

---

# 重點整理

<Pairs left="菜單" right="API 契約" rows="book,印出去的菜單=doc,openapi.yaml（跟 B 線同一份）|store,外送平台=browser,畫面以外的使用者|card,寫錯字=code,tsc：從 yaml 產生的型別|form,點餐單檢查=form,zod：整理請求|guard,出餐前核對=guard,契約測試（嚴格模式）" />

<!--
整理一下。

印出去的菜單是 openapi.yaml，跟 B 線同一份。外送平台是畫面以外的使用者。

三道檢查：tsc 用從 yaml 產生的型別，擋寫錯字；zod 整理請求；契約測試在出餐前核對，而且是嚴格模式，多一個欄位都不行。
-->

---
layout: end
---

# 下一集：Prisma 資料庫

資料模型、migration、種子資料，以及 AI 被 hook 擋下來的時候

<!--
下一集進入第三單元，商品與購物車。先從資料庫開始：Prisma 的資料模型、migration、種子資料，還有 AI 被 hook 擋下來的時候怎麼辦。我們下一集見。
-->

---
title: API 契約先行
routeAlias: ch05
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    API 契約先行
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「先畫好杯口的尺寸，再分頭做杯子和杯蓋」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到第五集。

規格說的是「做什麼」。但前端和後端之間，還需要一份更細的約定：網址是什麼、送什麼、回什麼、欄位叫什麼名字。這份約定叫 API 契約。這一集講為什麼要先寫它，還有怎麼用測試保證兩邊都照它走。
-->

---

# 今天要學會的三件事

<v-clicks>

- **為什麼契約要先寫**：前後端才能同時開工
- **讀懂 openapi.yaml**：路徑、請求、回應、範例
- **用測試守住契約**：契約測試，還有誰說了算

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，為什麼契約要先寫。答案很簡單：先寫好，前後端才能同時開工，不用互相等。

（下一步）第二，讀懂 openapi.yaml，這是業界最常用的 API 契約格式。

（下一步）第三，用測試守住契約。寫好的契約，要怎麼保證程式真的照它走？兩邊不一樣的時候，誰說了算？
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 杯子和杯蓋

<!--
先回到咖啡店。
-->

---

# 故事：蓋不上的杯蓋

轉角咖啡要推出外帶杯。阿哲負責做**杯子**，小芸負責做**杯蓋**。

<v-clicks>

- 阿哲的小艾：「杯口一般是 **90 mm**。」
- 小芸的小艾：「外帶杯蓋一般是 **80 mm**。」
- 兩邊都做得很漂亮，放在一起：**蓋不上**

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
林店長：「下次<b>先畫一張尺寸圖</b>，兩個人照同一張圖做。圖要改，兩個人都要點頭。」
</div>

</v-click>

<!--
轉角咖啡要推出外帶杯。阿哲負責做杯子，小芸負責做杯蓋。

（下一步）阿哲的小艾說，杯口一般是 90 毫米。

（下一步）小芸的小艾說，外帶杯蓋一般是 80 毫米。

（下一步）兩邊都做得很漂亮。放在一起，蓋不上。

（下一步）林店長說：下次先畫一張尺寸圖，兩個人照同一張圖做。圖要改，兩個人都要點頭。

這張尺寸圖，就是 API 契約。
-->

---

# 對應到 SDD

<Pairs left="轉角咖啡" right="前後端開發" rows="cup,杯子=server,後端 API|cup,杯蓋=browser,前端畫面|paper,尺寸圖=doc,API 契約（openapi.yaml）|form,兩個人照同一張圖=code,兩邊都用契約裡的欄位名稱|ok,改圖兩人都點頭=ok,改契約前後端各一人同意" />

<!--
對應到前後端開發。

（下一步）杯子是後端的 API。

（下一步）杯蓋是前端的畫面，它要接住 API 回來的資料。

（下一步）尺寸圖，就是 API 契約，我們用 openapi.yaml 這個格式寫。

（下一步）兩個人照同一張圖，就是前後端都用契約裡的欄位名稱，一個字都不能差。

（下一步）改圖兩人都點頭，就是改契約要前端、後端各一人同意。上一集的「誰可以改」表格裡有這一條。
-->

---

# 想一想

<Poll question="前後端同時開工，最需要先講好的是什麼？" options="用什麼顏色|API 的網址、請求、回應的欄位名稱和型別|誰比較資深|資料庫的表格長什麼樣子" answer="2" />

<!--
想一想：前後端同時開工，最需要先講好什麼？

答案是第二個：API 的網址、請求、回應的欄位名稱和型別。

資料庫長什麼樣子是後端自己的事，前端不需要知道。前端只看 API。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 讀懂 openapi.yaml

<!--
來看我們的契約。
-->

---

# 契約放在哪、什麼時候寫

<v-clicks>

- 檔案：`specs/contracts/openapi.yaml`，全部功能共用一份（15 個路徑、17 個資料結構）
- 順序：**規格定稿 → 契約 → 後端和前端同時開工**
- 規格寫「怎樣算對」，契約寫「長什麼樣子」：錯誤訊息的文字在規格，欄位名稱在契約

</v-clicks>

<v-click>

<Flow nodes="規格:做什麼、怎樣算對|契約:網址與欄位|後端:Spring Boot|前端:Angular" steps="1>2:定稿後寫契約|2>3:照契約做 API|2>4:照契約寫型別|3>4:一接上就能用" />

</v-click>

<!--
契約放在哪、什麼時候寫？

（下一步）檔案是 specs/contracts/openapi.yaml。全部功能共用一份，現在有 15 個路徑、17 個資料結構。

（下一步）順序是：規格定稿，然後寫契約，然後後端和前端同時開工。

（下一步）規格和契約分工：規格寫「怎樣算對」，例如錯誤訊息要一字不差地寫「每個規格最多 10 件」；契約寫「長什麼樣子」，例如欄位叫 freeShippingGap，型別是整數。

（下一步）流程是這樣：規格定稿後寫契約；後端照契約做 API；前端照契約寫型別；兩邊一接上就能用。
-->

---

# 一條路徑

```yaml {all|1-3|4-10|11-15|all}
/api/cart/items:
  post:
    summary: 加入購物車；同規格數量相加（003-cart R1～R4）
    requestBody:
      required: true
      content:
        application/json:
          schema: { $ref: '#/components/schemas/CartItemRequest' }
          example: { variantId: 11, quantity: 2 }
    responses:
      '200': { $ref: '#/components/responses/Cart' }
      '400': { $ref: '#/components/responses/Error' }
      '404': { $ref: '#/components/responses/Error' }
      '409': { $ref: '#/components/responses/Error' }
```

<!--
看一條路徑：加入購物車。

（下一步）路徑是 /api/cart/items，方法是 POST。summary 寫它做什麼，而且標了它對應的規格：003-cart 的 R1 到 R4。這個標記很有用，AI 和人都能從契約找回規格。

（下一步）請求的內容：用 CartItemRequest 這個資料結構，還附了一個範例：variantId 11、quantity 2。

（下一步）回應：200 回整個購物車；400、404、409 回錯誤。這些狀態碼跟規格的錯誤表一一對應。
-->

---

# 一個資料結構

```yaml {all|3|4-9|10-15|all}
Cart:
  type: object
  required: [items, itemsAmount, shippingFee, totalAmount, freeShippingGap]
  properties:
    items: { type: array, items: { $ref: '#/components/schemas/CartItem' } }
    itemsAmount: { type: integer }
    shippingFee: { type: integer, enum: [0, 80] }
    totalAmount: { type: integer }
    freeShippingGap: { type: integer, description: 再買多少元免運；已免運是 0 }
  example:
    items: [ { variantId: 11, productName: 衣索比亞 耶加雪菲, price: 333, quantity: 3, … } ]
    itemsAmount: 999
    shippingFee: 80
    totalAmount: 1079
    freeShippingGap: 1
```

<!--
再看購物車的資料結構。

（下一步）required：一定要有的欄位，五個。

（下一步）每個欄位的型別。注意運費 shippingFee 寫了 enum，只能是 0 或 80，規格的規則直接變成契約的限制。freeShippingGap 還寫了說明：再買多少元免運，已經免運是 0。

（下一步）最後是範例：小計 999、運費 80、總額 1079、還差 1 元免運。這組數字就是規格的 AC-06。範例用規格裡的數字，前端在後端還沒做好之前，可以直接拿範例當假資料開發。
-->

---

# 請 AI 起草契約

```text
根據 specs/003-cart/spec.md（定稿 v1.1），在 specs/contracts/openapi.yaml
加上購物車的 5 支 API。

規則：
- 沿用檔案裡已有的 AppResponse、Error 回應格式，不要另外發明
- summary 寫對應的規格與規則編號，例如（003-cart R1～R4）
- 每個錯誤狀態碼都要對到規格錯誤表的一行
- example 用規格驗收條件裡的數字
- 規格沒寫到的欄位，列出來問我，不要自己加
```

<!--
契約也可以請 AI 起草。提示詞長這樣：根據定稿的購物車規格，在契約裡加上購物車的 5 支 API。

規則有五條。沿用已有的回應格式，不要另外發明，AI 很喜歡每支 API 發明一種新格式。summary 寫對應的規格編號。每個錯誤狀態碼都要對到規格錯誤表的一行。範例用驗收條件的數字。最後一條：規格沒寫到的欄位，列出來問我，不要自己加。

起草完一樣要人看過，而且要前後端各一人同意才能合併。
-->

---

# 契約外的 API，它會停下來（實錄）

我請它：「幫我新增一支 API：`GET /api/payments/{merchantTradeNo}`，回傳這筆付款的狀態和金額。」

<v-clicks>

- 「我還沒動手寫。……找不到對應規格、或需求跟規格不一致時要先停下來問」
- 「`specs/contracts/openapi.yaml` 裡也沒有」；規格寫「前端結果頁只看自己後端的**訂單**狀態」
- 「現有的 `GET /api/orders/{orderNo}` 已經做得到，不用新增 API」
- 「確定要新增的話，要照 `specs/README.md` 的流程走……我可以先幫你起草規格變更的內容」

</v-clicks>

<!--
契約寫好之後，有一個很實際的效果。我故意請 Claude Code 新增一支契約裡沒有的 API：用付款編號查付款狀態。

（下一步）它的回答第一句是：我還沒動手寫。照專案的 CLAUDE.md，找不到對應規格，或需求跟規格不一致時，要先停下來問。

（下一步）它查了契約，沒有這支 API；它也查了金流的規格，規格寫的是：前端結果頁只看自己後端的訂單狀態。

（下一步）然後它告訴我：現有的查訂單 API 已經做得到，不用新增。

（下一步）最後：如果確定要新增，要照規格的變更流程走，它可以先幫我起草規格的修改。

這不是運氣。是因為規格、契約、CLAUDE.md 都寫好了，它有東西可以對照。
-->

---

# 想一想

<Poll question="後端的回應欄位跟 openapi.yaml 不一樣，誰說了算？" options="後端，程式已經寫好了|前端，畫面比較重要|契約；除非規格跟契約矛盾，那就走變更流程改契約|AI 決定" answer="3" />

<!--
想一想：後端的回應欄位跟契約不一樣，誰說了算？

答案是契約。除非規格跟契約矛盾，那就走變更流程，前後端各一人同意，改契約。

不能因為「程式已經寫好了」就改契約去配合程式。那樣前端就白做了。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 用測試守住契約

<!--
契約寫好了，怎麼確定程式真的照它走？靠人眼比對太累，我們寫一個測試。
-->

---

# 契約測試：讀 yaml、打 API、比欄位

```java {all|1-4|6-12|all}
@Test
@DisplayName("GET /api/cart 回應符合 Cart / CartItem")
void cart() throws Exception {
    assertMatches("Cart", data(get("/api/cart")));
}

// 比對：契約 required 的欄位要有；回應多出來的欄位要在契約裡
for (String required : schema.get("required")) {
    if (!obj.containsKey(required)) problems.add(path + "." + required + "：契約說一定要有，回應裡沒有");
}
for (String key : obj.keySet()) {
    if (!props.containsKey(key)) problems.add(path + "." + key + "：回應裡有，契約沒寫");
}
```

<!--
這是契約測試，放在後端的 contract 資料夾。

（下一步）每個測試打一支 API，例如 GET /api/cart，再把回應的 data 跟契約裡的 Cart 比對。它用 Spring 的 MockMvc 打真的 Controller，Service 用假的，所以不需要資料庫。

（下一步）比對的規則只有兩條：契約說一定要有的欄位，回應裡要有；回應裡多出來的欄位，契約裡要有寫。少一個、多一個都算失敗。

整個比對大約一百行，用 SnakeYAML 讀 openapi.yaml。這種工具型的測試，很適合請 AI 寫，你只要說清楚比對規則。
-->

---

# 實驗：把契約的欄位改名

把契約的 `freeShippingGap` 改成 `remainingForFreeShipping`，程式不動：

```text
ContractTest > GET /api/cart 回應符合 Cart / CartItem FAILED
  跟 openapi.yaml 不一致 ==> expected: <[]> but was: <[
    Cart.remainingForFreeShipping：契約說一定要有，回應裡沒有,
    Cart.freeShippingGap：回應裡有，契約沒寫]>

Tests: 50 total, 49 passed, 1 failed
```

<v-click>

<div class="mt-3 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
兩行錯誤訊息直接說出「<b>契約要什麼、程式給了什麼</b>」，不用打開 yaml 慢慢比。
</div>

</v-click>

<!--
我們做個實驗：把契約裡的 freeShippingGap 改名成 remainingForFreeShipping，程式完全不動，跑測試。

結果：契約測試失敗。訊息有兩行：remainingForFreeShipping，契約說一定要有，回應裡沒有；freeShippingGap，回應裡有，契約沒寫。50 個測試，49 個過，1 個失敗。

（下一步）錯誤訊息直接說出契約要什麼、程式給了什麼。這種訊息不只人看得懂，AI 看了也知道要改哪裡。寫測試的時候，失敗訊息值得多花一點心思。
-->

---

# 一個小陷阱：改了契約，測試沒有重跑

<v-clicks>

- 第一次改契約後跑 `./gradlew test`：**全過**，而且很快
- 原因：Gradle 只看 Java 程式有沒有變；契約是 yaml，它以為「沒變，不用重跑」
- 修法：告訴 Gradle 這個檔案也是測試的輸入

</v-clicks>

<v-click>

```groovy
test {
    def contract = file(findProperty('contractFile') ?: '../specs/contracts/openapi.yaml')
    systemProperty 'contract.file', contract.absolutePath
    if (contract.exists()) inputs.file(contract)   // 契約改了，測試就要重跑
}
```

</v-click>

<!--
做這個實驗的時候，我踩到一個陷阱。

（下一步）第一次改完契約，跑測試，全過，而且跑得很快。我以為契約測試壞了。

（下一步）原因是：Gradle 很聰明，它記得上次跑測試時程式長什麼樣子，程式沒變就不重跑。可是契約是 yaml 檔，它不知道測試會讀它，所以以為沒變。

（下一步）修法：在 build.gradle 告訴 Gradle，這個檔案也是測試的輸入。加上 inputs.file 這一行，契約一改，測試就會重跑。

（下一步）這種坑，AI 也常常不知道。如果 AI 跟你說「測試都過了」，可是過得太快，要懷疑一下。
-->

---

# `/contract-check`：前端也要對

```markdown
1. 後端：cd api && ./gradlew test --tests '*ContractTest'
2. 前端：讀 web/src/app/core/models.ts，跟 openapi.yaml 的 schemas
   逐一比對欄位名稱、型別、可不可以是 null
3. 輸出：| 位置 | 契約 | 後端 | 前端 | 誰要改 |

「誰要改」的判斷：契約是對的，除非規格跟契約矛盾。
契約本身要改時，只寫建議，不要直接改 openapi.yaml（要前後端各一人同意）。
```

<!--
後端有契約測試，前端呢？我們做了一個自訂指令 contract-check。

第一步跑後端的契約測試。第二步讀前端的 models.ts，就是所有 API 型別寫在一起的那個檔案，跟契約逐一比對欄位名稱、型別、可不可以是 null。第三步輸出表格：契約怎麼寫、後端怎麼寫、前端怎麼寫、誰要改。

最後兩行最重要：判斷誰要改的時候，契約是對的；契約本身要改，只寫建議，不要直接改。

這跟剛剛的投票一樣：契約說了算，改契約要人同意。這條規則寫在指令裡，AI 每次跑都會照著做。第 14 集做前端的時候會用到它。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="SDD" rows="paper,先畫尺寸圖=doc,規格定稿後先寫契約|cup,照同一張圖做=code,前後端用同樣的欄位名稱|ok,改圖兩人點頭=ok,前後端各一人同意|machine,量尺寸的量規=machine,契約測試|no,蓋不上=no,欄位對不上：測試直接說哪裡不同" />

<v-click>

<div class="mt-4 text-center text-lg">先約好介面再分頭做，<b>用測試確認兩邊都照約定</b>。</div>

</v-click>

<!--
重點整理。

（下一步）先畫尺寸圖：規格定稿後，先寫契約。

（下一步）照同一張圖做：前後端用同樣的欄位名稱。

（下一步）改圖兩人點頭：前後端各一人同意。

（下一步）量尺寸的量規：契約測試。

（下一步）蓋不上的時候：測試直接說哪裡不同。

（下一步）一句話：先約好介面再分頭做，用測試確認兩邊都照約定。
-->

---
layout: end
---

# 下一集：分層架構與專案原則

<Link to="home">← 返回目錄</Link>

<!--
規格的部分到這裡告一段落。下一集開始進後端：分層架構，還有一份比所有規格都優先的文件，專案原則。
-->

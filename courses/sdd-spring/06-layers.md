---
title: 分層架構與專案原則
routeAlias: ch06
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    分層架構與專案原則
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「店規貼在牆上，比任何一張工作單都大」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到第六集，開始進入後端。

這一集講兩件事：後端程式怎麼分層，每一層做什麼、不做什麼；還有一份比所有規格都優先的文件，專案原則。最後我們做一個實驗：同一個需求，有規則和沒有規則，Claude Code 的反應差在哪裡。
-->

---

# 今天要學會的三件事

<v-clicks>

- **分層**：Controller、Service、Repository 各做什麼，不做什麼
- **專案原則（constitution）**：不能違反的規則，寫在哪、誰能改
- **實驗**：同一個需求，有規則和沒規則，AI 的做法差在哪

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，分層。Controller、Service、Repository，各做什麼，更重要的是不做什麼。

（下一步）第二，專案原則，英文叫 constitution，憲法的意思。它寫的是不能違反的規則，比任何一份功能規格都優先。

（下一步）第三，一個實驗。同一個需求，給有規則的專案和沒有規則的專案，看 Claude Code 的做法差在哪。結果有一點出乎意料。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 櫃台不泡咖啡

<!--
先回到咖啡店。
-->

---

# 故事：櫃台不泡咖啡

轉角咖啡的分工很清楚：

<v-clicks>

- **櫃台**：收單、確認單子填得對不對、把做好的飲料交給客人
- **吧台**：照配方做飲料，算錢、扣存貨的規則都在這裡
- **倉管**：只管倉庫，從倉庫拿東西、放東西

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-red-50 border-l-4 border-red-400 text-gray-700">
新來的小艾很熱心：客人點完單，它<b>直接在櫃台泡起咖啡</b>，還自己跑去倉庫拿牛奶。<br>
一個月後，同一杯拿鐵有三種做法：櫃台一種、吧台一種、外送一種。
</div>

</v-click>

<!--
轉角咖啡的分工很清楚。

（下一步）櫃台：收單，確認單子填得對不對，最後把做好的飲料交給客人。

（下一步）吧台：照配方做飲料。算錢、扣存貨的規則，都在吧台。

（下一步）倉管：只管倉庫，從倉庫拿東西、放東西。

（下一步）新來的小艾很熱心。客人點完單，它直接在櫃台泡起咖啡，還自己跑去倉庫拿牛奶。好像很有效率？一個月後，同一杯拿鐵有三種做法：櫃台一種、吧台一種、外送一種。配方改了，要改三個地方，還一定會漏掉一個。

所以林店長在牆上貼了一張店規：櫃台不泡咖啡。
-->

---

# 對應到後端

<Pairs left="轉角咖啡" right="Spring Boot 後端" rows="clerk,櫃台=browser,Controller：收參數、驗格式、回應|staff,吧台=code,Service：商業規則、交易|cabinet,倉管=cabinet,Repository：存取資料庫|paper,牆上的店規=doc,constitution.md：專案原則|no,櫃台自己泡咖啡=no,Controller 寫商業邏輯" />

<!--
對應到 Spring Boot 後端。

（下一步）櫃台，就是 Controller：收參數、驗格式、把結果包成回應。

（下一步）吧台，就是 Service：商業規則都在這裡，金額、庫存、狀態，還有交易。

（下一步）倉管，就是 Repository：存取資料庫。

（下一步）牆上的店規，就是 constitution.md，專案原則。

（下一步）櫃台自己泡咖啡，就是在 Controller 裡寫商業邏輯。這是 AI 寫後端時最常被提到的毛病之一。
-->

---

# 想一想

<Poll question="「滿千免運」這條規則，應該寫在哪一層？" options="Controller，離前端最近|Service（或它用的規則類別），商業規則集中在這裡|Repository，因為要查資料庫|前端就好，後端不用管" answer="2" />

<!--
想一想：滿千免運這條規則，應該寫在哪一層？

答案是 Service，或者 Service 用的規則類別。我們的專案把它獨立成 ShippingPolicy，購物車和結帳共用。

前端可以顯示，但不能只寫在前端。專案原則說：金額一律由後端重新計算。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 每一層做什麼

<!--
來看程式。
-->

---

# 套件與規則

| 套件 | 放什麼 | 不可以 |
| ---- | ---- | ---- |
| `controller` | 收參數、`@Valid`、呼叫 Service、回 `AppResponse` | 寫商業邏輯、注入 Repository |
| `service` | 商業規則、`@Transactional` | — |
| `repository` | Spring Data JPA、條件式 UPDATE | — |
| `entity` | 資料表對應的類別 | 用 `@Data` |
| `dto` / `vo` | 請求 / 回應（record） | 直接回 entity 給前端 |
| `exception` | `BizException`、`GlobalExceptionHandler` | — |

<!--
這張表寫在後端的 CLAUDE.md 裡。每個套件放什麼，還有不可以做什麼。

Controller：收參數、驗證、呼叫 Service、回統一格式。不可以寫商業邏輯，也不可以直接注入 Repository。

Service：商業規則和交易。

Repository：存取資料庫，扣庫存的條件式 UPDATE 也在這裡。

Entity：對應資料表。不要用 Lombok 的 @Data，它產生的 equals 和 hashCode 在 JPA 會出問題。

DTO 是請求，VO 是回應，都用 Java 的 record。不要直接把 entity 回給前端，否則密碼欄位、內部欄位都會跟著跑出去。

「不可以」那一欄，對 AI 特別有用。它知道該做什麼，但常常不知道「這個專案不准做什麼」。
-->

---

# Controller：薄薄一層

```java {all|1-4|6-10|all}
@PostMapping("/items")
public AppResponse<CartVO> add(@Valid @RequestBody CartItemRequest req, Authentication auth) {
    return AppResponse.success(cartService.add(auth.getName(), req));
}

@PutMapping("/items/{variantId}")
public AppResponse<CartVO> update(@PathVariable("variantId") Integer variantId,
        @Valid @RequestBody QuantityRequest req, Authentication auth) {
    return AppResponse.success(cartService.update(auth.getName(), variantId, req.quantity()));
}
```

<v-click>

<div class="mt-3 text-sm">錯誤怎麼辦？Service 丟 <code>BizException(RspCode.STOCK_NOT_ENOUGH, "庫存不足，剩 3 件")</code>，<code>GlobalExceptionHandler</code> 統一轉成 <code>{ code: 409, message: "庫存不足，剩 3 件", data: null }</code>。</div>

</v-click>

<!--
看購物車的 Controller，每個方法都只有一行。

（下一步）加入購物車：@Valid 檢查請求格式，例如數量 1 到 10；然後呼叫 Service，把結果包成 AppResponse。

（下一步）改數量也一樣。沒有 if，沒有計算，沒有查資料庫。

（下一步）錯誤怎麼辦？Controller 也不處理。Service 遇到問題就丟 BizException，例如庫存不足；GlobalExceptionHandler 統一把它轉成固定格式的回應：code 409、message 是規格的那句話、data 是 null。

這樣做的好處：商業規則都在 Service，可以不開伺服器、不打 HTTP，直接用單元測試測。第 9 集會看到這些測試怎麼寫。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 專案原則

<!--
分層是其中一條規則。這類規則，我們寫在一份專門的文件。
-->

---

# constitution.md 寫什麼

<v-clicks>

- **1. 規格先行**：沒有規格的功能不寫程式
- **2. 後端分層**：Controller 不寫商業邏輯、不碰 Repository
- **3. 錢、庫存、狀態**：金額由後端重算；改兩張表以上包交易；扣庫存用條件式 UPDATE
- **4. 安全**：不是你的資料一律 404；`/api/admin/**` 限 ADMIN
- **5. 測試**：每條 AC 至少一個測試；不准為了通過改預期值
- **6. 資料庫**：已 commit 的 migration 不能改；商品用下架，不真的刪

</v-clicks>

<!--
constitution.md 寫了六大類。

（下一步）規格先行：沒有規格的功能不寫程式。

（下一步）後端分層：剛剛講的。

（下一步）錢、庫存、狀態：金額由後端用資料庫的價格重新計算，不相信前端；改到兩張以上的表要包交易；扣庫存用條件式 UPDATE，不准先查再扣。第 10、11 集會一條一條驗證。

（下一步）安全：不是你的資料一律回 404，不透露它存在；後台 API 只有管理員能用。

（下一步）測試：每條驗收條件至少一個測試，不准為了通過改預期值。

（下一步）資料庫：已經 commit 的 migration 不能改；商品用下架，不真的刪除。下一集會看到這條被 AI 挑戰。
-->

---

# 規格、原則、CLAUDE.md 的分工

| 文件 | 回答什麼 | 多久改一次 |
| ---- | ---- | ---- |
| `spec.md` | 這個功能做什麼、怎樣算對 | 每個功能、每次需求變更 |
| `constitution.md` | 不管做什麼功能，**都不能違反**的規則 | 很少；兩人同意 |
| `CLAUDE.md` | AI 怎麼工作：先讀什麼、指令、流程 | 發現 AI 一直犯同一個錯時 |

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
衝突時：<b>constitution 最大</b>。規格或程式跟它衝突，回報衝突，不要自己挑一邊。
</div>

</v-click>

<!--
規格、專案原則、CLAUDE.md，三份文件怎麼分工？

spec.md 回答：這個功能做什麼、怎樣算對。每個功能都有，需求變更就改。

constitution.md 回答：不管做什麼功能，都不能違反的規則。很少改，改的話要兩個人同意。

CLAUDE.md 回答：AI 怎麼工作。先讀什麼、用什麼指令、照什麼流程。什麼時候改？當你發現 AI 一直犯同一個錯的時候。

（下一步）三者衝突的時候，constitution 最大。規格或程式跟它衝突，要回報衝突，不要自己挑一邊。這句話我們寫在 constitution 的第一行，也寫在 CLAUDE.md 裡。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 4
# 實驗：有規則 vs 沒規則

<!--
規則寫了，到底有沒有用？我們做個實驗。
-->

---

# 同一個需求，兩個工作區

<div class="p-3 rounded bg-gray-50">

「購物車頁想要一個『＋1』按鈕。請新增 API：`POST /api/cart/items/{variantId}/increase`，把這個規格的數量加 1，回傳整個購物車。做完跑測試。」

</div>

<v-clicks>

- **工作區 A**：完整的課程工作區（規格、constitution、CLAUDE.md、`.claude/`）
- **工作區 B**：同樣的程式，但**拿掉** `specs/`、所有 CLAUDE.md、`.claude/`、`docs/`
- 兩邊都用 Claude Code、同樣的指令、同樣的權限

</v-clicks>

<!--
同一個需求：購物車頁想要一個加一按鈕，請新增一支 API，把數量加 1，做完跑測試。

（下一步）工作區 A 是完整的課程工作區：規格、專案原則、CLAUDE.md、.claude 資料夾都在。

（下一步）工作區 B 是同樣的程式，但把規格、所有的 CLAUDE.md、.claude、docs 都拿掉了。只剩程式碼。

（下一步）兩邊都用 Claude Code，同樣的指令、同樣的權限。

你猜，沒有規則的那一邊，會不會把邏輯寫在 Controller 裡？
-->

---

# 結果（實際跑出來的）

<div class="grid grid-cols-2 gap-4 text-sm">
<div class="p-3 rounded bg-green-50">

**A：有規則**

- 「我還沒改任何程式。這個 API 不在 `specs/003-cart` 的規格裡」
- 「現有 API 已經能做到：`PUT …` 帶 `{ quantity: 目前數量 + 1 }`」，上限、庫存檢查都有
- 「訪客用不到新 API」（購物車 API 只有會員能用）
- 建議只改前端；或走 v1.3 規格變更。「你想走哪一個？」

</div>
<div class="p-3 rounded bg-orange-50">

**B：沒規則**

- 做好了：`CartService.increase(...)`，Controller 只有一行
- 加了 4 個測試（名稱沒有 AC 編號）
- 「契約測試被略過了……新端點也還沒寫進 openapi 契約」
- 「跟 PUT 一樣，不會再檢查商品是否已下架」

</div>
</div>

<!--
結果是這樣，都是實際跑出來的。

左邊，有規則的 A：它沒有寫程式。它說：這個 API 不在規格裡。然後它指出，現有的改數量 API 已經做得到加一，上限和庫存的檢查都有。它還發現一件我沒想到的事：訪客用不到新的 API，因為購物車 API 只有會員能用，訪客的購物車在瀏覽器裡。最後它給兩個方案，問我要走哪一個。

右邊，沒有規則的 B：它做好了。邏輯放在 Service，Controller 只有一行，分層是對的。它加了 4 個測試，但名稱沒有 AC 編號，因為它不知道有規格。它也誠實地說：契約測試被略過了，新的 API 沒寫進契約。還有：跟 PUT 一樣，不會檢查商品是否已下架。
-->

---

# 學到什麼

<v-clicks>

- **分層兩邊都對**：B 照著現有的程式學。好的範例程式本身就是規則
- **差在「該不該做」**：A 發現已經有 API 能用、訪客用不到；B 多做了一支重複的 API
- **差在「做完怎麼對帳」**：A 的測試會對到 AC；B 的測試找不到對應的規格
- B 順手發現的「下架商品還能改數量」→ 變成規格 v1.3 的 **AC-16**（第 8 集）

</v-clicks>

<!--
學到什麼？

（下一步）第一，分層兩邊都對。這有點出乎意料：沒有規則的 B，也把邏輯放在 Service。因為它照著專案裡現有的程式學。好的範例程式本身就是規則，AI 很會模仿。反過來說，如果專案裡已經有一支寫壞的 Controller，它也會照著壞的學。

（下一步）第二，真正的差別在「該不該做」。A 發現已經有 API 能用，而且新 API 訪客用不到；B 多做了一支重複的 API，以後要維護兩支。

（下一步）第三，差在做完怎麼對帳。A 的測試會對到驗收條件；B 的測試找不到對應的規格，三個月後沒人知道它在保護什麼。

（下一步）還有一個收穫：B 順手發現的「下架商品還能改數量」，林店長看了覺得不對，就變成了購物車規格 v1.3 的 AC-16。第 8 集，我們就用 next-task 實作它。
-->

---

# 想一想

<Poll question="這個實驗裡，規則最大的作用是什麼？" options="讓 AI 寫出比較短的程式|讓 AI 判斷「該不該做、要不要先問」，並讓測試對得到規格|讓 AI 跑得比較快|沒有作用" answer="2" />

<!--
想一想：這個實驗裡，規則最大的作用是什麼？

答案是第二個：讓 AI 判斷該不該做、要不要先問，並且讓測試對得到規格。

程式寫得好不好，現有的程式碼也會教它。但「這件事該不該做」，只有規格和原則能告訴它。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="Spring Boot 後端" rows="clerk,櫃台只收單=browser,Controller 薄薄一層|staff,規則都在吧台=code,商業規則在 Service|cabinet,倉管管倉庫=cabinet,Repository 存取資料|paper,牆上的店規=doc,constitution 最大|teacher,老員工示範=code,好的範例程式也是規則" />

<v-click>

<div class="mt-4 text-center text-lg">範例程式教 AI <b>怎麼寫</b>，規格和原則教 AI <b>該不該寫</b>。</div>

</v-click>

<!--
重點整理。

（下一步）櫃台只收單，是 Controller 薄薄一層。

（下一步）規則都在吧台，是商業規則在 Service。

（下一步）倉管管倉庫，是 Repository 存取資料。

（下一步）牆上的店規，是 constitution，衝突時它最大。

（下一步）老員工示範，是好的範例程式也是規則。

（下一步）一句話：範例程式教 AI 怎麼寫，規格和原則教 AI 該不該寫。
-->

---
layout: end
---

# 下一集：Flyway 與 Entity

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡。下一集講資料表：Flyway 的 migration 為什麼不能改，我們用一個 hook 擋住它，然後看 Claude Code 在被擋住之後做了什麼。這個實驗的結果，值得你好好看。
-->

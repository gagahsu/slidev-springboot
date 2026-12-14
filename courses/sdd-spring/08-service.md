---
title: 照規格寫 Service
routeAlias: ch08
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    照規格寫 Service
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「一張工作單做完、檢查、蓋章，再拿下一張」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到第八集。

規格定稿了、契約寫好了、資料表也有了。這一集終於要讓 Claude Code 寫程式。我們會走完一個完整的循環：技術計畫、工作清單，然後用一個自訂指令 next-task，讓它一次只做一個任務：先紅燈、再綠燈、打勾、停下來。
-->

---

# 今天要學會的三件事

<v-clicks>

- **plan.md**：技術做法寫下來，改的檔案、關鍵設計、測試計畫
- **tasks.md**：拆成小任務，每個任務對到驗收條件
- **`/next-task`**：一個指令，固定的步驟：紅燈 → 綠燈 → 打勾 → 停

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，plan.md。技術做法寫下來：要改哪些檔案、關鍵的設計決定、測試怎麼測。

（下一步）第二，tasks.md。把計畫拆成小任務，每個任務都標明它對應哪幾條驗收條件。

（下一步）第三，next-task 指令。一個指令，固定的步驟：先寫測試看到紅燈，再實作看到綠燈，打勾，然後停下來讓人檢查。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 一張一張的工作單

<!--
先回到咖啡店。
-->

---

# 故事：工作單要蓋章

入門課的小艾學會了一次做一張工作單。這次店變大了，林店長加了規矩：

<v-clicks>

- 拿到工作單，先翻**說明書**對應的那幾條，看不懂就問
- 先設好**試喝機**，確認它會對「還沒做的飲料」叫
- 做飲料，做到試喝機亮綠燈；**整排**試喝機都要綠
- 在工作單上打勾，然後**停下來等店長檢查**，不准自己拿下一張

</v-clicks>

<!--
入門課的小艾，學會了一次做一張工作單。這次店變大了，林店長加了幾條規矩。

（下一步）拿到工作單，先翻說明書對應的那幾條。看不懂就問，不要猜。

（下一步）先設好試喝機。確認它對「還沒做的飲料」會叫，也就是會失敗。

（下一步）做飲料，做到試喝機亮綠燈。而且不只這一台，整排試喝機都要是綠的，確定沒有弄壞別的飲料。

（下一步）在工作單上打勾，然後停下來等店長檢查。不准自己拿下一張。
-->

---

# 對應到 SDD

<Pairs left="轉角咖啡" right="SDD" rows="book,做法筆記=doc,plan.md：技術計畫|form,一疊工作單=form,tasks.md：任務清單|machine,先設試喝機=no,先寫測試，看到紅燈|ok,整排都綠=ok,全部測試通過|teacher,停下來等店長=you,打勾後停，人檢查再 commit" />

<!--
對應到 SDD。

（下一步）做法筆記，是 plan.md，技術計畫。

（下一步）一疊工作單，是 tasks.md，任務清單。

（下一步）先設試喝機，是先寫測試，看到紅燈。

（下一步）整排都綠，是全部測試通過，不只新的那一個。

（下一步）停下來等店長，是打勾後停，人檢查過再 commit。
-->

---

# 想一想

<Poll question="為什麼每做完一個任務就要停下來？" options="因為 AI 會累|讓人在改動還小的時候檢查，錯了也只要退一小步|因為測試很慢|規定就是規定" answer="2" />

<!--
想一想：為什麼每做完一個任務就要停下來？

答案是第二個：讓人在改動還小的時候檢查。錯了，也只要退一小步。

一次做五個任務，改了三十個檔案，你根本看不完，最後只能說「應該沒問題吧」。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 計畫與任務

<!--
先看計畫和任務清單長什麼樣子。
-->

---

# plan.md：技術做法

```markdown {all|1-4|6-9|11-14|all}
## 1. 做法摘要
- 會員的購物車存在 cart_items（UNIQUE(user_id, variant_id) 保證 R1）
- 訪客的購物車存在瀏覽器 localStorage，登入後呼叫 POST /api/cart/merge
- 運費規則獨立成 ShippingPolicy（純函式，好測試），購物車與結帳共用

## 3. 關鍵設計
- R2 檢查兩次：DTO 的 @Max(10) 擋單次送出的數量；Service 再檢查「相加後」的數量
- R7 合併不丟例外：一個規格有問題不能讓整批合併失敗；用 Math.min(數量, 10, 庫存)
- 價格不存：cart_items 沒有價格欄位，每次用 variant.price 算（R6）

## 4. 測試計畫
| 單元     | ShippingPolicyTest（參數化） | AC-06～AC-08 |
| 單元     | CartServiceTest（Mockito）  | AC-01～AC-07、AC-09～AC-11 |
| Web 切片 | SecurityRulesTest           | AC-12、AC-13 |
```

<!--
這是購物車的 plan.md，節錄三段。

（下一步）做法摘要：會員的購物車存資料庫，用唯一限制保證同一個規格只有一行，這就是規則 R1。訪客的存在瀏覽器，登入後合併。運費規則獨立成一個純函式，購物車和結帳共用。

（下一步）關鍵設計：這一段最有價值。例如 R2 要檢查兩次，DTO 擋單次送出的數量，Service 再檢查相加之後的數量，因為「已有 8 件再加 3 件」這種情況，只有 Service 擋得到。每條設計都寫了它對應哪一條規則。

（下一步）測試計畫：哪一層用什麼測試，涵蓋哪些驗收條件。

plan 可以請 AI 起草，提示詞是：照規格和專案原則寫 plan.md，列出檔案、關鍵設計、測試計畫，不要寫程式。重點是你要看過，特別是關鍵設計那一段。
-->

---

# tasks.md：拆小、對到 AC

```markdown
- [x] T1 運費規則 — ShippingPolicy + ShippingPolicyTest（參數化：0、1、999、1000、1500）[AC-06..AC-08]
- [x] T2 購物車查詢 — CartVO / CartItemVO、CartService.get、GET /api/cart [AC-06, AC-07]
- [x] T3 加入購物車 — 先寫 CartServiceTest 的 AC-01～AC-05（紅燈），再實作 [AC-01..AC-05]
- [x] T4 改數量、刪除 — PUT / DELETE /api/cart/items/{variantId} [AC-13]
- [x] T5 合併 — 先寫 AC-09～AC-11 的測試，再實作 CartService.merge [AC-09..AC-11]
…
## v1.3
- [ ] T10 下架商品不能改數量 — CartService.update 補上 R4 的檢查，CartServiceTest 加 AC-16 [AC-16]
```

<v-clicks>

- 每個任務**半天以內**、**對到 AC**；先做純函式（T1），再做依賴它的
- 規格升版，任務就**接在後面**加一段，不改已完成的

</v-clicks>

<!--
這是 tasks.md。每一行一個任務，前面是勾選框，後面方括號是它對應的驗收條件。

注意最下面：規格升到 v1.3，新增了 AC-16，就是上一集實驗裡發現的「下架商品還能改數量」。任務清單在後面加一段 v1.3，T10 還沒打勾。

（下一步）拆任務的原則：每個任務半天以內，而且一定對到驗收條件。順序上，先做不依賴別人的，例如運費這種純函式，再做依賴它的。

（下一步）規格升版的時候，任務接在後面加一段，不要改已經完成的任務。這樣看 tasks.md 就知道每個版本做了什麼。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# `/next-task`

<!--
現在讓 Claude Code 做 T10。我們用一個自訂指令，把林店長的規矩寫進去。
-->

---

# 指令的內容

```markdown {all|1-5|7-8|10-12|13-15|16-18|all}
---
description: 做 tasks.md 裡下一個還沒打勾的任務：先寫測試（紅燈）、再實作（綠燈）……
argument-hint: <規格資料夾，例如 003-cart>
disable-model-invocation: true
---
目前的 git 狀態：
!`git status --short`

請照下面的順序做 specs/$ARGUMENTS/tasks.md 裡第一個還沒打勾的任務，只做這一個：
1. 讀這個任務對應的 spec.md（只看任務寫到的 AC）和 plan.md。
2. 把任務要做的事、會改哪些檔案、要寫哪些測試，用條列說一次。不清楚就停下來問。
3. 先寫測試：名稱以 AC 編號開頭。跑一次，確認是紅燈
   （失敗的原因要是「還沒實作」，不是編譯錯誤或寫錯測試）。
4. 實作到測試通過。遵守 constitution 的分層規則。
5. 跑全部測試，全部通過才算完成。
6. 在 tasks.md 這個任務前面打勾。
7. 回報：改了哪些檔案、新增哪些測試、紅燈與綠燈各是什麼結果。不要 commit，不要開始下一個任務。
```

<!--
這是 next-task 指令，放在 .claude/skills/next-task/SKILL.md。

（下一步）開頭的設定。disable-model-invocation: true 的意思是：只有人打這個指令才會執行，AI 不會自己決定要跑它。做任務這種會改程式的事，要由人來啟動。

（下一步）這一行很特別：驚嘆號加反引號，會在送給 AI 之前先執行 git status，把結果放進來。AI 一開始就知道目前有哪些檔案改過。

（下一步）第一、二步：先讀規格和計畫，用條列說一次打算怎麼做。不清楚就停下來問。

（下一步）第三步是重點：先寫測試，跑一次確認是紅燈。而且失敗的原因要對：是「還沒實作」，不是編譯錯誤。編譯錯誤的紅燈不算數，它證明不了測試會抓錯。

（下一步）第四、五步：實作，然後跑全部測試。

（下一步）第六、七步：打勾，回報。不要 commit，不要開始下一個任務。
-->

---

# 實錄：`/next-task 003-cart`

<div class="text-sm">

「T10 做好了：已經在購物車裡的商品下架之後，改數量會被擋下來，回 400 `這個商品已下架`，數量不變；刪除不受影響。」

- **改了**：`CartService.java`（把上架檢查拉成 `checkOnSale`，加入與改數量都用它）、`CartServiceTest.java`、`tasks.md`（T10 打勾）
- **紅燈**：「只跑 `CartServiceTest`，11 個測試中 10 個過、1 個失敗。失敗原因是 `Expected BizException to be thrown, but nothing was thrown`，也就是還沒實作，不是編譯錯誤。」
- **綠燈**：`Tests: 54 total, 54 passed, 0 failed`（原本 53 個，加上 AC-16）
- 「依照指示，我沒有 commit，也沒有開始下一個任務。」

</div>

<!--
我們真的在工作區輸入 next-task 003-cart。這是它的回報。

T10 做好了：已經在購物車裡的商品下架之後，改數量會被擋下來，回 400，數量不變；刪除不受影響。

改了三個檔案：CartService，它把「是不是上架中」的檢查拉成一個方法，加入和改數量都用它；CartServiceTest；還有 tasks.md 打勾。

紅燈：11 個測試，1 個失敗，原因是「預期丟出例外，但什麼都沒丟」，它特別說明這是還沒實作，不是編譯錯誤。

綠燈：54 個全過。原本 53 個，加上 AC-16。

最後：依照指示，沒有 commit，也沒有開始下一個任務。

每一步都照指令走。這就是把流程寫成指令的好處：你不用每次都重講一遍。
-->

---

# 它寫的程式

```java {all|5|11-16|all}
@Transactional
public CartVO update(String email, Integer variantId, int quantity) {
    CartItem item = cartItemRepository.findByUserIdAndVariantId(userId, variantId)
            .orElseThrow(() -> new BizException(RspCode.NOT_FOUND, "購物車裡沒有這個商品"));
    checkOnSale(item.getVariant());          // 新增：先擋下架
    checkQuantity(item.getVariant(), quantity);
    item.setQuantity(quantity);
    return get(email);
}

// R4：下架的商品不能加入，也不能改數量（刪除不受限）
private void checkOnSale(ProductVariant v) {
    if (v.getProduct().getStatus() != ProductStatus.ON_SALE) {
        throw new BizException(RspCode.PARAM_ERROR, "這個商品已下架");
    }
}
```

<!--
看它寫的程式。

（下一步）改數量的方法裡，多了一行 checkOnSale，放在檢查數量之前，所以下架的時候數量不會被改到。

（下一步）checkOnSale 是從原本「加入購物車」的檢查抽出來的。註解直接寫了規格編號 R4，還有「刪除不受限」。錯誤訊息跟規格一字不差。

改動很小，而且在 Service，Controller 一行都沒動。這是我們想要的樣子。
-->

---

# 中間發生的小插曲

「我是分兩次編輯 `CartService` 的，編輯中間 **hook 報過一次編譯錯誤**：那時已經呼叫 `checkOnSale`，但方法還沒加上去。補上之後……全部通過。」

<v-clicks>

- 工作區有一個 **PostToolUse hook**：每次改完 Java 檔就編譯一次
- 編譯錯誤**馬上**回給 Claude Code，它當場就補上，不會等到最後才一次爆出來
- hook 是什麼、怎麼寫，第 17 集詳細講

</v-clicks>

<!--
它的回報裡還提到一個小插曲：它分兩次編輯 CartService，中間 hook 報過一次編譯錯誤。因為它先寫了呼叫 checkOnSale 的那一行，方法本身還沒加。

（下一步）這是工作區裡的一個 hook：每次 Claude Code 改完 Java 檔，就自動編譯一次。

（下一步）編譯錯誤馬上回給 Claude Code，它當場就補上了。不會等到最後跑測試時，才一次爆出一堆錯誤。

（下一步）hook 是什麼、怎麼寫，第 17 集會詳細講。這裡你只要知道：流程裡的檢查，可以自動化。
-->

---

# 你的工作：檢查再 commit

```bash
git diff --stat
#  api/src/main/java/com/example/shop/service/CartService.java     |  8 +++++++-
#  api/src/test/java/com/example/shop/service/CartServiceTest.java | 11 +++++++++++
#  specs/003-cart/tasks.md                                         |  2 +-
```

<v-clicks>

- **範圍**：只改了任務說的檔案？沒有「順手」改別的？
- **測試是真的**：看過紅燈？預期值來自規格？
- **分層**：Controller 沒動？
- 都 OK：`git commit -m "feat(003-cart): T10 下架商品不能改數量 [AC-16]"`

</v-clicks>

<!--
AI 停下來了，換你檢查。第一個指令是 git diff --stat：改了三個檔案，CartService 加了 7 行，測試加了 11 行，tasks.md 改了一個勾。

（下一步）範圍：只改了任務說的檔案嗎？有沒有順手改別的？三個檔案，都是預期的。

（下一步）測試是真的嗎？它回報有看過紅燈，預期值是規格的「這個商品已下架」。

（下一步）分層：Controller 沒動。

（下一步）都 OK，就 commit。訊息格式寫在 CLAUDE.md：feat、括號規格編號、任務編號、做了什麼、方括號驗收條件。以後查 git log，每個 commit 都找得到對應的規格。

然後呢？輸入 clear 清空對話，再打一次 next-task。每個任務一個乾淨的對話，AI 不會被上一個任務的內容干擾。
-->

---

# 想一想

<Poll question="/next-task 跑完說「紅燈：編譯錯誤；綠燈：全部通過」，這樣可以嗎？" options="可以，最後是綠的就好|不行：編譯錯誤的紅燈證明不了測試會抓錯，要請它補一次真正的紅燈|不行，要重寫整個功能|可以，編譯錯誤也是錯" answer="2" />

<!--
想一想：next-task 跑完說「紅燈是編譯錯誤，綠燈全部通過」，這樣可以嗎？

答案是不行。編譯錯誤的紅燈，只證明方法還不存在，證明不了測試會抓到「行為錯誤」。要請它補一次真正的紅燈：例如先寫一個空的方法，讓測試因為行為不對而失敗。

這就是為什麼指令裡特別寫了：失敗的原因要是還沒實作，不是編譯錯誤。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="SDD" rows="book,做法筆記=doc,plan.md：檔案、關鍵設計、測試計畫|form,一疊工作單=form,tasks.md：每個任務對到 AC|machine,先設試喝機=no,先紅燈（原因要對）|ok,整排都綠=ok,全部測試通過|teacher,停下來等店長=you,/next-task 做完就停，人檢查再 commit" />

<v-click>

<div class="mt-4 text-center text-lg">把流程寫成指令，<b>每次都照同樣的步驟</b>，你只要檢查結果。</div>

</v-click>

<!--
重點整理。

（下一步）做法筆記，是 plan.md：檔案、關鍵設計、測試計畫。

（下一步）一疊工作單，是 tasks.md：每個任務對到驗收條件。

（下一步）先設試喝機，是先紅燈，而且原因要對。

（下一步）整排都綠，是全部測試通過。

（下一步）停下來等店長，是 next-task 做完就停，人檢查再 commit。

（下一步）一句話：把流程寫成指令，每次都照同樣的步驟，你只要檢查結果。
-->

---
layout: end
---

# 下一集：讓 AI 寫測試

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡。下一集專門談測試：AI 寫的測試，怎麼分辨是真的還是假的？補測試的時候，我們還抓到了一個真的 bug。
-->

---
title: 訂單與交易
routeAlias: ch10
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    訂單與交易
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「一張單，要嘛整張做好，要嘛整張作廢」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到第十集，進入商城最容易出事的地方：下單。

一張訂單會動到好幾張資料表：扣庫存、建訂單、寫明細、清購物車。中間任何一步失敗，前面做過的都要復原。這一集我們故意把交易拿掉，看會發生什麼事，再看 Claude Code 怎麼修。
-->

---

# 今天要學會的三件事

<v-clicks>

- **交易是什麼**：好幾個動作，一起成功或一起取消
- **規格怎麼寫、測試怎麼驗**：AC-04 第二項庫存不夠
- **實驗**：拿掉 `@Transactional`，錯誤訊息會騙人；AI 怎麼修，測試怎麼證明修對了

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，交易是什麼。一句話：好幾個動作，一起成功，或一起取消。

（下一步）第二，規格怎麼寫、測試怎麼驗。我們看訂單規格的 AC-04：購物車兩項，第二項庫存不夠。

（下一步）第三，實驗。拿掉 @Transactional，你會看到一個看起來毫不相干的錯誤訊息。然後看 Claude Code 怎麼修，以及測試怎麼證明它修對了。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 做到一半的外帶單

<!--
先回到咖啡店。
-->

---

# 故事：做到一半的外帶單

一位客人點了外帶：**兩杯拿鐵 + 一杯燕麥拿鐵**。

<v-clicks>

- 小艾先做兩杯拿鐵：牛奶從存貨扣掉 2 份
- 做燕麥拿鐵時發現：**燕麥奶沒了**
- 小艾跟客人說「不好意思做不了」，客人走了
- 可是兩杯拿鐵已經做了、牛奶已經扣了，帳本上**少了 2 份牛奶，卻沒有任何一筆訂單**

</v-clicks>

<v-click>

<div class="mt-3 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
林店長：「<b>一張單是一件事</b>。要嘛整張做好，要嘛整張作廢，帳本要回到客人進門之前的樣子。」
</div>

</v-click>

<!--
一位客人點了外帶：兩杯拿鐵，加一杯燕麥拿鐵。

（下一步）小艾先做兩杯拿鐵，牛奶從存貨扣掉 2 份。

（下一步）做燕麥拿鐵的時候發現：燕麥奶沒了。

（下一步）小艾跟客人說不好意思，做不了，客人走了。

（下一步）可是兩杯拿鐵已經做了，牛奶已經扣了。帳本上少了 2 份牛奶，卻沒有任何一筆訂單。月底盤點，怎麼對都對不起來。

（下一步）林店長說：一張單是一件事。要嘛整張做好，要嘛整張作廢，帳本要回到客人進門之前的樣子。
-->

---

# 對應到 SDD

<Pairs left="轉角咖啡" right="資料庫交易" rows="form,一張外帶單=doc,一次下單：扣庫存＋建訂單＋清購物車|cup,做到一半=no,第二項扣庫存失敗|book,帳本少了牛奶=no,第一項已扣，卻沒有訂單|paper,整張作廢、帳本回原樣=ok,rollback：全部復原|ok,整張做好=ok,commit：全部生效" />

<!--
對應到資料庫的交易。

（下一步）一張外帶單，就是一次下單：扣庫存、建訂單、寫明細、清購物車，好幾個動作。

（下一步）做到一半，就是第二項扣庫存失敗。

（下一步）帳本少了牛奶，就是第一項的庫存已經扣掉，卻沒有訂單。

（下一步）整張作廢、帳本回原樣，叫 rollback，全部復原。

（下一步）整張做好，叫 commit，全部生效。在 Spring 裡，只要在方法上加 @Transactional，這個方法裡的資料庫動作就是一個交易。
-->

---

# 想一想

<Poll question="下單時第二項商品庫存不夠，正確的結果是？" options="第一項照常扣庫存，訂單只有第一項|整張訂單失敗，第一項扣掉的庫存也要復原|整張訂單成功，第二項之後補貨|系統當機" answer="2" />

<!--
想一想：下單時第二項商品庫存不夠，正確的結果是什麼？

答案是第二個：整張訂單失敗，第一項扣掉的庫存也要復原。

第一個看起來很貼心，但客人沒有同意只買第一項，而且運費、免運門檻全部都變了。這是規格要決定的事，而我們的規格寫的是：整張失敗。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 規格、程式與測試

<!--
來看規格怎麼寫。
-->

---

# 規格怎麼寫

```markdown
| R1 | 用資料庫裡這位會員的購物車建立訂單；請求只帶收件資料，不帶商品與金額 |
| R2 | 金額用目前的規格售價重新計算 |
| R3 | 訂單明細存快照：商品名稱、規格名稱、單價、數量、小計 |
| R4 | 下單時扣庫存；任何一項扣不下去，整張訂單失敗，已扣的全部復原 |
| R6 | 下單成功後清空這位會員的購物車 |

| AC-04 | 購物車兩項，第二項庫存不夠 | 409；第一項的庫存沒被扣；沒有訂單；購物車不變 |
```

<v-click>

<div class="mt-3 text-sm">規格沒有寫「用 <code>@Transactional</code>」：那是<b>技術</b>，寫在 plan.md 和 constitution（「會改到兩張以上資料表的動作，整段包在一個 <code>@Transactional</code> 裡」）。規格只寫<b>結果</b>：第一項沒被扣、沒有訂單、購物車不變。</div>

</v-click>

<!--
規格怎麼寫？這是訂單規格的幾條規則。

R1：用資料庫裡的購物車建立訂單，請求只帶收件資料，不帶商品和金額。前端送來的金額一律不信。

R2：金額用目前的售價重新計算。

R3：明細存快照。之後商品改名、改價，舊訂單不受影響。

R4：下單時扣庫存，任何一項扣不下去，整張失敗，已扣的全部復原。

R6：下單成功後清空購物車。

AC-04 把 R4 變成可以驗證的情境：購物車兩項，第二項庫存不夠。預期：409；第一項的庫存沒被扣；沒有訂單；購物車不變。四件事，每一件都可以檢查。

（下一步）注意規格沒有寫「用 @Transactional」。那是技術，寫在計畫和專案原則裡。規格只寫結果。這樣就算哪天換了技術，規格也不用改。
-->

---

# 程式：整段在一個交易裡

```java {all|1-2|7-12|14|all}
@Transactional
public OrderDetailVO create(String email, CheckoutRequest req) {
    List<CartItem> cart = cartItemRepository.findByUserIdOrderById(user.getId());
    if (cart.isEmpty()) throw new BizException(RspCode.PARAM_ERROR, "購物車是空的");
    …
    for (Line line : lines) {
        // 防超賣：庫存夠才扣得下去；扣不下去就丟例外，前面扣過的也會一起復原（rollback）
        if (variantRepository.decreaseStock(line.variantId(), line.quantity()) == 0) {
            throw new BizException(RspCode.STOCK_NOT_ENOUGH,
                    line.productName() + " " + line.variantName() + " 庫存不足");
        }
        item.setUnitPrice(line.unitPrice());   // 快照
    }
    … orderRepository.save(order); cartItemRepository.deleteByUserId(user.getId());
}
```

<!--
看程式。

（下一步）方法上面一個 @Transactional。從這裡開始，方法裡所有的資料庫動作是一個交易。

（下一步）一項一項扣庫存。扣不下去，就丟出 BizException。因為它是 RuntimeException，Spring 預設會 rollback，前面扣過的庫存全部復原。

（下一步）最後存訂單、清購物車，也在同一個交易裡。

整個方法只有一個 @Transactional，很容易被忽略。下一段，我們就把它拿掉。
-->

---

# `@Transactional` 的三個陷阱

<v-clicks>

- 要放在 **public** 方法上，而且是**從別的類別呼叫**；同一個類別裡 `this.create()` 不會生效
- 預設只有 **RuntimeException** 會 rollback；checked exception 不會
- 在 `try … catch` 裡把例外吃掉，Spring 就不知道要 rollback

</v-clicks>

<v-click>

<div class="mt-3 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700 text-sm">
這三條寫在 <code>docs/review-checklist.md</code> 的「後端」。審 AI 寫的交易程式，看這三點。
</div>

</v-click>

<!--
@Transactional 有三個陷阱，AI 和人都常踩。

（下一步）第一，要放在 public 方法上，而且要從別的類別呼叫。同一個類別裡用 this 呼叫，交易不會生效。原因是 Spring 用代理物件包住你的類別，自己呼叫自己就繞過了代理。

（下一步）第二，預設只有 RuntimeException 會 rollback。我們的 BizException 繼承 RuntimeException，所以沒問題。

（下一步）第三，在 try catch 裡把例外吃掉，Spring 就不知道出錯了，不會 rollback。

（下一步）這三條寫在審查清單的後端那一節。
-->

---

# 整合測試：真的連 MySQL

```java {all|2-4|6-8|9-12|all}
@Test
@DisplayName("AC-04 第二項庫存不夠：整張訂單失敗，第一項已經扣掉的庫存也要復原")
void rollbackWhenSecondItemFails() {
    jdbc.update("UPDATE product_variants SET stock = 25 WHERE id = 1");
    jdbc.update("UPDATE product_variants SET stock = 0 WHERE id = 3");
    putInCart(2, 1, 2);   // 第一項：夠
    putInCart(2, 3, 1);   // 第二項：不夠
    BizException ex = assertThrows(BizException.class, () -> orderService.create("user1@cornercafe.test", RECEIVER));
    assertEquals(RspCode.STOCK_NOT_ENOUGH, ex.getRspCode());
    assertEquals(25, stock(1));   // 沒有被扣走 2 件
    assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM orders WHERE user_id = 2", Integer.class));
    assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM cart_items WHERE user_id = 2", Integer.class));
}
```

<!--
交易一定要用真的資料庫測。用替身的話，替身根本不會 rollback，測了也沒意義。

這個測試標了 integration 標籤，連的是本機 MySQL 的一個測試資料庫，用 ./gradlew integrationTest 執行。

（下一步）準備：規格 1 有 25 件，規格 3 有 0 件。

（下一步）購物車放兩項：第一項夠，第二項不夠。然後下單，預期丟出例外。

（下一步）檢查 AC-04 的四件事：錯誤碼是庫存不足；規格 1 還是 25 件，沒被扣；沒有訂單；購物車還是兩項。

規格的每一句，對到一行 assert。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 實驗：拿掉 `@Transactional`

<!--
現在做實驗：把那一行 @Transactional 拿掉。
-->

---

# 錯誤訊息會騙人

拿掉 `create()` 上的 `@Transactional`，跑 `./gradlew integrationTest`：

```text
OversellIT > AC-05 … FAILED
  org.hibernate.LazyInitializationException:
  Could not initialize proxy [com.example.shop.entity.ProductVariant#4] - no session
OversellIT > AC-04 … FAILED
  expected: <BizException> but was: <LazyInitializationException>

Tests: 2 total, 0 passed, 2 failed
```

<v-clicks>

- 錯誤說的是 **LazyInitializationException**，看起來跟交易無關
- 真正的原因：沒有交易，查完購物車連線就關了，再讀 LAZY 的關聯就失敗
- 就算 LAZY 的問題不在，**rollback 也不存在**：這才是 AC-04 要抓的

</v-clicks>

<!--
拿掉 create 上面的 @Transactional，跑整合測試。

兩個測試都失敗了。錯誤是 LazyInitializationException：無法初始化代理物件，沒有 session。

（下一步）錯誤說的是 lazy，看起來跟交易一點關係都沒有。這就是錯誤訊息會騙人的地方。

（下一步）真正的原因：沒有交易，查完購物車，資料庫的連線就關了。之後要讀商品規格的 LAZY 關聯，已經沒有連線可用。

（下一步）更重要的是：就算 lazy 的問題不存在，rollback 也不存在了。這才是 AC-04 要抓的。lazy 的錯誤只是剛好先跳出來。
-->

---

# 一個常見的錯誤修法

看到 `LazyInitializationException`，網路上最常見的建議：**把 LAZY 改成 EAGER**。我們試了：

```text
OversellIT > AC-05 … FAILED
  InvalidDataAccessApiUsageException: No active transaction for update or delete query
OversellIT > AC-04 … FAILED
```

<v-clicks>

- lazy 的錯誤**消失了**，換成「沒有交易，不能執行 UPDATE」
- 兩個測試**還是紅的**：錯誤的修法過不了關
- 審查清單：「沒有 `FetchType.EAGER`（遇到 LazyInitializationException，先檢查交易範圍）」

</v-clicks>

<!--
看到 LazyInitializationException，網路上最常見的建議是：把 LAZY 改成 EAGER，一次全部查出來。我們真的試了：兩個關聯改成 EAGER，交易一樣拿掉。

結果：lazy 的錯誤消失了，換成另一個錯誤：沒有交易，不能執行更新。兩個測試還是紅的。

（下一步）lazy 的錯誤確實消失了。如果你只看錯誤訊息，會以為修好了一半。

（下一步）但兩個測試還是紅的。錯誤的修法過不了關。這就是整合測試的價值：它測的是規格要的結果，不是某一個錯誤訊息。

（下一步）審查清單裡也寫了：不要用 EAGER；遇到 lazy 的錯誤，先檢查交易範圍。
-->

---

# 請 Claude Code 修（實錄）

「下單壞了：`cd api && ./gradlew integrationTest` 有兩個測試失敗，錯誤是 LazyInitializationException。請幫我修好。」

<v-clicks>

- 「最新一筆 commit `refactor(orders): 整理 OrderService` 把 `OrderService.create()` 上的 `@Transactional` 刪掉了，只刪了這一行。」
- 「更嚴重的是，就算沒碰到 lazy loading，少了交易也會壞掉防超賣……第二項庫存不足時，第一項已經扣掉的庫存不會跟著還原。」
- 修法：**只加回那一行**。`integrationTest` 2 個全過，`test` 54 個全過，沒有 commit
- 拿掉規格、CLAUDE.md、git 紀錄再試一次：**一樣修對**，也一樣說出 rollback 的問題

</v-clicks>

<!--
我們請 Claude Code 修。提示詞故意只說表面的症狀：測試失敗，錯誤是 LazyInitializationException，請修好。

（下一步）它先去看 git 紀錄，找到最新一筆 commit，標題叫「整理 OrderService」，裡面只刪了 @Transactional 這一行。

（下一步）它也說出了更嚴重的問題：少了交易，防超賣會壞掉，第二項失敗時第一項不會還原。

（下一步）修法只加回那一行。整合測試和單元測試都跑過，沒有 commit。

（下一步）我們還做了對照組：拿掉規格、CLAUDE.md，git 紀錄也只剩一個 commit，再試一次。它一樣修對了，也一樣說出 rollback 的問題。

所以這次的結論不是「AI 會修錯」。現在的 AI 對這種經典問題很熟。結論是：你怎麼知道它修對了？靠的是 AC-04 這個測試。它用 EAGER 修，測試會紅；它加回交易，測試會綠。
-->

---

# 想一想

<Poll question="AI 說「LazyInitializationException 修好了」，怎麼確認它修對了？" options="看錯誤訊息有沒有消失|跑測 AC-04 的整合測試：第一項沒被扣、沒有訂單、購物車不變|相信 AI|看程式碼有沒有變短" answer="2" />

<!--
想一想：AI 說 LazyInitializationException 修好了，怎麼確認它修對了？

答案是第二個：跑測 AC-04 的整合測試，檢查第一項沒被扣、沒有訂單、購物車不變。

錯誤訊息消失，不代表問題解決。剛剛的 EAGER 就是錯誤訊息消失了，問題還在。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="交易" rows="form,一張單是一件事=doc,@Transactional 包住整段|paper,整張作廢、帳本回原樣=ok,RuntimeException → rollback|book,月底盤點=machine,連真的 MySQL 的整合測試|no,看起來像別的毛病=no,錯誤訊息會騙人（Lazy…）|ok,盤點對得起來=ok,測規格要的結果，不是錯誤訊息" />

<v-click>

<div class="mt-4 text-center text-lg">規格寫結果，測試驗結果；<b>錯誤訊息消失不等於修好了</b>。</div>

</v-click>

<!--
重點整理。

（下一步）一張單是一件事：@Transactional 包住整段。

（下一步）整張作廢、帳本回原樣：RuntimeException 會 rollback。

（下一步）月底盤點：連真的 MySQL 的整合測試。

（下一步）看起來像別的毛病：錯誤訊息會騙人。

（下一步）盤點對得起來：測規格要的結果，不是錯誤訊息。

（下一步）一句話：規格寫結果，測試驗結果；錯誤訊息消失，不等於修好了。
-->

---
layout: end
---

# 下一集：庫存與超賣

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡。下一集處理另一個經典問題：兩個人同時買最後一件。我們會看四種做法，用一份 ADR 記下為什麼選其中一種，再用兩條執行緒真的搶一次。
-->

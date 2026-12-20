---
title: 庫存與超賣
routeAlias: ch11
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    庫存與超賣
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「最後一包豆子，只能賣給一個人」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到第十一集。

轉角咖啡的豆子是小量烘焙，熱門的一次只有幾包。兩個客人同時按下結帳，最後一包只能賣給一個人。這一集我們看四種防超賣的做法，用 ADR 記下為什麼選其中一種，再用兩條執行緒真的搶一次。
-->

---

# 今天要學會的三件事

<v-clicks>

- **什麼時候扣庫存**：一個要寫下理由的決定（ADR）
- **怎麼扣才不會超賣**：四種做法，選條件式 UPDATE
- **證明它不會超賣**：兩條執行緒同時搶；故意改壞，看測試會不會叫

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，什麼時候扣庫存：加入購物車時、下單時、還是付款時？這是一個要寫下理由的決定，我們用 ADR 記錄。

（下一步）第二，怎麼扣才不會超賣。四種做法，我們選條件式 UPDATE。

（下一步）第三，證明它不會超賣。用兩條執行緒同時搶最後一件，再故意把程式改壞，看測試會不會叫。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 最後一包豆子

<!--
先回到咖啡店。
-->

---

# 故事：同時看到「剩 1 包」

衣索比亞耶加雪菲，**只剩 1 包**。王小明和林美玲同時打開網頁：

<v-clicks>

- 兩個人都看到「**剩 1 包**」，都按下結帳
- 系統各自去查：「還有 1 包嗎？」→ 「有！」
- 系統各自扣掉 1 包：庫存變成 0……**兩張訂單都成功**
- 林店長出貨時發現：**只有一包**。要退款、要道歉

</v-clicks>

<!--
衣索比亞耶加雪菲，只剩 1 包。王小明和林美玲同時打開網頁。

（下一步）兩個人都看到剩 1 包，都按下結帳。

（下一步）系統替兩個人各自去查：還有 1 包嗎？有！

（下一步）系統各自扣掉 1 包，庫存變成 0。兩張訂單都成功了。

（下一步）林店長出貨時發現，只有一包。要退款、要道歉，客人還會覺得被騙。這就叫超賣。
-->

---

# 一模一樣的事，發生在後場

<LastBottle mode="race" />

<!--
這是 Spring Boot 課用過的動畫，後場兩位店員搶最後一瓶牛奶，道理一模一樣。

（下一步）全脂牛奶只剩最後一瓶。

（下一步）兩個人同時翻開庫存簿，都看到剩 1。

（下一步）兩個人各自把 1 改成 0，都以為自己領到了。

結果只有一瓶，兩個人都說自己領到了。問題出在「先看、再改」中間有一段空檔，另一個人就在這段空檔插進來。
-->

---

# 對應到 SDD

<Pairs left="轉角咖啡" right="程式" rows="customer,兩個客人同時結帳=server,兩個請求同時執行|what,先看剩幾包=doc,SELECT stock|form,再把數字改掉=doc,UPDATE stock|no,中間被插隊=no,競態條件（race condition）|ok,看和改一次做完=ok,UPDATE … WHERE stock >= ?" />

<!--
對應到程式。

（下一步）兩個客人同時結帳，就是兩個請求同時執行。

（下一步）先看剩幾包，是 SELECT 查庫存。

（下一步）再把數字改掉，是 UPDATE 改庫存。

（下一步）中間被插隊，叫競態條件，race condition。

（下一步）解法的核心：看和改一次做完。這就是我們等一下要用的條件式 UPDATE。
-->

---

# 想一想

<Poll question="「先查庫存夠不夠，夠的話再扣」為什麼會超賣？" options="因為資料庫太慢|因為查和扣之間，別人也可能查到同一個數字|因為 Java 不支援多執行緒|不會超賣" answer="2" />

<!--
想一想：先查庫存夠不夠，夠的話再扣，為什麼會超賣？

答案是第二個：查和扣之間，別人也可能查到同一個數字。

這個做法在你自己測試的時候永遠不會出事，因為你一次只按一下。上線之後，有人同時按，才會出事。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 兩個決定，兩份 ADR

<!--
防超賣牽涉兩個技術決定。這種決定，我們寫成 ADR。
-->

---

# ADR：記下「為什麼這樣決定」

<v-clicks>

- **A**rchitecture **D**ecision **R**ecord：重要的技術決定，一份一頁
- 寫：**背景**、**選項**（各自的優缺點）、**決定**、**後果**
- 放在 `specs/decisions/ADR-NNN-名稱.md`，跟規格一起進 Git
- 為什麼？半年後有人（或 AI）說「這樣比較好」想改回去，**先看當初為什麼不選它**

</v-clicks>

<!--
ADR，Architecture Decision Record，架構決策紀錄。

（下一步）重要的技術決定，一份一頁。

（下一步）內容有四段：背景、選項和各自的優缺點、決定、後果。

（下一步）放在 specs/decisions 資料夾，跟規格一起進 Git。

（下一步）為什麼要寫？半年後，有人或 AI 說「這樣做比較好」，想改回去。先看 ADR，就知道當初為什麼不選它。AI 特別需要這個，因為它每次都從零開始，很容易提出「更好的做法」，其實是你們討論過、刻意不選的做法。
-->

---

# ADR-001：什麼時候扣庫存

| 選項 | 問題 |
| ---- | ---- |
| 加入購物車時扣 | 放著不買的購物車會佔光庫存 |
| 付款成功時扣 | 付款要跳到綠界，來回好幾分鐘；兩個人都付了錢才發現只有一包 → 退款 |
| **下單時扣，30 分鐘未付款自動取消並加回** | 不付款的訂單最多佔住庫存 30 分鐘 |

<v-click>

<div class="mt-3 text-sm">

**決定**：選 3。「30 分鐘是林店長的決定：綠界付款頁的時間限制內一定付得完。」<br>
**後果**：要有逾時取消的排程（004 R8）；付款通知可能在逾時取消**之後**才到 → 005-ecpay R5：人工處理。

</div>

</v-click>

<!--
第一個決定：什麼時候扣庫存。

選項一，加入購物車時扣：放著不買的購物車會佔光庫存。

選項二，付款成功時扣：付款要跳到綠界，來回好幾分鐘。兩個人都下單成功、都付了錢，才發現只有一包，要退款，客人體驗最差。

選項三，下單時扣，30 分鐘沒付款就自動取消、加回庫存。代價是不付款的訂單最多佔住庫存 30 分鐘。

（下一步）決定選 3。30 分鐘是林店長決定的。

後果也要寫：要有逾時取消的排程。我們實際驗證過：把一張訂單的建立時間改成 31 分鐘前，一分鐘內排程就把它取消，庫存加回來。另一個後果是付款通知可能在取消之後才到，下一集的金流規格會處理。
-->

---

# ADR-002：怎麼扣才不會超賣

| 做法 | 優點 | 缺點 |
| ---- | ---- | ---- |
| 先 SELECT 再 UPDATE | 好懂 | **會超賣** |
| 悲觀鎖 `SELECT … FOR UPDATE` | 一定正確 | 鎖住整列，熱門商品排隊；要注意死結 |
| 樂觀鎖 `@Version` | 不用鎖 | 衝突時丟例外，要自己轉成 409 或重試 |
| **條件式 UPDATE** | 一個指令完成檢查與扣除 | 不能在扣之前顯示「剩幾件」 |

<v-click>

```java
@Modifying
@Query("UPDATE ProductVariant v SET v.stock = v.stock - :qty WHERE v.id = :id AND v.stock >= :qty")
int decreaseStock(@Param("id") Integer id, @Param("qty") int qty);   // 回傳 0 = 庫存不夠
```

</v-click>

<!--
第二個決定：怎麼扣才不會超賣。四種做法。

先查再改：好懂，但會超賣。

悲觀鎖：查的時候就把那一列鎖住，別人要等。一定正確，但熱門商品大家排隊，還要注意死結。

樂觀鎖：不鎖，用版本號。衝突的時候丟例外，你要自己轉成 409 或重試。

條件式 UPDATE：把「庫存夠不夠」寫在 UPDATE 的 WHERE 裡。一個指令同時檢查和扣除，資料庫保證不會被插隊。缺點是不能在扣之前顯示剩幾件。

（下一步）這是程式：UPDATE 庫存減掉數量，WHERE 編號相同、而且庫存大於等於數量。回傳影響的筆數：1 是扣成功，0 是庫存不夠。

ADR 的結論：用條件式 UPDATE，@Version 保留當第二道保險。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 真的搶一次

<!--
決定寫好了。怎麼證明它不會超賣？
-->

---

# 兩條執行緒，同一條起跑線

```java {all|2-4|6-12|14-16|all}
@DisplayName("AC-05 兩個人同時買最後一件：只有一個人成功，庫存剛好變成 0")
void twoBuyersOneLastItem() throws Exception {
    jdbc.update("UPDATE product_variants SET stock = 1 WHERE id = 4");
    putInCart(2, 4, 1);  putInCart(3, 4, 1);

    CountDownLatch start = new CountDownLatch(1);
    for (String email : List.of("user1@cornercafe.test", "user2@cornercafe.test")) {
        results.add(pool.submit(() -> {
            start.await();                       // 兩條執行緒等在同一條起跑線
            try { orderService.create(email, RECEIVER); return "成功"; }
            catch (BizException e) { return e.getRspCode().name(); }
        }));
    }
    start.countDown();                           // 鳴槍
    assertEquals(1, outcomes.stream().filter("成功"::equals).count(), outcomes.toString());
    assertEquals(1, outcomes.stream().filter(RspCode.STOCK_NOT_ENOUGH.name()::equals).count(), outcomes.toString());
    assertEquals(0, stock(4));
}
```

<!--
這是 AC-05 的整合測試，連真的 MySQL。

（下一步）準備：規格 4 只剩 1 件，兩位會員的購物車各放 1 件。

（下一步）兩條執行緒。CountDownLatch 像一條起跑線，兩條執行緒都先停在 await，等鳴槍。

（下一步）countDown 就是鳴槍，兩條執行緒同時下單。最後檢查：剛好一個成功、一個庫存不足，庫存剛好是 0。

這種測試，請 AI 寫很快，CountDownLatch 這種寫法它很熟。你要檢查的是最後三行 assert 跟規格一致：一人成功、一人 409、庫存 0。
-->

---

# 故意改壞：改成「先查再扣」

```java
ProductVariant v = variantRepository.findById(line.variantId()).orElseThrow();
if (v.getStock() < line.quantity()) throw new BizException(RspCode.STOCK_NOT_ENOUGH, …);
v.setStock(v.getStock() - line.quantity());
```

<v-click>

```text
OversellIT > AC-05 … FAILED
  ObjectOptimisticLockingFailureException: Unexpected row count
  (expected row count 1 but was 0) [update product_variants … where id=? and version=?]
```

</v-click>

<v-clicks>

- 沒有超賣：**`@Version` 這道第二保險擋住了**
- 但第二個人拿到的不是 409「庫存不足」，而是**例外 → 500**：不符合規格
- 測試抓到了：AC-05 要的是 `STOCK_NOT_ENOUGH`

</v-clicks>

<!--
現在故意改壞：把條件式 UPDATE 換成先查再扣。這正是 AI 最常寫出來的樣子，因為它最好懂。

（下一步）跑測試：AC-05 失敗，錯誤是樂觀鎖失敗：更新的時候，預期影響 1 筆，實際 0 筆，因為版本號已經被別人改了。

（下一步）有趣的是，沒有超賣。ADR 裡說的第二道保險，@Version，擋住了。

（下一步）但是第二個人拿到的不是 409 庫存不足，而是一個例外，客人看到的是 500 伺服器錯誤。這不符合規格。

（下一步）測試抓到了，因為 AC-05 要的是「一人得到庫存不足」，不只是「沒有超賣」。驗收條件寫得越精確，測試就越能分辨「差不多對」和「對」。
-->

---

# 想一想

<Poll question="AI 提議「把條件式 UPDATE 改成先查再扣，比較好讀」，你怎麼回？" options="好，好讀比較重要|請它先讀 ADR-002，再跑 AC-05 的整合測試|直接刪掉 ADR|改成悲觀鎖試試看" answer="2" />

<!--
想一想：AI 提議把條件式 UPDATE 改成先查再扣，說比較好讀。你怎麼回？

答案是第二個：請它先讀 ADR-002，再跑 AC-05 的整合測試。

ADR 說明了為什麼不選它，測試證明了它的後果。你可以在 CLAUDE.md 寫一句：改動跟 ADR 衝突時，先回報。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="防超賣" rows="customer,兩人同時結帳=server,同時的請求|no,先看再改被插隊=no,先 SELECT 再 UPDATE 會超賣|ok,看和改一次做完=ok,UPDATE … WHERE stock >= ?|book,記下為什麼這樣決定=doc,ADR：選項、決定、後果|machine,真的搶一次=machine,兩條執行緒的整合測試" />

<v-click>

<div class="mt-4 text-center text-lg">把「為什麼」寫進 ADR，把「怎樣算對」寫進 AC，<b>用真的併發測試證明</b>。</div>

</v-click>

<!--
重點整理。

（下一步）兩人同時結帳，就是同時的請求。

（下一步）先看再改被插隊：先 SELECT 再 UPDATE 會超賣。

（下一步）看和改一次做完：條件式 UPDATE。

（下一步）記下為什麼這樣決定：ADR。

（下一步）真的搶一次：兩條執行緒的整合測試。

（下一步）一句話：把為什麼寫進 ADR，把怎樣算對寫進 AC，用真的併發測試證明。
-->

---
layout: end
---

# 下一集：綠界金流

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡。下一集串綠界金流。金流有一段跟錢有關的計算：檢查碼。我們先用綠界官方的範例寫測試，再寫程式。
-->

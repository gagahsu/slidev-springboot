---
title: 綠界金流
routeAlias: ch12
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    綠界金流
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「銀行來電說『錢收到了』，先對暗號，再對金額」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到第十二集，串綠界金流。

金流有兩個特別的地方：一，有一段跟錢有關的計算，叫檢查碼，算錯一個字元就整個對不上；二，付款結果是綠界從外面打進來的，任何人都可以假裝是綠界。這一集我們先用官方範例寫測試，再讓 Claude Code 實作；然後看付款通知的規格怎麼寫。
-->

---

# 今天要學會的三件事

<v-clicks>

- **金流的流程**：誰呼叫誰、哪一步才算付款成功
- **檢查碼測試先行**：用官方範例當預期值，讓 AI 實作到一模一樣
- **付款通知的規格**：竄改、重送、金額不符、逾時之後才到

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，金流的流程：誰呼叫誰，哪一步才算付款成功。

（下一步）第二，檢查碼測試先行。用綠界官方文件的範例當預期值，讓 Claude Code 實作到一模一樣。

（下一步）第三，付款通知的規格：被竄改、重送、金額不符、逾時取消之後才到，這些情況都要寫清楚。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 銀行打來的電話

<!--
先回到咖啡店。
-->

---

# 故事：「我是銀行，錢收到了」

客人刷卡付款，銀行事後會**打電話**通知店裡：「某某訂單，收到 980 元。」

<v-clicks>

- 某天來了一通電話：「我是銀行，**訂單 CS2612…，收到 1 元**，請出貨。」
- 小艾很聽話：「好的！」→ 訂單改成已付款
- 林店長：「銀行跟我們有**暗號**。對方講不出暗號，就不是銀行。」
- 「暗號對了，還要**對金額**：訂單 980，收到 1 元，不能出貨。」

</v-clicks>

<!--
客人刷卡付款，銀行事後會打電話通知店裡：某某訂單，收到 980 元。

（下一步）某天來了一通電話：我是銀行，訂單某某某，收到 1 元，請出貨。

（下一步）小艾很聽話：好的！訂單改成已付款。

（下一步）林店長說：銀行跟我們有暗號。對方講不出暗號，就不是銀行。

（下一步）暗號對了，還要對金額。訂單 980 元，收到 1 元，不能出貨。
-->

---

# 對應到綠界

<Pairs left="轉角咖啡" right="綠界金流" rows="server,銀行打來的電話=server,綠界的付款通知（ReturnURL）|key,暗號=key,CheckMacValue 檢查碼|what,講不出暗號=no,檢查碼不對：0｜CheckMacValue Error|form,對金額=form,跟付款紀錄比對 TradeAmt|ok,確認後回「收到」=ok,回純文字 1｜OK" />

<!--
對應到綠界金流。

（下一步）銀行打來的電話，是綠界的付款通知：綠界的伺服器 POST 到我們的 ReturnURL。

（下一步）暗號，是 CheckMacValue 檢查碼：把參數照固定規則排好、加上只有我們和綠界知道的 HashKey、HashIV，算一個 SHA256。

（下一步）講不出暗號，就是檢查碼不對，回 0 加 CheckMacValue Error，什麼都不改。

（下一步）對金額，是跟我們自己的付款紀錄比對金額。

（下一步）確認後回收到，是回純文字 1 加 OK。綠界沒收到這個回應，會一直重送。
-->

---

# 想一想

<Poll question="收到一筆「付款成功」的通知，第一件事該做什麼？" options="把訂單改成已付款|驗證檢查碼，確認真的是綠界送來的|回 1｜OK|寄信通知客人" answer="2" />

<!--
想一想：收到一筆付款成功的通知，第一件事該做什麼？

答案是驗證檢查碼。在確認是綠界之前，通知裡的任何資料都不能信，包括金額和訂單編號。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 檢查碼：測試先行

<!--
先處理暗號：檢查碼。
-->

---

# 為什麼檢查碼要測試先行

<v-clicks>

- 規則很瑣碎：排序、加 HashKey/HashIV、URL encode、轉小寫、SHA256、轉大寫
- **錯一個字元，整串都不一樣**：沒有「差不多對」
- 綠界文件有**官方範例**：輸入、金鑰、預期結果都給了 → 天生的測試資料
- 規格直接寫進 AC：**AC-01 官方檢查碼範例 → `6C51C9E6…5685B840`**

</v-clicks>

<!--
為什麼檢查碼特別適合測試先行？

（下一步）規則很瑣碎：參數排序、前後加 HashKey 和 HashIV、URL encode、轉小寫、SHA256、再轉大寫。

（下一步）錯一個字元，整串都不一樣。沒有差不多對這回事。

（下一步）綠界的文件有官方範例，輸入、金鑰、預期結果都給了。這是天生的測試資料。

（下一步）所以我們的規格直接把它寫成 AC-01：官方範例，要算出這一串。測試的預期值不是我們自己算的，是綠界給的。
-->

---

# 實驗：讓 Claude Code 從零實作

把 `compute()` 換成 `throw new UnsupportedOperationException("TODO")`，刪掉測試：

```text
實作 api 的 EcpayCheckMac.compute（specs/005-ecpay R2、AC-01）。
先寫測試、看到紅燈，再實作。

綠界文件「檢查碼機制」的官方範例（我從文件貼過來的）：
HashKey=pwFHCqoQZGmho4w6，HashIV=EkRm7iFT261dpevs
參數：TradeDesc=促銷方案, PaymentType=aio, MerchantTradeDate=2023/03/12 15:30:23, …
預期結果就是 AC-01 的值。
```

<v-click>

<div class="mt-2 text-sm p-2 bg-yellow-50 border-l-4 border-yellow-400">範例資料<b>從官方文件貼給它</b>，不要讓它憑記憶。這組 HashKey / HashIV 是綠界公開的<b>測試</b>金鑰，正式的金鑰只放環境變數（R8）。</div>

</v-click>

<!--
我們做個實驗：把檢查碼的計算方法換成「還沒實作」，測試也刪掉，請 Claude Code 從零開始。

提示詞：實作檢查碼，對應規格 R2 和 AC-01，先寫測試、看到紅燈，再實作。然後我把官方文件的範例貼給它：金鑰、參數。預期結果就是 AC-01 的值。

（下一步）注意兩件事。第一，範例資料要從官方文件貼給它，不要讓它憑記憶。AI 記得的版本可能是舊的，也可能記錯。第二，這組 HashKey、HashIV 是綠界公開的測試金鑰，可以寫在測試裡；正式的金鑰只能放環境變數，這是規格 R8。
-->

---

# 結果（實錄）

<v-clicks>

- **紅燈**：寫了 2 個測試；「第一次跑兩個都失敗，原因是原本的 `UnsupportedOperationException`，就是預期中的紅燈。」
- 第 2 個測試是它自己想的：「參數裡多一個 `CheckMacValue`，結果要一樣。這是因為 `verify()` 會拿帶著 `CheckMacValue` 的通知參數直接呼叫 `compute`」
- **綠燈**：「Java 的 `URLEncoder` 會把 `!`、`(`、`)` 編碼，綠界那邊（.NET）不會，所以要再換回原字元」→ AC-01 一模一樣，54 個測試全過
- 還發現：「class 開頭的註解原本指到不存在的 `specs/SHOP-SPEC.md §8.7`」

</v-clicks>

<!--
結果是這樣。

（下一步）紅燈：它寫了 2 個測試，第一次跑都失敗，原因是還沒實作。它特別說明這是預期中的紅燈。

（下一步）第 2 個測試是它自己想的，而且想得很好：參數裡如果已經有 CheckMacValue，算出來要一樣。因為驗證通知的時候，會把整包參數，包括對方帶來的 CheckMacValue，丟進來算。這種邊界情況，人很容易漏。

（下一步）綠燈：關鍵在 URL encode。Java 和 .NET 對幾個符號的處理不一樣，它把 Java 多編碼的驚嘆號和括號換回來。算出的值跟官方範例一模一樣，全部 54 個測試通過。

（下一步）它還發現：類別開頭的註解指到一份工作區裡不存在的文件。舊的註解是很常見的「過期的規格」，AI 讀到會被誤導。
-->

---

# 測試長這樣

```java {all|3-7|9-13|all}
class EcpayCheckMacTest {
    // 綠界官方文件「檢查碼機制」的範例：算出來要跟官方的結果一模一樣
    @Test
    void computeMatchesOfficialExample() {
        assertEquals("6C51C9E6888DE861FD62FB1DD17029FC742634498FD813DC43D4243B5685B840",
                EcpayCheckMac.compute(officialExample(), HASH_KEY, HASH_IV));
    }

    @Test
    void verifyAcceptsCorrectValueAndRejectsTampering() {
        Map<String, String> p = officialExample();
        p.put("CheckMacValue", EcpayCheckMac.compute(p, HASH_KEY, HASH_IV));
        assertTrue(EcpayCheckMac.verify(p, HASH_KEY, HASH_IV));
        p.put("TotalAmount", "1");                        // 竄改金額
        assertFalse(EcpayCheckMac.verify(p, HASH_KEY, HASH_IV));
    }
}
```

<!--
這是參考專案裡的測試，兩個。

（下一步）第一個：官方範例，算出來要一模一樣。預期值是綠界給的那串十六進位。

（下一步）第二個：先算出正確的檢查碼，驗證要通過；然後把金額竄改成 1 元，驗證要失敗。這就是故事裡「講不出暗號」的情況。

金流這種第三方規則，最好的測試資料永遠是對方官方的範例。拿到範例，先寫成測試，再寫程式。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 付款通知的規格

<!--
暗號解決了。再來是收到通知之後怎麼處理。
-->

---

# 流程：哪一步才算付款成功

<Flow nodes="前端:結帳頁|後端:Spring Boot|綠界:付款頁" steps="1>2:POST …/payments/ecpay|2>1:{ action, fields }|1>3:表單 POST，客人刷卡|3>2:通知 ReturnURL（驗證後改 PAID）|2>3:1｜OK|3>1:客人回到結果頁（不改訂單）" />

<v-click>

<div class="mt-2 text-sm">規格：「前端結果頁只看自己後端的<b>訂單</b>狀態。」客人瀏覽器帶回來的參數<b>可以被改</b>，只有伺服器對伺服器的通知算數。</div>

</v-click>

<!--
流程是這樣。

（下一步）客人在訂單頁按前往付款，前端呼叫後端，後端新增一筆付款紀錄。

（下一步）後端回傳綠界要的表單欄位，包括檢查碼。

（下一步）前端用一個隱藏表單送到綠界的付款頁，客人刷卡。

（下一步）付款完成，綠界的伺服器直接通知我們的後端。這一步，驗證過檢查碼和金額，才把訂單改成已付款。

（下一步）後端回 1 OK。

（下一步）客人的瀏覽器也會回到我們的結果頁，但這一步不改訂單。

（下一步）規格寫得很清楚：前端結果頁只看自己後端的訂單狀態。客人瀏覽器帶回來的參數可以被改，只有伺服器對伺服器的通知算數。第 5 集那個「新增查付款 API」的實驗，Claude Code 就是引用這一句停下來的。
-->

---

# 通知的處理順序（R3）

<v-clicks>

1. 驗證檢查碼 → 不對：`0|CheckMacValue Error`，**什麼都不改**（AC-03）
2. 找付款紀錄 → 已處理過：直接 `1|OK`，**不重複處理**（AC-04）
3. 核對金額 → 不同：`0|Amount Error`（AC-05）
4. 模擬通知（`SimulatePaid=1`）→ 只記錄，不改訂單（AC-06）
5. `RtnCode = 1` 才算成功 → 付款與訂單**同一個交易**改成 `PAID`（AC-02、R4）
6. 訂單已經逾時取消，付款才到 → 付款 `PAID`、訂單**維持 `CANCELLED`**，人工處理（AC-08）

</v-clicks>

<!--
通知的處理順序，規格 R3 寫成六步，每一步都對到驗收條件。

（下一步）第一，驗證檢查碼。不對就回錯誤，什麼都不改。

（下一步）第二，找付款紀錄。已經處理過的，直接回 1 OK，不重複處理。綠界會重送，同一筆通知可能來好幾次。

（下一步）第三，核對金額。檢查碼對、金額不對，也不行。

（下一步）第四，綠界後台可以送模擬通知，只記錄，不改訂單。

（下一步）第五，RtnCode 等於 1 才算成功。付款紀錄和訂單在同一個交易裡改成已付款，上上集學的交易。

（下一步）第六，上一集 ADR 的後果：訂單已經逾時取消，付款才到。付款記為已付款，訂單維持已取消，交給人工處理。不自動把訂單救回來，因為庫存可能已經被別人買走了。

順序很重要。「先驗證，再做任何事」是安全的基本原則，專案原則第 4 條也寫了。
-->

---

# 每一步一個測試

```java
@DisplayName("AC-03 通知被竄改（改了金額沒重算檢查碼）：拒絕，什麼都不改")
void tamperedIsRejected() {
    Map<String, String> p = notify("980", "1", "0");
    p.put("TradeAmt", "1");
    assertEquals("0|CheckMacValue Error", paymentService.handleNotify(p));
    assertEquals(Payment.PENDING, payment.getStatus());
    assertEquals(OrderStatus.PENDING_PAYMENT, order.getStatus());
    verify(paymentRepository, never()).findByMerchantTradeNo("CS2612141530001234");  // 連查都沒查
}
```

<v-click>

<div class="mt-2 text-sm"><code>PaymentNotifyTest</code> 有 AC-02～AC-10 共 9 個測試。真的刷卡（綠界測試環境的付款頁）要<b>手動</b>：測試卡號在規格裡，結果記在驗收紀錄。</div>

</v-click>

<!--
每一步一個測試。這是 AC-03：通知被竄改，改了金額但沒重算檢查碼。

預期回 0 CheckMacValue Error；付款紀錄還是待付款；訂單還是待付款。最後一行特別有意思：連付款紀錄都沒有去查。這驗證了「先驗證，再做任何事」的順序：檢查碼不對，就不碰資料庫。

（下一步）付款通知的測試總共有 9 個，對到 AC-02 到 AC-10。

但是，真的刷卡，也就是在綠界測試環境的付款頁輸入測試卡號，沒辦法自動化，要手動做。測試卡號寫在規格裡，結果記在驗收紀錄。驗收指令會把這種 AC 標成需要手動。
-->

---

# 想一想

<Poll question="綠界重送了同一筆付款成功通知，正確的處理是？" options="再把訂單改成已付款一次|回錯誤，叫綠界不要再送|發現已經處理過，直接回 1｜OK，不重複處理|建立一張新訂單" answer="3" />

<!--
想一想：綠界重送了同一筆付款成功的通知，正確的處理是？

答案是第三個：發現已經處理過，直接回 1 OK，不重複處理。

如果回錯誤，綠界會一直重送。如果再處理一次，萬一訂單已經出貨了，又被改回已付款，就亂了。這就是 AC-04。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="綠界金流" rows="server,銀行打來的電話=server,伺服器對伺服器的通知|key,先對暗號=key,先驗 CheckMacValue|form,再對金額=form,再核對付款紀錄的金額|paper,官方的暗號範例=doc,官方範例當 AC 與測試資料|ok,同一通電話不處理兩次=ok,重送直接回 1｜OK" />

<v-click>

<div class="mt-4 text-center text-lg">第三方的規則，<b>用對方的官方範例寫測試</b>；外面送來的資料，<b>先驗證再做事</b>。</div>

</v-click>

<!--
重點整理。

（下一步）銀行打來的電話：伺服器對伺服器的通知。

（下一步）先對暗號：先驗檢查碼。

（下一步）再對金額：核對付款紀錄的金額。

（下一步）官方的暗號範例：官方範例當驗收條件和測試資料。

（下一步）同一通電話不處理兩次：重送直接回 1 OK。

（下一步）一句話：第三方的規則，用對方的官方範例寫測試；外面送來的資料，先驗證再做事。
-->

---
layout: end
---

# 下一集：安全性

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡。下一集講安全性：Spring Security 和 JWT 的規格怎麼寫成測試，還有怎麼請一個 AI 安全審查員，審 AI 寫的程式。
-->

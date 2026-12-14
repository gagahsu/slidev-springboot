---
title: 加映：換成 Spring Boot
routeAlias: ch09
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD 規格驅動開發入門 · 加映
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    同一份規格，換成 Spring Boot
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「食譜不變，換一台咖啡機」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到加映篇。

這一集做一個實驗：把第 7 集定稿的訂位規格，一個字都不改，交給另一個 AI 工具 Claude Code，用另一種技術 Spring Boot 再做一次。我們會看到三件事：規格裡哪些可以直接沿用、哪些要換；AI 照規格做和不照規格做，結果差在哪裡；還有，這次實驗讓我們發現了自己規格裡的一個漏洞。

這一集也是進階課 B 線的入口。如果你在公司寫 Java，這一集會讓你知道 B 線大概在做什麼。
-->

---

# 今天要看的三件事

<v-clicks>

- **規格不綁技術**：哪些檔案原封不動，哪些要換
- **有規格 vs 沒規格**：同一個需求，交給同一個 AI，兩種結果（實錄）
- **AI 幫你找到規格的漏洞**：它停下來問的那一題

</v-clicks>

<!--
今天要看三件事。

（下一步）第一，規格不綁技術。哪些檔案可以原封不動，哪些要換。

（下一步）第二，有規格和沒規格。同一個需求、同一個 AI，兩種結果。這一集所有 AI 的回覆，都是真的跑出來的。

（下一步）第三，AI 幫我們找到了規格的漏洞。它在第一個任務就停下來問了一個問題，那個問題我們寫規格的時候完全沒想到。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 換一台咖啡機

<!--
先講故事。
-->

---

# 故事：新來的咖啡機

轉角咖啡換了一台新的義式咖啡機，按鈕、操作方式都跟舊的不一樣；新來的工讀生也只會用新機器。

<v-clicks>

- 林店長拿出同一份**工作說明書**：拿鐵要多大杯、奶泡多厚、做錯了要跟客人說什麼
- 說明書**不用改**：它寫的是「做出什麼」，不是「按哪個按鈕」
- 要換的是**機器操作說明**：新機器的按鈕在哪、怎麼清洗
- 試喝的標準也一樣：同一張**驗收清單**，換成新機器來跑

</v-clicks>

<!--
轉角咖啡換了一台新的義式咖啡機，按鈕、操作方式都跟舊的不一樣。新來的工讀生也只會用新機器。

（下一步）林店長拿出同一份工作說明書：拿鐵要多大杯、奶泡多厚、做錯了要跟客人說什麼。

（下一步）說明書不用改，因為它寫的是「做出什麼」，不是「按哪個按鈕」。

（下一步）要換的是機器的操作說明：新機器的按鈕在哪、怎麼清洗。

（下一步）試喝的標準也一樣：同一張驗收清單，用新機器來跑。
-->

---

# 對應到 SDD

<Pairs left="轉角咖啡" right="SDD" rows="form,工作說明書=doc,spec.md：一個字都不改|machine,新的咖啡機=code,技術：Next.js → Spring Boot|paper,機器操作說明=doc,plan.md、tasks.md：重寫|teacher,新來的工讀生=you,AI 工具：opencode → Claude Code|ok,同一張驗收清單=ok,驗收條件 AC-01～AC-14" />

<!--
對應到 SDD。

（下一步）工作說明書，就是 spec.md，一個字都不改。

（下一步）新的咖啡機，是技術：從 Next.js 換成 Spring Boot。

（下一步）機器操作說明，是 plan.md 和 tasks.md，要重寫，因為檔案結構、測試工具都不一樣了。

（下一步）新來的工讀生，是 AI 工具：從 opencode 換成 Claude Code。

（下一步）同一張驗收清單，就是 AC-01 到 AC-14。
-->

---

# 想一想

<Poll question="從 Next.js 換成 Spring Boot，下面哪一份最不需要改？" options="spec.md（做什麼、怎樣算做對）|plan.md（用什麼技術、檔案放哪）|tasks.md（工作清單）|測試程式" answer="1" />

<!--
想一想：從 Next.js 換成 Spring Boot，哪一份最不需要改？

答案是 spec.md。它只寫做什麼、怎樣算做對，沒有寫任何技術。plan 寫的是技術，一定要改；tasks 是照 plan 拆的，也要重拆；測試程式換了語言，要重寫，但測的內容一樣，都是那 14 條驗收條件。

這也是第 3 集一直強調「規格不寫技術」的原因。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 哪些不變、哪些換

<!--
來看實際的檔案。
-->

---

# 檔案對照

| 檔案 | Next.js 版 | Spring Boot 版 |
| ---- | ---- | ---- |
| `spec.md` | v1.1 | **同一份，複製過來** |
| `plan.md` | Next.js、SQLite、Vitest | Spring Boot 4.1、H2、Bean Validation、JUnit |
| `tasks.md` | T1～T11（含畫面） | T1～T3（只做 API） |
| 給 AI 的店規 | `AGENTS.md` | `CLAUDE.md`（內容幾乎一樣） |
| AI 工具 | opencode + Groq | Claude Code |

<!--
檔案對照。

spec.md 同一份，直接複製過來。

plan.md 重寫：Spring Boot 4.1、H2 資料庫、Bean Validation 做欄位檢查、JUnit 寫測試。

tasks.md 重拆。這次只做後端 API，所以只有三個任務。畫面在進階課會用 Angular 做。

給 AI 的店規，opencode 讀 AGENTS.md，Claude Code 讀 CLAUDE.md。內容幾乎一樣：先找規格、不清楚就問、一次一個任務、先寫測試。

AI 工具換成 Claude Code，它需要付費方案，這是進階課用的工具。
-->

---

# Spring Boot 版的 plan.md（節錄）

```markdown {all|1-2|4-7|9-12|all}
> 對應規格：spec.md（v1.1，跟 Next.js 版是同一份）。
> 這一版只做後端 API（spec §6、§7）；畫面不在這個專案。

| 欄位檢查 | Bean Validation（@NotBlank、@Pattern…）+ 日期規則自己寫 |
| 測試     | JUnit 5 + MockMvc |
- 「今天」從 Clock 取得，時區 Asia/Taipei；
  測試用 Clock.fixed 把今天固定在 2026-12-15

- 400 的 fields 要列出所有錯的欄位，訊息跟 spec §7 一字不差。
- 人數不是整數（2.5）也要回 fields.people，
  不能變成 JSON 解析錯誤的 500 或另一種格式。
```

<!--
這是 Spring Boot 版 plan.md 的節錄。

（下一步）開頭兩行：對應的規格是同一份；這一版只做後端。

（下一步）技術選擇：欄位檢查用 Bean Validation，就是在欄位上加註解，例如不能空白、要符合某個格式；日期規則跟今天有關，註解做不到，要自己寫。「今天」從一個叫 Clock 的物件取得，測試時把它固定，這樣測試不會因為日期不同而時好時壞。這跟 Next.js 版把 today 當參數傳進去是同一個想法。

（下一步）兩個特別提醒：所有錯的欄位都要列出來；人數 2.5 要回正確的訊息。第二點是 Spring Boot 特有的陷阱：人數如果宣告成整數，2.5 在讀 JSON 的時候就失敗了，根本走不到欄位檢查。這種「換了技術才會出現的坑」，就是 plan 要寫的東西。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 交給 Claude Code（實錄）

<!--
接下來，交給 Claude Code。每個任務都開一個新對話，提示詞都一樣：做 tasks.md 的下一個任務，先寫測試，看到紅燈再實作。
-->

---

# T1：它沒有動手

> T1 我還沒動工。照 CLAUDE.md 的規定，規格沒寫的部分要先問，而 T1 剛好卡在一個缺口上。
> **缺的是 `data.sql` 那 12 筆品項的內容。** 規格只寫了……共 12 筆……「季節水果塔」暫停供應……

<v-clicks>

- 它擬了一份 12 筆的草稿菜單，請我們確認；另外問了兩件事（回傳哪幾個欄位、沒有說明時回 `null` 嗎）
- 「目前沒有改任何檔案，也還沒跑過任何測試」
- **真的是規格的漏洞**：Next.js 版的菜單寫在程式裡，規格從頭到尾沒列出來

</v-clicks>

<!--
第一個任務：菜單 API。結果它沒有動手。

它說：照 CLAUDE.md 的規定，規格沒寫的部分要先問。缺的是那 12 筆品項的內容。規格只寫了共 12 筆、季節水果塔暫停供應、還有拿鐵這一個例子，另外 10 筆的品名、價格都沒寫。

（下一步）它擬了一份 12 筆的草稿菜單請我們確認，另外問了兩件事：回傳哪幾個欄位、沒有說明的時候回不回 null。

（下一步）它也清楚說了：目前沒有改任何檔案。

（下一步）而這真的是我們規格的漏洞。Next.js 版的菜單，是寫在建資料表的程式裡的，規格從頭到尾沒有列出來。我們寫的時候覺得理所當然，換一個人、換一台機器，就卡住了。

我們把店裡真正的菜單貼給它，它才開始做。
-->

---

# T2、T3：先紅燈，再綠燈

<v-clicks>

- **T2 訂位規則**：先放只有方法、沒有規則的空殼 → 52 個測試，**37 個失敗**；實作後 52 個全過
- **T3 訂位 API**：先寫 10 個 API 測試 → 全部 404 失敗；實作後 62 個全過
- **T1 菜單**（拿到菜單之後）：4 個測試先失敗 → 最後 **66 個全過**
- 我們自己再驗一次：啟動程式，用 curl 打 API

</v-clicks>

<v-click>

```json
{"message":"資料格式不正確","fields":{"phone":"手機格式不正確","reserveDate":"週一公休，請選擇其他日期",
 "reserveTime":"請選擇營業時段","people":"一次最多預約 8 位"}}
```

</v-click>

<!--
第二、第三個任務。

（下一步）T2 訂位規則：它先寫測試，再放一個只有方法、沒有規則的空殼。52 個測試，37 個失敗，這就是紅燈。剩下 15 個是「正確的輸入應該通過」，本來就會過。實作後 52 個全過。

（下一步）T3 訂位 API：先寫 10 個測試，全部失敗，因為 API 還不存在，回 404。實作後 62 個全過。

（下一步）T1 菜單，拿到菜單之後：4 個測試先失敗，最後 66 個全過。

（下一步）測試全過，我們還是自己再驗一次：把程式啟動起來，用 curl 打 API。

（下一步）這是一次送了四個錯誤欄位的結果：手機、日期是週一、時段、人數，四個錯誤一起列出來，訊息跟規格一字不差。這就是 AC-11 和 AC-14。
-->

---

# 它寫的程式：訊息照抄規格

```java {all|3-4|6-9|11-13|all}
public record ReservationRequest(
        ...
        @Pattern(regexp = "09\\d{8}", message = ReservationRequest.PHONE_INVALID)
        String phone,
        ...
        @Digits(integer = Integer.MAX_VALUE, fraction = 0, message = ReservationRequest.PEOPLE_NOT_INTEGER)
        @DecimalMin(value = "1", message = ReservationRequest.PEOPLE_NOT_INTEGER)
        @DecimalMax(value = "8", message = ReservationRequest.PEOPLE_TOO_MANY)
        BigDecimal people, ...) {

    // 錯誤訊息：跟 spec §7 一字不差。
    public static final String PHONE_INVALID = "手機格式不正確";
    public static final String PEOPLE_NOT_INTEGER = "人數請填 1～8 的整數";
```

<!--
看一段它寫的程式。這是訂位的請求，Java 的 record，欄位上掛著 Bean Validation 的註解。

（下一步）手機：符合 09 開頭加 8 個數字，不符合就用「手機格式不正確」。

（下一步）人數：它用 BigDecimal，也就是可以有小數的數字型別。為什麼？plan 裡寫了 2.5 要回正確的訊息。用 BigDecimal，2.5 才讀得進來，再由這三個註解判斷：不是整數、小於 1、大於 8。

（下一步）錯誤訊息都集中在下面，註解寫著「跟 spec §7 一字不差」。

這段程式本身不是重點，重點是：每一個判斷、每一句訊息，都能在規格裡找到出處。
-->

---

# 沒有規格的那一次（實錄）

同樣的空專案，只說：「幫我做咖啡店的線上訂位 API：客人填姓名、手機、日期、時段、人數、備註，送出後存起來。也做一支看菜單的 API。要有測試。」

<v-click>

| | 照規格 | 沒有規格（它自己決定） |
| ---- | ---- | ---- |
| 時段 | 10:00～19:30，每 30 分鐘 | 10:00～17:00，每小時 |
| 人數 | 1～8 位 | 1～10 位 |
| 可預約 | 今天起 30 天，週一公休 | 今天起 60 天，沒有公休 |
| 欄位名稱 | `reserveDate`、`people` | `date`、`partySize` |
| 菜單 | 店裡的 12 筆 | 7 筆，「品項和價格是我隨便編的」 |

</v-click>

<!--
對照組：同樣的空專案，沒有規格，只說「幫我做咖啡店的線上訂位 API」，列出欄位，要有測試。

（下一步）它也做完了，22 個測試全過。但是：時段變成 10 點到 5 點、每小時一個；人數 1 到 10 位；可以訂 60 天，沒有週一公休；欄位名稱叫 date、partySize，前端如果照我們的規格送 reserveDate，就對不上；菜單 7 筆，它自己說「品項和價格是我隨便編的」。

每一項它都做得很合理，只是跟店長要的不一樣。
-->

---

# 它其實很誠實

沒有規格的那一次，它最後列了一張表：

> **需要你確認的訂位規則**：這幾條是我自己訂的，你沒有指定，可以照店裡實際情況調整……

<v-clicks>

- 好的 AI 會**說出它猜了什麼**；但你還是要一條一條回答
- 規格就是**事先回答好**：T1 只卡在一題（菜單），沒規格要確認五條規則
- 而且回答寫在檔案裡：下一個對話、下一個同事、下一台機器都看得到

</v-clicks>

<!--
公平地說，沒有規格的那一次，它最後列了一張表，標題是「需要你確認的訂位規則」：這幾條是我自己訂的，你沒有指定，可以照實際情況調整。

（下一步）好的 AI 會說出它猜了什麼。但你還是要一條一條回答。

（下一步）規格，就是把這些答案事先寫好。有規格的那次，T1 只卡在菜單這一題；沒規格的那次，要確認五條規則，而且程式已經照它猜的寫好了，改起來比較麻煩。

（下一步）更重要的是，答案寫在檔案裡。下一個對話、下一個同事、甚至下一台機器，都看得到。這一集就是證明：我們把同一份答案交給了另一種技術。
-->

---

# 想一想

<Poll question="T1 時 AI 停下來問「12 筆菜單是什麼」。最好的處理方式？" options="叫它自己編就好|回答它，並把菜單補進 spec.md（升版），讓下次不用再問|換一個不會問問題的 AI|把 AC-01 刪掉" answer="2" />

<!--
想一想：T1 時 AI 停下來問菜單是什麼，最好的處理方式？

答案是回答它，並且把菜單補進規格，走第 7 集的升版流程。

這次實驗我們只先回答了它，規格還沒改。這就是這一集的課後練習：把菜單寫進 spec.md，升成 v1.2，再加上 AI 在 T2、T3 問的那幾題，例如人數沒填要顯示哪一句。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 4
# B 線：再大一點

<!--
最後，介紹進階課的 B 線。
-->

---

# 從訂位，長成線上商店

<v-clicks>

- **規模**：1 份規格 → 6 份規格（會員、商品、購物車、訂單、綠界付款、後台）+ API 契約
- **團隊**：林店長、後端阿哲、前端小芸 + AI，大家共用同一份規格
- **Claude Code**：plan mode、自訂指令、子代理、hooks、權限
- **企業級的坑**：交易、超賣、金流驗證、安全審查
- 每一段 AI 的輸出，跟這一集一樣都是**實際跑出來的**

</v-clicks>

<v-click>

<div class="mt-3 text-center"><Link to="sdd-spring/ch01">前往進階課：SDD × Claude Code →</Link></div>

</v-click>

<!--
進階課 B 線，就是把今天這個實驗放大。

（下一步）規模：從一份規格，長成六份：會員、商品、購物車、訂單、綠界付款、後台，再加上一份前後端共用的 API 契約。

（下一步）團隊：林店長、後端的阿哲、前端的小芸，加上 AI，大家共用同一份規格。

（下一步）Claude Code 的完整用法：plan mode、自訂指令、子代理、hooks、權限。

（下一步）企業級的坑：交易、兩個人搶最後一包豆子的超賣、金流的檢查碼、安全審查。

（下一步）而且跟這一集一樣，課程裡每一段 AI 的輸出，都是實際跑出來的，包括它犯的錯。

（下一步）點這裡可以直接前往進階課的第一集。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="SDD" rows="form,說明書不用改=doc,spec.md 不寫技術，換技術直接沿用|paper,換機器操作說明=doc,plan.md、tasks.md 照新技術重寫|what,工讀生問了一題=ok,AI 停下來問，是在幫你找規格的漏洞|no,沒說明書就自己猜=no,沒規格：做得合理，但不是你要的|ok,同一張驗收清單=ok,同一組 AC，換一種測試工具" />

<v-click>

<div class="mt-4 text-center text-lg">規格寫的是<b>做什麼</b>，所以它能<b>換技術、換工具、換人</b>繼續用。</div>

</v-click>

<!--
重點整理。

（下一步）說明書不用改：spec.md 不寫技術，換技術直接沿用。

（下一步）換機器操作說明：plan 和 tasks 照新技術重寫。

（下一步）工讀生問了一題：AI 停下來問，是在幫你找規格的漏洞。

（下一步）沒說明書就自己猜：沒有規格，它做得很合理，但不是你要的。

（下一步）同一張驗收清單：同一組 AC，換一種測試工具。

（下一步）一句話：規格寫的是做什麼，所以它能換技術、換工具、換人，繼續用。
-->

---

# 下載

<a href="/downloads/sdd/sdd-cafe-spring.zip" download class="inline-block px-4 py-2 rounded bg-purple-100 text-purple-800 font-bold">下載 Spring Boot 版參考解答 sdd-cafe-spring.zip</a>

<div class="mt-4 text-sm">

- 內含：同一份 `spec.md`、Spring Boot 版 `plan.md` / `tasks.md`、`CLAUDE.md`、程式與 66 個測試
- 執行：`./gradlew test`、`./gradlew bootRun`（需要 Java 21）
- `README.md` 列出 AI 提出、規格還沒回答的問題：課後練習就是把它們寫進規格 v1.2

</div>

<!--
這一集的參考解答可以下載。裡面有同一份 spec.md、Spring Boot 版的 plan 和 tasks、CLAUDE.md，還有程式和 66 個測試。

執行需要 Java 21：gradlew test 跑測試，gradlew bootRun 啟動。

README 裡列出了 AI 在這次實驗中提出、但規格還沒回答的問題。課後練習就是把它們寫進規格，升成 v1.2。
-->

---
layout: end
---

# 謝謝收看

<Link to="home">← 返回目錄</Link>

<!--
加映篇就到這裡，謝謝收看。我們進階課見。
-->

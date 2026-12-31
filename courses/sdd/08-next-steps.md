---
title: 收尾與下一步
routeAlias: ch08
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD 規格驅動開發入門
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    收尾與下一步
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「小艾越來越可靠，是因為說明書越來越好」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到最後一集。

上一集我們做完了轉角咖啡的網站，也處理了一次需求變更。這一集不寫新程式，我們把這門課學到的整理起來：常見的失誤、規格怎麼長期維護、換成更強的模型差在哪裡，還有接下來可以往哪裡走。
-->

---

# 今天要整理的三件事

<v-clicks>

- **常見失誤**：做 SDD 最容易踩的五個坑
- **規格維護**：專案越長越大，規格怎麼不過時
- **更強的模型**與**下一步**

</v-clicks>

<!--
今天整理三件事。

（下一步）第一，常見失誤。做 SDD 最容易踩的五個坑。

（下一步）第二，規格維護。專案會越長越大，規格怎麼才不會過時。

（下一步）第三，換更強的模型會怎樣，以及這門課之後，可以往哪裡走。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 三個月後的轉角咖啡

<!--
先看看三個月後的轉角咖啡。
-->

---

# 故事：說明書夾越來越厚

<v-clicks>

- 店裡又多了兩個工讀生，店長的**說明書夾**越來越厚：訂位、外帶、會員集點……
- 有一次店長改了規定，**忘了改說明書**，新來的工讀生照舊版做，又亂了
- 派遣公司推出**資深工讀生**：手更穩、一次記得更多、比較少亂猜，但**比較貴**
- 店長發現：說明書寫得好，**換誰來都做得好**；說明書寫不好，資深的也會做錯

</v-clicks>

<!--
三個月後的轉角咖啡。

（下一步）店裡又多了兩個工讀生，店長的說明書夾越來越厚：訂位、外帶、會員集點，一個功能一份說明書。

（下一步）有一次店長改了規定，嘴巴講了，卻忘了改說明書。新來的工讀生照舊版做，又亂了。

（下一步）這時候派遣公司推出資深工讀生：手更穩、一次記得更多事、比較少亂猜，但是比較貴。

（下一步）店長試了之後發現一件事：說明書寫得好，換誰來都做得好；說明書寫不好，資深的工讀生也一樣會做錯。
-->

---

# 對應到 SDD

<Pairs left="咖啡店" right="SDD" rows="book,一個功能一份說明書=doc,specs/001-…、002-…|no,改了規定忘了改說明書=no,規格漂移：程式和規格對不上|staff,比較貴的資深工讀生=machine,更強的付費模型|paper,好說明書換誰都能用=ok,規格不綁工具、不綁模型" />

<!--
對應到 SDD。

（下一步）一個功能一份說明書，就是 specs 資料夾裡的 001、002，一個功能一個資料夾。

（下一步）改了規定忘了改說明書，有一個名字，叫規格漂移：程式和規格慢慢對不上了。

（下一步）比較貴的資深工讀生，是更強的付費模型。

（下一步）好說明書換誰都能用：規格不綁工具，也不綁模型。
-->

---

# 想一想

<Poll question="換成更強的 AI 模型之後，還需要寫規格嗎？" options="不用了，強的模型不會猜|需要，你沒寫的事，再強的模型也只能猜|只要寫一半|只有免費模型才需要" answer="2" />

<!--
想一想：換成更強的 AI 模型之後，還需要寫規格嗎？

答案是需要。模型再強，也看不到你的腦袋。「一次最多 8 位」「週一公休」這種事，你沒寫，它只能猜。強的模型猜得比較合理，但合理不等於是你要的。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 常見的五個失誤

<!--
來看做 SDD 最常踩的五個坑。
-->

---

# 五個常見失誤

| 失誤 | 症狀 | 對策 |
| --- | --- | --- |
| 規格寫成程式 | 規格裡出現變數名、SQL | 規格只寫做什麼；技術放 plan |
| 決定留在對話裡 | 換新對話就忘了 | 每個決定**寫回規格** |
| 一次交太多 | 改了 10 個檔案，不知道哪裡壞 | 任務拆小，一次一個 |
| 只聽 AI 說「完成」 | 上線才發現壞了 | 照完成條件**自己看一次** |
| 改程式沒改規格 | 規格和程式對不上 | 改功能**先改規格** |

<!--
這是五個最常見的失誤。

第一，規格寫成程式。規格裡開始出現變數名稱、SQL 語法。規格只寫做什麼，技術放到 plan。

第二，決定留在對話裡。跟 AI 討論出一個結論，很開心，但沒寫回規格，換一個新對話就忘了。每個決定都要寫回規格。

第三，一次交太多。一次改了 10 個檔案，壞了不知道是哪裡。任務拆小，一次一個。

第四，只聽 AI 說完成。AI 說完成了就打勾，上線才發現壞了。照完成條件自己看一次。

第五，改程式沒改規格。順手改一下程式，規格沒改，慢慢就對不上了。改功能，永遠先改規格。
-->

---

# 規格怎麼維護

<v-clicks>

- **新功能開新資料夾**：`specs/002-reservation-admin/`，舊的不要亂改
- **規格記版本**：最上面寫「v1.1：加上週一公休」，改什麼一目了然
- **commit 訊息寫編號**：`T6 訂位 API`、`v1.1 週一公休（AC-14）`
- **定期抽查**：請 AI 比對規格和程式，列出對不上的地方

</v-clicks>

<v-click>

```text
請比對 @specs/001-reservation/spec.md 和目前的程式，
列出規格有寫、程式沒做到，或程式有做、規格沒寫的地方。先不要改。
```

</v-click>

<!--
規格要怎麼長期維護？四個習慣。

（下一步）新功能開新資料夾，例如店家查訂位就開 002 開頭的資料夾。已經完成的規格不要亂改，除非是那個功能本身要變。

（下一步）規格記版本。最上面寫 v1.1，加上週一公休。半年後回來看，改過什麼一目了然。

（下一步）commit 訊息寫編號，T6 訂位 API、v1.1 週一公休 AC-14。以後查歷史，就能從程式追到規格。

（下一步）定期抽查。請 AI 比對規格和程式，列出對不上的地方。

（下一步）提示詞長這樣：比對規格和目前的程式，列出規格有寫、程式沒做到，或程式有做、規格沒寫的地方。先不要改。第二種特別重要，那通常是有人改了程式忘了改規格。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 換成更強的模型

<!--
這門課用免費的 Groq 模型。如果換成付費的、更強的模型，會差在哪裡？
-->

---

# 免費模型 vs 更強的模型

| | 免費模型（這門課） | 更強的模型（例如 Claude） |
| --- | --- | --- |
| 費用 | 免費額度內不用錢 | 要訂閱或按用量付費 |
| 一次改很多檔案 | 容易漏改、改錯 | 比較穩 |
| 讀檔、改檔、執行指令 | 偶爾格式出錯、要重試 | 比較少出錯 |
| 不清楚時 | 比較常直接猜 | 比較常先問 |
| 需要的規格 | **要寫清楚** | **一樣要寫清楚** |

<v-click>

換模型：opencode 輸入 `/models` 選別的；或換成 Claude Code 等工具，**AGENTS.md、specs/ 原封不動**。

</v-click>

<!--
免費模型和更強的模型比一比。這是一般使用上的感受，不是精確的測量，你可以自己試試看。

費用：免費模型在額度內不用錢；更強的模型要訂閱或按用量付費。

一次改很多檔案：免費模型比較容易漏改、改錯；強的模型比較穩。這也是我們把任務拆小的原因，拆小了，免費模型也做得好。

讀檔、改檔、執行指令這些工具操作：免費模型偶爾會格式出錯，需要重試；強的模型比較少出錯。

不清楚的時候：免費模型比較常直接猜，強的模型比較常先問你。

最後一行最重要：需要的規格，兩邊一樣要寫清楚。

（下一步）要換模型，在 opencode 輸入斜線 models 選別的就好；或是換成 Claude Code 這類工具。你的 AGENTS.md 和 specs 資料夾，原封不動，都能直接用。Claude Code 讀的是 CLAUDE.md，把 AGENTS.md 複製一份就可以了。
-->

---

# 什麼時候值得換

<v-clicks>

- 專案變大，一個任務**拆到最小還是要改很多檔案**
- 常常卡在「工具呼叫失敗」「改到一半停住」
- 免費額度**不夠用**，常常被限流
- 開始用在**工作上**，出錯的代價比訂閱費還高

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 先用免費模型把 SDD 的流程練熟，再換工具。流程熟了，換到哪裡都一樣快。
</div>

</v-click>

<!--
什麼時候值得換成付費的模型？

（下一步）專案變大，一個任務拆到最小了，還是要改很多檔案。

（下一步）常常卡在工具呼叫失敗，或是改到一半就停住。

（下一步）免費額度不夠用，常常被限流。

（下一步）開始用在工作上，出錯的代價，比訂閱費還高。

（下一步）我的建議是：先用免費模型把 SDD 的流程練熟。免費模型比較會犯錯，反而逼你把規格寫清楚、把任務拆小。流程熟了，換到哪個工具都一樣快。
-->

---

# 工具會換，這四種能力帶得走

| 能力 | 問自己 | 這門課在哪裡練到 |
| --- | --- | --- |
| **分工** | 哪些交給 AI，哪些我自己決定？ | AI 起草，**你拍板**（第 3 集） |
| **描述** | 目標、背景、怎樣算好，講清楚了嗎？ | 規格與驗收條件（第 3 集） |
| **判斷** | 它給的東西對嗎？漏了什麼？ | 審規格、測試（第 4、6 集） |
| **負責** | 每一行我都敢說「這是我交出去的」嗎？ | 逐條驗收（第 7 集） |

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 結果不好時，先看是<b>哪一種沒做到</b>，再決定要不要換模型。
</div>

</v-click>

<p style="font-size:.75rem; color:#6b7280; margin-top:.8rem;">四種能力（Delegation、Description、Discernment、Diligence）出自 Rick Dakan 與 Joseph Feller 的 AI Fluency Framework（CC BY-NC-SA 4.0）；說明與對照為本課程改寫。</p>

<!--
工具每個月都在換，但有四種能力，換到哪裡都帶得走。這是兩位學者 Dakan 和 Feller 整理的，其實你在這門課都已經練過了。

第一，分工。哪些交給 AI，哪些自己決定？第三集說的，AI 起草，你拍板。

第二，描述。目標、背景、怎樣算好，講清楚了嗎？這就是規格和驗收條件。

第三，判斷。它給的東西對嗎？漏了什麼？第四集審規格、第六集寫測試，都是在練這個。

第四，負責。交出去的每一行，你敢說「這是我交出去的」嗎？客人訂不到位，不能說是 AI 寫的。第七集逐條驗收，就是在負責。

（下一步）以後結果不好的時候，先看是這四種裡面哪一種沒做到，再決定要不要換模型。很多時候，問題不在模型，是背景沒給，或是沒有人查。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 4
# 下一步

<!--
最後，接下來可以往哪裡走。
-->

---

# 課後練習：002 店家查訂位

規格的「不做」清單裡有一項：**店家查訂位頁面**。用這門課的流程自己做一次：

<v-clicks>

1. 開 `specs/002-reservation-admin/`，寫 spec.md（選一天，列出當天的訂位，依時段排序）
2. `/review-spec` 審過，回答待釐清（要不要密碼？沒有訂位時顯示什麼？）
3. 寫 plan.md、tasks.md
4. `/next-task` 一次一個，先寫測試
5. `/acceptance` 逐條驗收

</v-clicks>

<!--
先來一個課後練習。還記得規格的不做清單裡有一項：店家查訂位頁面。現在請你用這門課的流程，自己做一次。

（下一步）開一個新資料夾 002 reservation-admin，寫規格：店長選一天，列出當天的訂位，依時段排序。

（下一步）用 review-spec 審過，回答待釐清。例如：這個頁面要不要密碼？沒有訂位的時候顯示什麼？

（下一步）寫計畫和任務。

（下一步）用 next-task 一次做一個，規則一樣先寫測試。

（下一步）最後用 acceptance 逐條驗收。做完這一輪，SDD 就真的是你的了。
-->

---

# 兩條進階路線

<div class="grid grid-cols-2 gap-6">
<div class="p-4 rounded-xl" style="background:#f2fbff; border:2px solid #84d8ff;">

### A 線：Next.js 全端

**一個人加 AI 做出線上商城**

- 商品、購物車、訂單、會員
- 綠界金流、部署上線
- 適合：接案、自由工作者、新創

</div>
<div class="p-4 rounded-xl" style="background:#fffbea; border:2px solid #ffc800;">

### B 線：Spring Boot + Angular

**企業級線上商城的 AI 協作開發**

- 分層架構、交易、安全（JWT）
- 團隊共用規格、CLAUDE.md 與規範
- 適合：在職或想轉職的後端工程師

</div>
</div>

<v-click>

兩條線用的是**同一家轉角咖啡**、同一套 SDD 流程，只是做得更大。想先試試 B 線？看加映篇 <Link to="ch09">第 9 集：同一份規格換成 Spring Boot</Link>。

</v-click>

<!--
這門課之後，有兩條進階路線。

左邊是 A 線，Next.js 全端：一個人加上 AI，做出一個線上商城。商品、購物車、訂單、會員，還有綠界金流和部署上線。適合想接案、自由工作者、或是想自己做產品的人。

右邊是 B 線，Spring Boot 加 Angular：企業級的線上商城。重點是分層架構、交易、安全，還有一個團隊怎麼共用規格、怎麼把團隊規範寫進 AI 工具。適合在職或想轉職的後端工程師。

（下一步）兩條線用的是同一家轉角咖啡，從預約訂位長大成線上商店，用的是同一套 SDD 流程，只是規模更大。想先試試 B 線的感覺，可以看加映篇第 9 集：我們把同一份訂位規格交給 Claude Code，用 Spring Boot 再做一次。
-->

---

# 下載總整理

| 檔案 | 哪一集 |
| --- | --- |
| <a href="/downloads/sdd/AGENTS-template.md" download><code>AGENTS-template.md</code></a> 專案守則範本 | 第 2 集 |
| <a href="/downloads/sdd/spec-template.md" download><code>spec-template.md</code></a> 規格範本 | 第 3 集 |
| <a href="/downloads/sdd/review-checklist.md" download><code>review-checklist.md</code></a> 審規格檢查清單 | 第 4 集 |
| <a href="/downloads/sdd/plan-template.md" download><code>plan-template.md</code></a>、<a href="/downloads/sdd/tasks-template.md" download><code>tasks-template.md</code></a> | 第 5 集 |
| <a href="/downloads/sdd/prompts.md" download><code>prompts.md</code></a> 全部的提示詞 | 第 3～8 集 |
| <a href="/downloads/sdd/sdd-kit.zip" download><code>sdd-kit.zip</code></a> 上面全部打包 | — |
| <a href="/downloads/sdd/sdd-cafe.zip" download><code>sdd-cafe.zip</code></a> 參考解答 | 第 7 集 |

<!--
最後是下載總整理。專案守則範本、規格範本、審規格檢查清單、計畫和任務的範本、全部的提示詞，還有一個全部打包的 sdd-kit.zip，以及第七集的參考解答。

這些範本請你拿去改成自己的版本。用得越久，你的檢查清單和提示詞就會越貼近你自己的工作方式。
-->

---

# 整門課的重點

<Pairs left="轉角咖啡" right="SDD" rows="clerk,手快、記性差、會猜的小艾=machine,AI 模型|paper,工作說明書 + 驗收清單=doc,規格 + 驗收條件|teacher,老店長先看一遍=machine,審規格|form,一張一張工作單=form,任務，一次一個|machine,自動試喝機=code,自動測試|doc,改規定先改說明書=doc,改需求先改規格" />

<!--
最後，用轉角咖啡把整門課串起來。

（下一步）手快、記性差、會猜的小艾，是 AI 模型。

（下一步）工作說明書加上驗收清單，是規格加上驗收條件。

（下一步）老店長先看一遍，是審規格。

（下一步）一張一張的工作單，是任務，一次只做一個。

（下一步）自動試喝機，是自動測試。

（下一步）改規定先改說明書，是改需求先改規格。

八集走下來，你會發現 SDD 沒有什麼神奇的技巧，就是一件事：把腦袋裡的想法寫下來，寫到別人，包括 AI，不用猜。
-->

---
layout: end
---

# 謝謝大家

<Link to="home">← 返回目錄</Link>

<!--
這門課就到這裡，謝謝你一路看完。

AI 寫程式的工具每個月都在變，但「先想清楚、寫下來、再驗收」這件事不會變。祝你跟你的小艾合作愉快，我們進階課見。
-->

---
title: 從一個人到一個團隊
routeAlias: ch01
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    從一個人到一個團隊
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「一個人可以記在腦袋裡，三個人就要寫下來」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到 SDD 進階課。

入門課裡，林店長一個人帶著工讀生小艾，做了一個訂位網頁。這門課，轉角咖啡要開網路商店了：要有會員、購物車、訂單、綠界金流、後台。一個人做不完，所以店裡多了兩位工程師。

這一集我們先看：從一個人變成一個團隊，SDD 要多做哪些事。
-->

---

# 今天要學會的三件事

<v-clicks>

- **團隊多出來的問題**：好幾個人、好幾個 AI 對話，各自在猜
- **團隊版的 SDD 流程**：規格放進 Git，跟程式一起管
- **這門課的專題**：轉角咖啡線上商店的工作區長什麼樣子

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，團隊多出來的問題。一個人用 AI 已經會亂了，三個人、每個人開好幾個 AI 對話，會亂得更快。

（下一步）第二，團隊版的 SDD 流程。最大的差別是：規格不再是你電腦裡的一個檔案，它放進 Git，跟程式一起審、一起改版。

（下一步）第三，帶你逛一遍這門課的專題：轉角咖啡線上商店的工作區。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 轉角咖啡開網路商店

<!--
先回到咖啡店。
-->

---

# 故事：三個人、三個小艾

轉角咖啡要開網路商店。林店長請了兩位工程師：

<div class="grid grid-cols-3 gap-4 mt-4">
<div class="p-3 rounded bg-orange-50 text-center"><Art name="teacher" size="56" /><div class="font-bold mt-1">林店長</div><div class="text-sm">決定要賣什麼、規則是什麼</div></div>
<div class="p-3 rounded bg-green-50 text-center"><Art name="clerk" size="56" /><div class="font-bold mt-1">阿哲</div><div class="text-sm">後端：Spring Boot</div></div>
<div class="p-3 rounded bg-purple-50 text-center"><Art name="staff" size="56" /><div class="font-bold mt-1">小芸</div><div class="text-sm">前端：Angular</div></div>
</div>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
阿哲和小芸<b>各自</b>帶著自己的小艾（AI）。小艾手很快、記性很差，不知道的事會<b>自己猜</b>。
</div>

</v-click>

<!--
轉角咖啡要開網路商店，賣咖啡豆、濾掛包和器材。

林店長是老闆，他決定要賣什麼、規則是什麼，例如滿多少免運。

阿哲負責後端，用 Spring Boot。

小芸負責前端，用 Angular。

（下一步）重點是：阿哲和小芸各自帶著自己的小艾。入門課的老朋友小艾，手很快、記性很差，不知道的事情會自己猜。現在店裡不只一個小艾，而是兩個，而且兩個小艾彼此不認識。
-->

---

# 第一週就出事了

<v-clicks>

- 林店長在 LINE 跟阿哲說：「**滿千免運**，不然運費 80。」
- 阿哲的小艾照做：後端 `999 元 → 運費 80`
- 小芸沒看到那則 LINE，她的小艾猜：「一般電商都是**滿 1,200 免運、運費 60**」
- 客人在購物車看到「再買 201 元免運」，結帳卻變成「免運」

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-red-50 border-l-4 border-red-400 text-gray-700">
沒有人寫錯程式。兩邊都「照著需求做」，只是<b>需求在兩個地方，而且不一樣</b>。
</div>

</v-click>

<!--
第一週就出事了。

（下一步）林店長在 LINE 跟阿哲說：滿千免運，不然運費 80。

（下一步）阿哲把這句話貼給他的小艾，後端就照做了：999 元，運費 80。

（下一步）小芸沒看到那則 LINE。她請她的小艾做購物車頁，小艾不知道運費規則，就猜了一個：一般電商都是滿 1,200 免運、運費 60。

（下一步）結果客人在購物車頁看到「再買 201 元免運」，按下結帳，後端卻說免運。客人一頭霧水。

（下一步）注意，這裡沒有人寫錯程式。兩邊的小艾都很認真地「照著需求做」，問題是需求在兩個地方，而且不一樣：一個在 LINE 裡，一個在小艾的猜測裡。
-->

---

# 對應到 SDD

<Pairs left="轉角咖啡" right="團隊開發" rows="teacher,林店長=you,產品負責人（PO）|clerk,阿哲與小芸=code,後端與前端工程師|machine,各自的小艾=machine,各自的 AI 對話（Claude Code）|paper,LINE 裡的一句話=no,散在聊天、會議、腦袋裡的需求|book,大家都看同一本說明書=doc,放在 Git 裡的規格" />

<!--
對應到團隊開發。

（下一步）林店長，就是產品負責人，英文叫 Product Owner，簡稱 PO。

（下一步）阿哲和小芸，就是後端和前端工程師。

（下一步）各自的小艾，就是每個人各自開的 AI 對話。這門課用的工具是 Claude Code。

（下一步）LINE 裡的一句話，就是散在聊天、會議、每個人腦袋裡的需求。AI 看不到這些。

（下一步）解法是：大家都看同一本說明書。在團隊裡，就是放在 Git 裡的規格。誰的 AI 要做事，都先讀這一份。
-->

---

# 想一想

<Poll question="免運門檻前後端不一樣，最根本的原因是什麼？" options="小芸的 AI 比較笨|需求沒有寫在一個大家（包括 AI）都會讀的地方|後端應該用 Node.js 才不會錯|前端不該顯示免運差額" answer="2" />

<!--
想一想：免運門檻前後端不一樣，最根本的原因是什麼？

答案是第二個：需求沒有寫在一個大家，包括 AI，都會讀的地方。

換一個更聰明的 AI 也沒用。它再聰明，也不可能知道林店長在 LINE 裡跟阿哲說了什麼。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 團隊多出來的問題

<!--
一個人用 SDD，我們在入門課已經做過。團隊多了什麼問題？
-->

---

# 一個人 vs 一個團隊

<v-clicks>

- **好幾個 AI 對話**：每個對話都從零開始，誰交代過什麼，它都不知道
- **規格會改**：店長改了規則，誰知道？哪些程式要跟著改？
- **前後端各一份**：同一條規則寫兩次，就會有兩個版本
- **有人會離開、有人會加入**：新同事、新對話，都要重講一次

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
解法都一樣：<b>寫下來，放在一個地方，大家照它做</b>。差別在「放哪裡」和「誰可以改」。
</div>

</v-click>

<!--
一個人跟一個團隊，差在哪裡？

（下一步）第一，好幾個 AI 對話。阿哲早上開一個對話做購物車，下午開一個做訂單，小芸又開一個做頁面。每個對話都從零開始，上一個對話交代過什麼，它都不知道。

（下一步）第二，規格會改。店長說週一公休、說運費要漲，誰知道？哪些程式要跟著改？

（下一步）第三，前後端各一份。同一條規則，例如運費，後端算一次、前端顯示一次，寫兩次就會有兩個版本。

（下一步）第四，人會流動。有人離職、有新人加入，新人和新的 AI 對話一樣，什麼都要重講一次。

（下一步）解法其實都一樣：寫下來，放在一個地方，大家照它做。團隊版要多想的，是放在哪裡，以及誰可以改。
-->

---

# 團隊版的 SDD 流程

<Flow nodes="規格:做什麼、怎樣算對|審查:PR + AI 審查員|計畫與任務:怎麼做、拆小|實作:一次一個任務|驗收:每條 AC 對到測試" steps="1>2:開 PR|2>1:有漏洞就改|2>3:合併 = 定稿|3>4:/next-task|4>5:/acceptance|5>1:需求改了：升版" />

<!--
這是團隊版的 SDD 流程，跟入門課很像，多了兩件事。

（下一步）寫好規格，不是直接交給 AI，而是開一個 PR，請同事審。

（下一步）有漏洞就回去改規格。這一步我們會先讓 AI 審查員找一輪，再給人看。

（下一步）PR 合併，規格就定稿了。接著寫計畫、拆任務。

（下一步）實作一樣一次一個任務。這門課會做一個叫 next-task 的自訂指令，讓 Claude Code 照固定步驟做。

（下一步）做完了，用 acceptance 指令驗收：每一條驗收條件，有沒有對到一個通過的測試。

（下一步）最後，需求改了，不是在聊天裡改，而是回到規格、升版本，再走一次。
-->

---

# 規格跟程式放在一起

```text {all|2-9|10|11-13|all}
cafe-shop/
├─ specs/
│  ├─ constitution.md        ← 專案原則：比任何規格都優先
│  ├─ README.md              ← 規格怎麼編號、怎麼改版
│  ├─ 001-auth/spec.md
│  ├─ 003-cart/spec.md  plan.md  tasks.md
│  ├─ contracts/openapi.yaml ← 前後端共用的 API 契約
│  ├─ decisions/ADR-001…     ← 重要的技術決定和理由
│  └─ …
├─ CLAUDE.md                 ← 給 Claude Code 的工作守則
├─ .claude/                  ← 團隊共用的指令、檢查、審查員
├─ api/                      ← Spring Boot
└─ web/                      ← Angular
```

<!--
團隊版最重要的一個決定：規格跟程式放在同一個 Git 專案裡。

（下一步）specs 資料夾。最上面是 constitution，專案原則，比任何一份功能規格都優先，例如「金額一律由後端重新計算」。README 寫規格怎麼編號、怎麼改版。每個功能一個資料夾，裡面有 spec、plan、tasks。contracts 是 API 契約，前後端都照它。decisions 記錄重要的技術決定和理由。

（下一步）CLAUDE.md，是給 Claude Code 的工作守則，每次開對話它都會先讀。

（下一步）.claude 資料夾，放團隊共用的自訂指令、自動檢查和 AI 審查員。最下面是後端 api 和前端 web。

（下一步）這樣放的好處是：規格改了，跟程式一樣有 Git 紀錄，一樣要開 PR 審。任何人、任何 AI 對話打開專案，看到的都是同一份。
-->

---

# 商城有哪些功能

| 規格 | 內容 | 這門課在哪一集 |
| ---- | ---- | ---- |
| 001-auth | 註冊、登入、JWT、會員與管理員 | 第 13 集 |
| 002-products | 商品、分類、規格（半磅／一磅） | 第 6～7 集 |
| 003-cart | 購物車、滿千免運、登入後合併 | 第 3～5、8～9、15 集 |
| 004-orders | 下單、扣庫存、30 分鐘未付款自動取消 | 第 10～11 集 |
| 005-ecpay | 綠界付款（測試環境）、付款通知 | 第 12 集 |
| 006-admin | 後台：商品、訂單、報表 | 第 14 集 |

<!--
商城有六份功能規格。

001 是會員：註冊、登入、JWT，分會員和管理員。第 13 集講安全性時會用到。

002 是商品：商品、分類，還有規格，例如同一款豆子有半磅和一磅。

003 是購物車，這門課用得最多：需求訪談、審規格、契約、寫 Service、前後端對不上，都拿它當例子。

004 是訂單：下單扣庫存，30 分鐘沒付款自動取消。第 10、11 集講交易和防超賣。

005 是綠界金流，第 12 集。

006 是後台，第 14 集做前端時會看到。

這些程式都已經寫好、測過了。這門課的重點不是從零打字，而是看 SDD 的每一步怎麼做、AI 在每一步會犯什麼錯。
-->

---

# 這門課的程式都跑過

<v-clicks>

- 後端 `./gradlew test`：**54 個測試**，每條驗收條件至少一個
- 需要資料庫的 `./gradlew integrationTest`：兩個人搶最後一件、交易復原（MySQL 9.7）
- 前端 `npm test`：**10 個測試**
- 投影片裡 AI 的回答，都是用 Claude Code **實際跑出來的**，包括它答錯的地方

</v-clicks>

<!--
先跟你說清楚，這門課的程式都跑過。

（下一步）後端有 54 個測試，每一條驗收條件至少對到一個測試。

（下一步）需要資料庫的整合測試另外跑，例如兩個人同時買最後一件，連真的 MySQL 9.7 驗證過。

（下一步）前端有 10 個測試。

（下一步）還有很重要的一點：投影片裡 Claude Code 的回答，都是實際跑出來的，不是我編的。它答錯的地方我也照實放上來，因為那才是你真的會遇到的情況。
-->

---

# 想一想

<Poll question="團隊版 SDD，規格最好放在哪裡？" options="林店長的筆記本|每個工程師自己電腦裡|跟程式同一個 Git 專案，改規格也要開 PR|AI 的對話紀錄裡" answer="3" />

<!--
想一想：團隊版 SDD，規格最好放在哪裡？

答案是第三個：跟程式同一個 Git 專案，改規格也要開 PR。

放在 AI 的對話紀錄裡最糟：對話一關掉，或者換一個對話，就不見了。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 課程地圖與準備

<!--
最後看一下整門課的地圖，還有你要準備什麼。
-->

---

# 課程地圖

<v-clicks>

- **團隊的 SDD 流程**（1～2）：工作區、Claude Code 上手
- **規格進階**（3～5）：需求訪談、審規格與改版、API 契約先行
- **後端**（6～13）：分層、Flyway、Service 與測試、交易、防超賣、綠界、安全
- **前端**（14～15）：從契約做前端、前後端對不上怎麼辦
- **團隊規範**（16～17）：CLAUDE.md、skills、hooks、權限
- **毛病與成本**（18）：AI 失憶、規格漂移、token 成本，還有作業

</v-clicks>

<!--
課程地圖。

（下一步）第 1、2 集：團隊的 SDD 流程，還有 Claude Code 上手。

（下一步）第 3 到 5 集：規格進階。怎麼跟林店長做需求訪談、怎麼審規格和改版、為什麼 API 契約要先寫。

（下一步）第 6 到 13 集是後端：分層架構、資料表、Service 和測試，然後是最容易出事的交易、防超賣、金流、安全。

（下一步）第 14、15 集是前端：從契約做前端，還有前後端對不上的時候怎麼辦。

（下一步）第 16、17 集，把前面學到的規則，寫進 CLAUDE.md、自訂指令和自動檢查，變成團隊規範。

（下一步）最後一集，講 AI 的老毛病和成本，還有一個作業：自己替商城加一個優惠券功能，從規格寫到驗收。
-->

---

# 跟入門課的差別

| | 入門課 | 這門課 |
| ---- | ---- | ---- |
| 規模 | 一個人、一個訂位頁 | 三個人、一個商城 |
| AI 工具 | opencode + Groq（免費） | Claude Code（付費方案） |
| 技術 | Next.js + SQLite | Spring Boot + Angular + MySQL |
| 規格放哪 | 自己的資料夾 | Git，用 PR 審、有版本 |
| AI 的規矩 | AGENTS.md | CLAUDE.md + skills + hooks + 權限 |

<!--
跟入門課比一下。

規模：從一個人一個訂位頁，變成三個人一個商城。

AI 工具：入門課用免費的 opencode 加 Groq；這門課用 Claude Code，它需要付費方案。原因是商城的程式量大很多，需要能讀整個專案、能自己跑測試的工具。

技術：從 Next.js 加 SQLite，變成企業常用的 Spring Boot、Angular 加 MySQL。

規格放哪：從自己的資料夾，變成放在 Git，用 PR 審、有版本號。

AI 的規矩：入門課只有一份 AGENTS.md；這門課會用到 CLAUDE.md、自訂指令、自動檢查和權限設定。

如果你沒看過入門課也沒關係，SDD 的基本觀念我們會在需要的時候再複習。
-->

---

# 你需要準備

<v-clicks>

- **Claude Code**：Pro、Max、Team、Enterprise 方案，或 API（Console）帳號；免費方案不能用
- **JDK 21**、**Node.js 22 以上**、**Git**
- **MySQL 9.7**：用 Docker 跑最方便
- **IDE**：IntelliJ IDEA 或 VS Code 都可以；Claude Code 在終端機裡跑
- 課程工作區 `cafe-shop.zip`：規格 + 後端 + 前端 + `.claude/`

</v-clicks>

<v-click>

<a href="/downloads/sdd-spring/cafe-shop-sdd.zip" download class="inline-block mt-3 px-4 py-2 rounded bg-purple-100 text-purple-800 font-bold">下載課程工作區 cafe-shop-sdd.zip</a>

</v-click>

<!--
你需要準備這些。

（下一步）Claude Code。它需要 Pro、Max、Team、Enterprise 方案，或者 API 的 Console 帳號。免費方案不能用。下一集會一步一步安裝。

（下一步）JDK 21、Node.js 22 以上，還有 Git。

（下一步）MySQL 9.7。用 Docker 跑最方便，一行指令就好，下一集會給你。

（下一步）IDE 用 IntelliJ IDEA 或 VS Code 都可以。Claude Code 本身是在終端機裡跑的，所以不挑 IDE。

（下一步）最後是課程工作區，裡面有規格、後端、前端，還有 .claude 資料夾。

（下一步）點這個按鈕就能下載。解壓縮之後，我們下一集從這裡開始。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="團隊開發" rows="teacher,林店長說了算=you,PO 同意才改規格|machine,每人一個小艾=machine,每人好幾個 AI 對話|book,同一本說明書=doc,Git 裡的 specs/|form,說明書改版要蓋章=form,改規格也要開 PR|clerk,新人先讀店規=doc,CLAUDE.md 每次都先讀" />

<v-click>

<div class="mt-4 text-center text-lg">一個人可以記在腦袋裡，<b>三個人就要寫下來，放在同一個地方</b>。</div>

</v-click>

<!--
重點整理。

（下一步）林店長說了算，就是 PO 同意才改規格。

（下一步）每人一個小艾，就是每人好幾個 AI 對話，彼此不知道對方被交代了什麼。

（下一步）同一本說明書，就是 Git 裡的 specs 資料夾。

（下一步）說明書改版要蓋章，就是改規格也要開 PR。

（下一步）新人先讀店規，就是 CLAUDE.md：每次開對話，Claude Code 都會先讀。

（下一步）一句話：一個人可以記在腦袋裡，三個人就要寫下來，放在同一個地方。
-->

---
layout: end
---

# 下一集：Claude Code 上手

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡。下一集，我們安裝 Claude Code，打開課程工作區，看它怎麼讀規格、怎麼先提計畫再動手。
-->

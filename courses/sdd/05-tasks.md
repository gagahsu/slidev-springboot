---
title: 規格變任務
routeAlias: ch05
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD 規格驅動開發入門
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    規格變任務
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「大工作拆成小工作單，一次只交一張」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到第五集。

規格定稿了，終於要讓 AI 寫程式了。但我們不會跟它說「照規格把網站做出來」。這一集要把規格先變成計畫，再拆成一張一張的工作單，讓 AI 一次只做一張。
-->

---

# 今天要學會的三件事

<v-clicks>

- **計畫 plan.md**：用什麼技術、檔案放哪裡
- **任務 tasks.md**：拆成小任務，每個都有「怎樣算完成」
- **一次做一個**：做 → 檢查 → commit，再做下一個

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，計畫。規格說要做什麼，計畫說用什麼技術、檔案放在哪裡。

（下一步）第二，任務。把計畫拆成一個一個小任務，每個任務都寫清楚怎樣算完成。

（下一步）第三，一次做一個。做完、檢查、commit，再做下一個。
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

# 故事：整件交代 vs 工作單

<div class="grid grid-cols-2 gap-6">
<div>

**整件交代**

<v-clicks>

- 店長：「照說明書，把線上訂位全部弄好。」
- 小艾一口氣做了三小時
- 做到後面忘了前面，改東改西
- 店長來看：**哪裡壞了？不知道**

</v-clicks>

</div>
<div>

<v-click>

**工作單**

- 店長先寫一張**施工計畫**：用什麼材料、東西放哪
- 再拆成**工作單**，每張一件小事
- 每張寫著「**做完怎麼檢查**」
- 做完一張 → 檢查 → **蓋章存檔** → 下一張

</v-click>

</div>
</div>

<!--
店長第一次是這樣交代的。

（下一步）「照說明書，把線上訂位全部弄好。」

（下一步）小艾很拼，一口氣做了三小時。

（下一步）但事情太多，做到後面忘了前面，這裡改一下、那裡又改一下。

（下一步）店長來看，發現有東西壞了，但三小時改了一大堆，根本不知道是哪一步弄壞的。

（下一步）第二次，店長換個方法。先寫一張施工計畫：用什麼材料、東西放在哪裡。再拆成一張一張的工作單，每張只有一件小事，而且寫著做完怎麼檢查。小艾做完一張，檢查過了，蓋章存檔，再拿下一張。哪一張出問題，一看就知道。
-->

---

# 對應到 SDD

<Pairs left="咖啡店" right="SDD" rows="no,把整件事一次交代=no,叫 AI 一次做完整個網站|doc,施工計畫=doc,plan.md：技術與檔案結構|form,一張一張的工作單=form,tasks.md 的任務|ok,「做完怎麼檢查」=ok,任務的完成條件|card,蓋章存檔=code,打勾 + git commit" />

<!--
對應到 SDD。

（下一步）把整件事一次交代，就是叫 AI 一次把整個網站做完。

（下一步）施工計畫，是 plan.md，寫技術和檔案結構。

（下一步）一張一張的工作單，是 tasks.md 裡的任務。

（下一步）工作單上的「做完怎麼檢查」，是每個任務的完成條件。

（下一步）蓋章存檔，是在 tasks.md 打勾，然後 git commit。
-->

---

# 想一想

<Poll question="為什麼要把工作拆成小任務，一次做一個？" options="因為 AI 一次只能寫一個檔案|出問題時容易知道是哪一步，也比較省額度|因為任務越多看起來越專業|因為規格太短" answer="2" />

<!--
想一想：為什麼要拆成小任務，一次做一個？

答案是第二個。出問題的時候，很容易知道是哪一步造成的；而且每次送給 AI 的內容少，比較省額度，AI 也比較不會忘東忘西。用免費模型的時候，這一點特別重要。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 計畫 plan.md

<!--
先寫施工計畫。
-->

---

# spec 和 plan 的分工

<Pairs left="spec.md" right="plan.md" sign="vs" rows="doc,做什麼、怎樣算做對=code,用什麼技術、怎麼做|customer,寫給店長和客人看=machine,寫給工程師和 AI 看|ok,一次最多 8 位=code,規則寫在 lib/reservation-rules.ts|paper,換技術不用改=doc,換技術就重寫" />

<!--
先分清楚 spec 和 plan。

（下一步）spec 寫做什麼、怎樣算做對；plan 寫用什麼技術、怎麼做。

（下一步）spec 是寫給店長、客人也看得懂的；plan 是寫給工程師和 AI 看的。

（下一步）例如：spec 寫「一次最多 8 位」；plan 寫「這條規則放在 lib 資料夾的 reservation-rules.ts」。

（下一步）哪天要換技術，spec 不用改，plan 重寫就好。
-->

---

# 請 AI 寫計畫

切到 **Plan** 模式：

```text
根據 @specs/001-reservation/spec.md 寫 plan.md：
技術選擇（附理由）、檔案結構、關鍵設計、不做的事。
限制：Next.js + TypeScript，資料庫用 SQLite（better-sqlite3），
測試用 Vitest，不加 ORM、不加 UI 套件。
規格沒寫的功能不要加。
```

<v-clicks>

- **限制**由你給：用什麼、不用什麼，不讓 AI 自己挑一堆套件
- 存成 `specs/001-reservation/plan.md`

</v-clicks>

<!--
一樣先切到 Plan 模式，輸入這段提示詞。

根據規格寫 plan.md，內容要有：技術選擇和理由、檔案結構、關鍵設計、不做的事。

（下一步）最重要的是「限制」這一行，由你給：Next.js 加 TypeScript，資料庫用 SQLite 的 better-sqlite3 套件，測試用 Vitest，不加 ORM、不加 UI 套件。不給限制的話，AI 很喜歡幫你裝一堆套件，每一個都是之後要學、要維護的東西。

（下一步）看過沒問題，切回 Build，請它存成 plan.md。
-->

---

# 計畫的內容（節錄）

<div class="grid grid-cols-2 gap-6">
<div>

```text
app/
  page.tsx            首頁
  components/
    Menu.tsx          菜單
    ReservationForm.tsx 訂位表單
  api/
    products/route.ts      GET
    reservations/route.ts  POST
lib/
  db.ts               建表、範例資料
  products.ts         listProducts()
  reservation-rules.ts 訂位規則
  reservations.ts     存訂位
  today.ts            台灣時間的今天
tests/
  reservation-rules.test.ts
```

</div>
<div>

**關鍵設計**

<v-clicks>

- 訂位規則**只寫一次**：`validateReservation(input, today)`，表單和 API 都呼叫它
- 「今天」**從參數傳進去**，測試才能固定成 2026-12-14
- 資料庫**第一次使用時自動建立**，學員不用先跑 SQL

</v-clicks>

</div>
</div>

<!--
這是計畫的節錄。左邊是檔案結構：app 資料夾放畫面和 API，lib 資料夾放資料庫和規則，tests 放測試。每個檔案後面寫一句它負責什麼。

右邊是關鍵設計，我挑三個最重要的。

（下一步）第一，訂位規則只寫一次，寫成一個叫 validateReservation 的函式。表單送出前呼叫它，API 收到資料也呼叫它。規則改了，兩邊一起生效。

（下一步）第二，「今天」從參數傳進去，不是在函式裡面看時鐘。這樣測試的時候，就可以把今天固定成 2026 年 12 月 14 日，對應上一集講的「驗收條件裡的今天要固定」。

（下一步）第三，資料庫第一次使用時自動建立，不用先跑任何 SQL。
-->

---

# 審計畫：三個問題

<v-clicks>

- 有沒有出現**規格沒寫的功能**？（例如 `admin/` 頁面）
- 有沒有**多加套件**？（例如 Prisma、Tailwind、表單套件）
- 同一條規則，是不是**只寫在一個地方**？

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 有問題就請 AI 改，沒問題就 commit：<code>git commit -m "計畫"</code>
</div>

</v-click>

<!--
計畫也要審，但比規格簡單，問三個問題就好。

（下一步）有沒有出現規格沒寫的功能？例如它多規劃了一個 admin 資料夾，做店家後台。規格說不做，刪掉。

（下一步）有沒有多加套件？例如 Prisma、Tailwind、表單套件。我們給過限制，多了就刪。

（下一步）同一條規則，是不是只寫在一個地方？如果計畫說前端寫一套檢查、後端再寫一套，就請它改成共用。

（下一步）有問題就請 AI 改，沒問題就 commit。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 拆任務 tasks.md

<!--
接下來把計畫拆成工作單。
-->

---

# 好任務的四個條件

<v-clicks>

- **小**：大約改 1～3 個檔案，AI 一次做得完
- **有來源**：標出對應的使用者故事或驗收條件（US-1、AC-04）
- **有完成條件**：一個**任何人都能執行**的檢查，指令、網址或畫面
- **有順序**：先資料、再 API、最後畫面

</v-clicks>

<!--
一個好的任務有四個條件。

（下一步）小。大約改一到三個檔案，AI 一次就做得完。

（下一步）有來源。標出它對應哪一個使用者故事或驗收條件，例如 US-1、AC-04。沒有來源的任務，可能就是規格沒寫的功能。

（下一步）有完成條件。一個任何人都能執行的檢查：打一個指令、開一個網址、看到一個畫面。不能寫「做好」。

（下一步）有順序。先做資料庫，再做 API，最後做畫面。後面的任務依賴前面的。
-->

---

# 轉角咖啡的 8 個任務

| 任務 | 做什麼 | 對應 |
| --- | --- | --- |
| T1 | 裝套件，首頁只顯示店名 | — |
| T2 | 建兩張表，放 12 筆範例品項 | §5 |
| T3 | 菜單 API `GET /api/products` | US-1 |
| T4 | 菜單畫面，依分類分組 | US-1、AC-01 |
| T5 | 訂位規則 `validateReservation`（**先寫測試**） | §7、AC-03～11 |
| T6 | 訂位 API `POST /api/reservations` | US-2、AC-02、12 |
| T7 | 訂位表單 | US-2、US-3、AC-13 |
| T8 | 全部驗收 | §8 |

<!--
這是轉角咖啡拆出來的八個任務。

T1 裝套件，首頁先只顯示店名。T2 建兩張資料表，放 12 筆範例品項。T3 菜單 API。T4 菜單畫面。這四個做完，US-1 看菜單就完成了。

T5 訂位規則，注意括號：先寫測試，下一集會講。T6 訂位 API。T7 訂位表單。T8 全部驗收。

你看，順序是先資料、再 API、再畫面；而且每個任務右邊都對應到規格的某一節。
-->

---

# 一個任務長這樣

```markdown
- [ ] **T3 菜單 API**（US-1）
  - 做：lib/products.ts 的 listProducts()、app/api/products/route.ts。
  - 完成：curl http://localhost:3000/api/products 回 11 筆，
          沒有「季節水果塔」，順序符合 spec §5。
```

<v-clicks>

- `[ ]` 是勾選框，做完改成 `[x]`
- 「做」寫**改哪些檔案**，對照計畫
- 「完成」寫**一個指令**和**預期結果**，跟驗收條件一樣具體

</v-clicks>

<!--
一個任務長這樣。

（下一步）最前面是勾選框，做完改成小寫 x，就打勾了。

（下一步）「做」寫要改哪些檔案，跟計畫的檔案結構對得上。

（下一步）「完成」寫一個指令和預期的結果：用 curl 打菜單 API，要回 11 筆，沒有季節水果塔，順序符合規格。這跟驗收條件一樣具體。curl 是一個在終端機發 HTTP 請求的指令，Windows 和 Mac 都有內建。
-->

---

# 請 AI 拆任務

```text
根據 @specs/001-reservation/spec.md 和 @specs/001-reservation/plan.md 寫 tasks.md：
每個任務改 1～3 個檔案，標出對應的 US / AC，
每個任務都要有一個任何人都能執行的「完成」檢查。
```

<v-click>

拆完用四個條件檢查一遍，**commit**。然後在 `AGENTS.md` 補上：

```markdown
## 規格在哪裡
- specs/001-reservation/spec.md、plan.md、tasks.md

## 指令
- npm run dev：開發伺服器　npm test：跑測試
```

</v-click>

<!--
拆任務也可以請 AI 做，提示詞就是剛剛的四個條件：每個任務改一到三個檔案，標出對應的 US 和 AC，每個任務都要有完成檢查。

（下一步）拆完之後，用四個條件檢查一遍，然後 commit。

這時候也要回去 AGENTS.md，補上兩段：規格在哪裡，還有常用的指令。這樣以後每個新對話，AI 一開工就知道規格放在哪。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 4
# 一次做一個

<!--
任務拆好了，開始讓 AI 動手。
-->

---

# 做一個任務的流程

<Flow nodes="你:店長|AI:小艾|專案:檔案與 Git" steps="1>2:做 T3，只做這一個|2>1:我打算改這兩個檔案…|2>3:實作|2>1:完成檢查：curl 回 11 筆|1>3:確認，打勾，git commit" />

<!--
做一個任務的流程是這樣。

（下一步）你跟 AI 說：做 T3，只做這一個。

（下一步）AI 先說明它打算怎麼做：要改哪兩個檔案、大概怎麼改。這一步讓你在它動手前，有機會喊停。

（下一步）AI 動手實作。

（下一步）做完，AI 照完成條件自己檢查一次，把結果貼給你：curl 回了 11 筆。

（下一步）你確認沒問題，打勾，git commit。然後才開始下一個任務。
-->

---

# 存成 `/next-task` 指令

`.opencode/commands/next-task.md`：

```markdown
---
description: 做 tasks.md 裡下一個還沒打勾的任務
agent: build
---
讀 specs/001-reservation/tasks.md（以及 spec.md、plan.md），
找出第一個還沒打勾的任務，只做這一個。
1. 先用三句話說明你打算改哪些檔案、怎麼改。
2. 實作。規格和計畫沒寫的，不要多做。
3. 照該任務的「完成」條件自己檢查一次，把指令和結果貼給我。
4. 在 tasks.md 把這個任務打勾。
5. 停下來，等我確認。不要接著做下一個任務。
```

<!--
跟上一集一樣，把這個流程存成指令。點 opencode 資料夾的 commands 裡，新增 next-task.md。

agent 寫 build，因為這次要動手改檔案。內容就是剛剛的流程：找出第一個還沒打勾的任務，只做這一個；先說明，再實作；照完成條件檢查，貼出結果；打勾；然後停下來等我。

存好之後，每次只要輸入斜線 next-task，就會做下一個任務。最後一句「不要接著做下一個」很重要，不寫的話，AI 很容易一路做下去。
-->

---

# 實際跑 T3：完成檢查

```bash
curl http://localhost:3000/api/products
```

```text
[{"id":1,"category":"咖啡","name":"美式咖啡","description":"深焙豆萃取，加熱水","price":90},
 {"id":2,"category":"咖啡","name":"拿鐵","description":"濃縮咖啡加上綿密奶泡","price":120},
 …（共 11 筆，最後是 輕食 的「蔬菜貝果」）]
```

<v-clicks>

- 數一數：11 筆 ✅　沒有「季節水果塔」✅　咖啡 → 茶飲 → 甜點 → 輕食 ✅
- 打勾，`git commit -m "T3 菜單 API"`，再輸入 `/next-task`

</v-clicks>

<!--
這是 T3 做完的檢查。用 curl 打菜單 API，回來一串 JSON：第一筆美式咖啡，第二筆拿鐵，一直到最後一筆蔬菜貝果。

（下一步）照完成條件一條一條對：11 筆，對；沒有季節水果塔，對；順序是咖啡、茶飲、甜點、輕食，對。

（下一步）三個都對，打勾，commit，訊息寫 T3 菜單 API，然後輸入斜線 next-task 做下一個。

不要偷懶只看 AI 說「完成了」，自己要看一次結果。
-->

---

# AI 不照規矩來的時候

<v-clicks>

- **做太多**：做 T3 時順手做了 T4 → `/undo` 還原，提醒「只做 T3」
- **改了不該改的**：`git status` 看哪些檔案被改了，不該改的用 `git checkout -- 檔名` 還原
- **同一個錯修了三次還沒好** → 停。`/new` 開新對話，或把任務**拆得更小**
- **一直犯同樣的錯** → 補一條到 `AGENTS.md`

</v-clicks>

<!--
AI 不一定每次都照規矩來，遇到了怎麼辦？

（下一步）做太多。做 T3 的時候，順手把 T4 的畫面也做了。用斜線 undo 還原，提醒它只做 T3。多做的東西沒有經過檢查，留著反而危險。

（下一步）改了不該改的檔案。用 git status 看哪些檔案被改了，不該改的用 git checkout 還原。這就是為什麼每個任務都要 commit：隨時有乾淨的存檔點。

（下一步）同一個錯修了三次還沒好，就停下來。通常是對話太長、它開始混亂了，用斜線 new 開新對話；或是任務太大，拆得更小。

（下一步）如果它一直犯同樣的錯，例如一直想裝新套件，就把這條規矩補進 AGENTS.md。
-->

---

# 想一想

<Poll question="請 AI 做 T3（菜單 API），它卻連 T4（菜單畫面）也一起做好了。最好的處理方式是？" options="太好了，省時間，直接兩個都打勾|還原多做的部分，只檢查 T3，再照順序做 T4|整個專案刪掉重來|改用別的 AI" answer="2" />

<!--
想一想：請 AI 做 T3，它卻連 T4 也一起做好了，最好的處理方式是？

答案是第二個：還原多做的部分，只檢查 T3，再照順序做 T4。直接打勾的話，T4 根本沒有照完成條件檢查過；而且一次改很多檔案，出問題就不知道是哪一步。整個專案刪掉重來太誇張了，有 commit 的話，還原一下就好。
-->

---

# 重點整理

<Pairs left="咖啡店" right="SDD" rows="doc,施工計畫=doc,plan.md：技術、檔案、關鍵設計|form,一張一張的工作單=form,tasks.md：小、有來源、有完成條件、有順序|ok,做完怎麼檢查=ok,任務的完成條件|card,蓋章存檔=code,打勾 + git commit" />

<v-click>

- 計畫的限制**由你給**：用什麼、不用什麼
- `/next-task`：說明 → 實作 → 檢查 → 打勾 → **停**
- 卡住就開新對話、拆更小、補 AGENTS.md

</v-click>

<!--
整理今天的重點。

（下一步）施工計畫是 plan.md，寫技術、檔案、關鍵設計。

（下一步）工作單是 tasks.md，每個任務要小、有來源、有完成條件、有順序。

（下一步）做完怎麼檢查，是任務的完成條件。

（下一步）蓋章存檔，是打勾加 git commit。

（下一步）三個提醒：計畫的限制由你給；斜線 next-task 的流程是說明、實作、檢查、打勾，然後停；卡住了就開新對話、拆更小、補 AGENTS.md。
-->

---
layout: end
---

# 下一集：AI 寫測試與重構

<Link to="ch06">→ 第 6 集</Link>

<!--
下一集，我們來做 T5：訂位規則。這次要先寫測試，把第三集的驗收條件，變成一按就能跑完的自動測試。我們下一集見。
-->

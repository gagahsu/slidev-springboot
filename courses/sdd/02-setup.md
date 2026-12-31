---
title: 環境準備
routeAlias: ch02
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD 規格驅動開發入門
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    環境準備
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「小艾上工之前，先把店面和工作台準備好」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到第二集。

上一集我們知道了，AI 就像手很快、記性很差的工讀生小艾。這一集要做的事，是讓小艾可以開始上工：把工具裝好、接上 AI 模型、開好一個空的專案。

這一集都是安裝步驟，請你跟著影片一步一步做。卡住了沒關係，暫停影片，對照投影片上的指令再試一次。
-->

---

# 今天要完成的四步

<v-clicks>

1. 安裝 **Node.js**（Next.js 和 opencode 都需要它）
2. 安裝 **opencode**
3. 申請 **Groq** 的 API 金鑰，接到 opencode
4. 建立 **Next.js 專案**，寫好第一版 **AGENTS.md**

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 做完的樣子：在專案資料夾打 <code>opencode</code>，問它「這個專案是什麼」，它答得出來。
</div>

</v-click>

<!--
今天要完成四步。

（下一步）第一步，安裝 Node.js。Next.js 要靠它執行，opencode 也是用它來安裝。

（下一步）第二步，安裝 opencode。

（下一步）第三步，到 Groq 申請一把 API 金鑰，接到 opencode 上，opencode 才有 AI 模型可以用。

（下一步）第四步，建立 Next.js 專案，再寫好第一版的 AGENTS.md，等一下會解釋這是什麼。

（下一步）做完的樣子是這樣：在專案資料夾打 opencode，問它「這個專案是什麼」，它答得出來。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 小艾上工前的準備

<!--
先用咖啡店的故事，看看這四樣東西各是什麼角色。
-->

---

# 故事：開店前的準備

<v-clicks>

- 店裡要有**工作台**，咖啡機、水電都接好，誰來都能在上面做事
- 店長跟**派遣公司**簽約，派遣公司派**小艾**來上班
- 小艾站的**櫃台位子**：他在這裡讀說明書、拿工具、動手做事
- 要有一間**店面**，東西做好擺在這裡
- 牆上貼一張**店規**：「做完一件事要回報」「不確定先問」，每個人上班先看

</v-clicks>

<!--
咖啡店開店前要準備什麼？

（下一步）要有工作台，咖啡機、水電都接好，不管誰來都能在上面做事。

（下一步）店長跟派遣公司簽約，派遣公司派小艾來上班。小艾的本事是派遣公司訓練出來的。

（下一步）小艾要有一個櫃台位子，他站在這裡讀說明書、拿工具、動手做事。

（下一步）要有一間店面，做好的東西擺在這裡。

（下一步）最後，牆上貼一張店規，像是「做完一件事要回報」「不確定先問」，每個人上班先看一次。
-->

---

# 對應到工具

<Pairs left="咖啡店" right="開發環境" rows="machine,接好水電的工作台=code,Node.js|staff,派遣公司派來的小艾=machine,Groq 提供的 AI 模型|clerk,小艾的櫃台位子=code,opencode|shop,店面=code,Next.js 專案資料夾|paper,牆上的店規=doc,AGENTS.md" />

<!--
對應到工具。

（下一步）接好水電的工作台，是 Node.js。它讓 JavaScript 程式可以在你的電腦上執行。

（下一步）派遣公司派來的小艾，是 Groq 提供的 AI 模型。真正在「想」的是它。

（下一步）小艾的櫃台位子，是 opencode。模型本身只會回答文字，opencode 讓它可以讀你的檔案、改檔案、執行指令。

（下一步）店面，是 Next.js 專案的資料夾，網站做好放在這裡。

（下一步）牆上的店規，是一個叫 AGENTS.md 的檔案。AI 每次開工都會先讀它。
-->

---

# 想一想

<Poll question="opencode 和 Groq 的關係，哪一個說法正確？" options="opencode 是 AI 模型，Groq 是編輯器|opencode 是讓 AI 動手做事的工具，Groq 提供 AI 模型|兩個是同一個東西|Groq 是資料庫" answer="2" />

<!--
想一想：opencode 和 Groq 的關係，哪一個說法正確？

答案是第二個。opencode 是讓 AI 可以讀檔、改檔、執行指令的工具，就是小艾的櫃台位子；Groq 是派遣公司，提供真正在思考的 AI 模型。所以之後要換更強的模型，只要換派遣公司，櫃台和店規都不用動。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 安裝 Node.js 與 opencode

<!--
開始動手。先裝 Node.js 和 opencode。
-->

---

# 先打開終端機

這門課的指令都打在**終端機**裡：一個用文字下指令的視窗。

<v-clicks>

- **Windows**：開始功能表搜尋 **PowerShell**，或用「終端機」App
- **macOS**：啟動台搜尋 **終端機**（Terminal）
- 投影片上灰底的一行一行，就是要打進去的指令，打完按 **Enter**

</v-clicks>

<!--
這門課的指令都打在終端機裡。終端機就是一個用文字下指令的視窗。

（下一步）Windows 的話，在開始功能表搜尋 PowerShell，或是用內建的「終端機」App。

（下一步）Mac 的話，在啟動台搜尋「終端機」，英文叫 Terminal。

（下一步）投影片上灰底的程式碼區塊，一行就是一個指令，打完按 Enter。
-->

---

# 第 1 步：安裝 Node.js

1. 到 **nodejs.org** 下載 **LTS** 版本（長期支援版），一路「下一步」裝完
2. **關掉再重開**終端機，確認裝好了：

```bash
node -v
npm -v
```

<v-click>

看到版本號（例如 `v24.x.x`）就成功了。出現「找不到指令」，通常是終端機沒重開。

</v-click>

<!--
第一步，安裝 Node.js。

到 nodejs.org，下載 LTS 版本。LTS 是長期支援版，最穩定。安裝程式一路按下一步就可以。

裝好之後，記得把終端機關掉再重新打開，然後打 node 空格 減號 v，再打 npm 空格 減號 v。

（下一步）兩個都看到版本號，就成功了。npm 是跟著 Node.js 一起裝好的套件管理工具。如果出現「找不到指令」，九成是終端機沒有重開。
-->

---

# 第 2 步：安裝 opencode

```bash
npm install -g @opencode/cli
opencode --version
```

<v-clicks>

- `-g` 表示**裝在整台電腦**，任何資料夾都能用
- 看到版本號就成功了
- 裝不起來？到 **opencode.ai** 看安裝頁，有其他安裝方式（Windows 也可以下載壓縮檔）

</v-clicks>

<!--
第二步，安裝 opencode。打 npm install 減號 g，然後 @opencode/cli。

（下一步）減號 g 的意思是 global，裝在整台電腦，之後在任何資料夾都可以用 opencode 這個指令。

（下一步）裝好之後打 opencode 減號減號 version，看到版本號就成功了。

（下一步）如果裝不起來，到 opencode.ai 的安裝頁面看看，那裡有其他的安裝方式。工具更新很快，安裝方式以官網為準。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 申請 Groq，接上模型

<!--
接下來請派遣公司派人：申請 Groq 的金鑰。
-->

---

# 第 3 步：申請 Groq 的 API 金鑰

1. 到 **console.groq.com** 註冊（可以用 Google 帳號登入）
2. 左邊選 **API Keys** → **Create API Key**，取個名字，例如 `opencode`
3. **馬上複製**金鑰（`gsk_` 開頭），它只會顯示這一次

<v-click>

<div class="mt-4 p-3 bg-red-50 border-l-4 border-red-400 text-gray-700 text-left">
⚠️ 金鑰就像<b>店裡的鑰匙</b>：不要貼到聊天群組、不要寫進專案檔案、不要上傳到 GitHub。外流了就到同一頁刪掉，重新產生一把。
</div>

</v-click>

<!--
第三步，申請 Groq 的 API 金鑰。API 金鑰就像派遣公司給你的會員卡號，opencode 拿著它去 Groq 請模型做事。

到 console.groq.com 註冊，可以直接用 Google 帳號登入。

左邊選 API Keys，按 Create API Key，名字隨便取，例如 opencode。

金鑰產生之後要馬上複製下來，它是 gsk 底線開頭的一長串字，而且只會顯示這一次。

（下一步）金鑰就像店裡的鑰匙。不要貼到聊天群組，不要寫進專案檔案，也不要上傳到 GitHub。萬一外流了，回到同一頁把它刪掉，再產生一把新的就好。
-->

---

# 把 Groq 接到 opencode

在任何資料夾打 `opencode` 打開它，然後在輸入框輸入：

```text
/connect
```

<v-clicks>

- 搜尋 **Groq**，貼上剛剛的金鑰
- 再輸入 `/models`，選一個 Groq 的模型，例如 **`openai/gpt-oss-120b`**
- 金鑰存在你電腦的使用者資料夾，**不在專案裡**，不會被上傳

</v-clicks>

<!--
把 Groq 接到 opencode。在終端機打 opencode，會打開一個全螢幕的畫面，最下面是輸入框。輸入斜線 connect。

（下一步）它會列出很多 AI 服務，搜尋 Groq，然後把剛剛複製的金鑰貼上。

（下一步）接著輸入斜線 models，選一個 Groq 的模型。這門課用 openai 斜線 gpt-oss-120b，它支援「呼叫工具」，也就是可以讀檔、改檔。模型清單常常變，如果你看到的清單不一樣，就選 Groq 標示為正式版、支援工具呼叫的模型。

（下一步）金鑰會存在你電腦的使用者資料夾，不在專案裡，所以不會跟著專案被上傳。
-->

---

# 免費額度要注意

<v-clicks>

- Groq 的免費額度有**每分鐘**和**每天**的用量上限，數字會調整，以 Groq 網站為準
- AI 每做一步，都會把相關的檔案一起送過去，**專案越大、對話越長，用得越快**
- 看到「rate limit」之類的錯誤：**等一兩分鐘**再試，或用 `/new` 開新對話
- 這也是為什麼這門課**把任務拆小**（第 5 集）：小任務省額度，也比較不容易錯

</v-clicks>

<!--
免費的東西要注意額度。

（下一步）Groq 的免費額度有每分鐘和每天的用量上限。數字常常調整，我不在投影片上寫死，請以 Groq 網站為準。

（下一步）要知道的是：AI 每做一步，都會把相關的檔案和之前的對話一起送過去。所以專案越大、對話越長，額度用得越快。

（下一步）如果看到 rate limit 這類的錯誤，意思是用太快了。等一兩分鐘再試，或是用斜線 new 開一個新對話，把舊的對話丟掉。

（下一步）這也是這門課要把任務拆小的原因之一，第五集會講。小任務省額度，而且不容易出錯，一舉兩得。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 4
# 建立專案、寫店規

<!--
最後一步：開店面，貼店規。
-->

---

# 第 4 步：建立 Next.js 專案

先切換到要放專案的資料夾（例如桌面），再執行：

```bash
npx create-next-app@latest corner-cafe --ts --app --no-tailwind --eslint --no-src-dir --use-npm --yes
cd corner-cafe
npm run dev
```

<v-clicks>

- `corner-cafe` 是專案名稱，也是資料夾名稱
- 後面那些選項：用 TypeScript、App Router，不用 Tailwind，加上 ESLint
- 瀏覽器打開 **http://localhost:3000**，看到 Next.js 的歡迎頁就成功了
- 回到終端機按 **Ctrl + C** 可以停止

</v-clicks>

<!--
第四步，建立 Next.js 專案。先切換到你想放專案的資料夾，例如桌面，然後打這一長串指令。

npx create-next-app 是 Next.js 官方的建立專案工具，會幫你把需要的檔案和套件都準備好。

（下一步）corner-cafe 是專案名稱，也會是資料夾的名稱。

（下一步）後面那些選項先不用背：用 TypeScript、用 App Router、不用 Tailwind、加上 ESLint，這樣它就不會一直問你問題。

（下一步）建好之後 cd 進去，打 npm run dev 啟動。瀏覽器打開 localhost 冒號 3000，看到 Next.js 的歡迎頁，就成功了。

（下一步）要停止的時候，回到終端機按 Ctrl 加 C。
-->

---

# 專案裡已經有一份 AGENTS.md

打開 `corner-cafe/AGENTS.md`，最上面是 Next.js 自動產生的一段：

```markdown
<!-- BEGIN:nextjs-agent-rules -->
## This is NOT the Next.js you know
This version has breaking changes — ... Read the relevant guide in
`node_modules/next/dist/docs/` ... before writing any code.
<!-- END:nextjs-agent-rules -->
```

<v-clicks>

- 意思是：「Next.js 改版很快，寫程式前先查**專案裡附的新版文件**」
- 這段**保留不要刪**，`npm run dev` 也會自動補回來
- 我們自己的店規，**接在它後面寫**

</v-clicks>

<!--
專案建好之後，裡面已經有一個叫 AGENTS.md 的檔案。用 VS Code 或記事本打開它，最上面有一段 Next.js 自動產生的英文。

（下一步）它的意思是：Next.js 改版很快，AI 學到的可能是舊版的寫法，所以寫程式之前，先去查專案裡附的新版文件。這其實就是在解決「AI 會猜」的問題：與其讓它憑記憶猜，不如叫它先查資料。

（下一步）這一段保留，不要刪。刪了的話，npm run dev 也會自動補回來。

（下一步）我們自己的店規，接在它的後面寫。
-->

---

# 寫第一版店規

在 `AGENTS.md` 最後面加上：

```markdown
# 轉角咖啡　專案守則

## 專案是什麼
轉角咖啡的一頁式網站：菜單 + 線上訂位。Next.js + TypeScript。

## 做事的規矩
1. 規格沒寫的功能不要做；不清楚就停下來問，不要猜。
2. 一次只做一件事，做完回報結果，等我確認再繼續。
3. 不加新套件；真的需要，先說明理由。
4. 畫面文字、錯誤訊息用繁體中文。
```

<v-click>

規格寫好之後（第 3～5 集），會再補上「規格在哪裡」「指令」兩段。完整範本：<a href="/downloads/sdd/AGENTS-template.md" download><code>AGENTS-template.md</code></a>

</v-click>

<!--
在 AGENTS.md 的最後面，加上我們自己的店規。

先寫兩段就好。第一段「專案是什麼」，一兩句話說明這個專案。第二段「做事的規矩」，四條：規格沒寫的不要做、不清楚就問不要猜；一次只做一件事，做完回報；不加新套件；畫面文字用繁體中文。

你會發現，這幾條就是在管小艾的三個毛病：不准猜、做完要回報、不准自己亂加東西。

（下一步）之後寫好規格，第三到第五集，會再補上「規格在哪裡」和「指令」兩段。完整的範本可以在這裡下載。
-->

---

# 第一次跟 opencode 說話

在專案資料夾裡打 `opencode`，輸入：

```text
這個專案是什麼？用三句話說明，不要改任何檔案。
```

<v-clicks>

- 它會自己去讀檔案，包括 **AGENTS.md**，再回答你
- 答案裡有提到「轉角咖啡」「繁體中文」，代表店規**有被讀到**
- 按 **Shift + Tab** 可以切換 **Build**（會改檔案）和 **Plan**（只看不改）
- 寫規格、審規格的時候用 **Plan**，比較安心

</v-clicks>

<!--
現在跟 opencode 說第一句話。一定要先 cd 到專案資料夾裡面，再打 opencode，這樣它才知道你的專案在哪裡。

輸入：這個專案是什麼？用三句話說明，不要改任何檔案。

（下一步）你會看到它自己去讀檔案，包括我們剛剛寫的 AGENTS.md，讀完再回答你。

（下一步）如果它的回答有提到轉角咖啡，而且用繁體中文回答，就代表店規有被讀到。

（下一步）介紹一個很重要的按鍵：Shift 加 Tab。它可以切換兩種模式：Build 是會動手改檔案的模式；Plan 是只看、只想、不改專案檔案的模式。畫面下方會顯示現在是哪一個。

（下一步）之後寫規格、審規格的時候，我們用 Plan 模式，比較安心，不怕它一激動就開始寫程式。
-->

---

# 交代一件事的四個動作

不管用哪一個 AI 工具、做什麼事，都是這四個動作。先拿一件小事來練：請它寫新品貼文。

| 動作 | 怎麼說 |
| --- | --- |
| **1. 講目標** | 「寫一則**下午茶新品**的貼文，**80 字以內**，看完會想來店裡」 |
| **2. 給背景** | 「客人多半是**附近上班族**，品名和價格照我貼的菜單」 |
| **3. 一起改** | 「開頭太像廣告，改成像在跟熟客聊天；第二句很好，**留著**」 |
| **4. 查一遍** | 品名、價格**自己對一次菜單**，再貼出去 |

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 最常漏掉的是 <b>1 的「怎樣算好」</b>和 <b>4 的「查一遍」</b>。後面幾集的規格與驗收，就是把這兩件事做到底。
</div>

</v-click>

<!--
工具會動了，先學怎麼交代事情。不管用哪一個 AI 工具、做什麼事，都是這四個動作。先不寫程式，拿一件小事來練：請它幫店裡寫一則新品貼文。

第一，講目標。不只說要什麼，還要說怎樣算好：下午茶新品的貼文，80 字以內，看完會想來店裡。

第二，給背景。把它不可能知道的事告訴它：客人多半是附近上班族，品名和價格照我貼的菜單。

第三，一起改。第一版通常不會剛剛好，這很正常。要講具體：開頭太像廣告，改成像在跟熟客聊天。好的地方也要講，不然它可能一起改掉。

第四，查一遍。品名、價格，自己對一次菜單，再貼出去。

（下一步）大家最常漏掉的，是第一個動作裡的「怎樣算好」，還有第四個動作「查一遍」。這門課後面幾集的規格和驗收，就是把這兩件事做到底。
-->

---

# 問法不同，拿到的東西不同

同樣是「訂位」這件事，三種問法：

<v-clicks>

- **問意見**：「訂位要不要限制人數？」→ 拿到**建議**
- **交代工作**：「寫一份訂位規定，條列五點。」→ 拿到**成品**
- **先討論**：「我想做線上訂位，**先不要動手**，陪我把要決定的事想清楚。」→ 拿到**討論**

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 還沒想清楚就交代工作，它會<b>帶著猜測直接做完</b>。想清楚之前，先用「問意見」和「先討論」。
</div>

</v-click>

<!--
再來一個小觀念：問法不同，拿到的東西就不同。同樣是訂位這件事，有三種問法。

（下一步）第一種，問意見：訂位要不要限制人數？你會拿到建議。

（下一步）第二種，交代工作：寫一份訂位規定，條列五點。你會拿到一份成品。

（下一步）第三種，先討論：我想做線上訂位，先不要動手，陪我把要決定的事想清楚。你會拿到一場討論。

（下一步）最容易出事的，是自己還沒想清楚，就用第二種問法。它會帶著一堆猜測，直接幫你做完。所以想清楚之前，先用問意見和先討論。剛剛教的 Plan 模式，就很適合這兩種問法。
-->

---

# 常用的操作

| 操作 | 做什麼 |
| --- | --- |
| `@檔名` | 把檔案指給 AI 看，例如 `@AGENTS.md` |
| `/new` | 開新對話（舊對話太長、額度不夠時） |
| `/undo` | 還原 AI 剛剛的修改 |
| `/models` | 換模型 |
| `!` 開頭 | 直接執行終端機指令，例如 `!npm test` |
| Shift + Tab | 切換 Build / Plan |

<!--
幾個常用的操作，先有印象就好，之後每一集都會用到。

小老鼠加檔名，可以把某個檔案直接指給 AI 看。

斜線 new 開新對話。

斜線 undo，還原 AI 剛剛做的修改。改壞了先別慌，undo 一下。

斜線 models 換模型。

驚嘆號開頭，可以直接執行終端機的指令，例如驚嘆號 npm test。

Shift 加 Tab 切換 Build 和 Plan。
-->

---

# 存一個存檔點

create-next-app 已經幫你建好 Git 版本庫。改完店規，先存一次：

```bash
git add .
git commit -m "加上 AGENTS.md 專案守則"
```

<v-clicks>

- 之後**每做完一個任務就 commit 一次**，AI 改壞了隨時可以回到上一個存檔點
- 還沒裝 Git？到 **git-scm.com** 下載安裝；不熟 Git 的話，用 **GitHub Desktop** 按按鈕也可以

</v-clicks>

<!--
最後存一個存檔點。create-next-app 已經幫你建好 Git 版本庫了，改完店規，打 git add 點，再打 git commit 減號 m，後面寫這次改了什麼。

（下一步）之後的習慣是：每做完一個任務，就 commit 一次。這樣 AI 就算改壞了，你也隨時可以回到上一個存檔點。跟 AI 合作，這個習慣非常重要。

（下一步）如果你的電腦還沒裝 Git，到 git-scm.com 下載安裝。不熟悉指令的話，用 GitHub Desktop 按按鈕也可以。
-->

---

# 檢查清單

<v-clicks>

- ☐ `node -v` 有版本號
- ☐ `opencode --version` 有版本號
- ☐ opencode 的 `/models` 選得到 Groq 的模型
- ☐ `npm run dev` 看得到 Next.js 歡迎頁
- ☐ `AGENTS.md` 加上了自己的店規，opencode 回答時有用到
- ☐ 做了第一個 commit

</v-clicks>

<!--
來對一下檢查清單。

（下一步）node 減號 v 有版本號。

（下一步）opencode 減號減號 version 有版本號。

（下一步）opencode 的斜線 models 選得到 Groq 的模型。

（下一步）npm run dev 看得到 Next.js 的歡迎頁。

（下一步）AGENTS.md 加上了自己的店規，而且 opencode 回答的時候有用到。

（下一步）做了第一個 commit。

六個都打勾，就可以進下一集了。
-->

---

# 重點整理

<Pairs left="咖啡店" right="開發環境" rows="machine,工作台=code,Node.js|staff,派遣公司的小艾=machine,Groq 的 AI 模型|clerk,小艾的櫃台位子=code,opencode|paper,牆上的店規=doc,AGENTS.md" />

<v-click>

- 金鑰像店裡的鑰匙：不進專案、不上傳
- 寫規格用 **Plan**、動手做用 **Build**（Shift + Tab）
- 交代事情四個動作：**講目標、給背景、一起改、查一遍**
- 每做完一件事就 commit

</v-click>

<!--
整理一下。

（下一步）工作台是 Node.js。

（下一步）派遣公司的小艾是 Groq 的 AI 模型。

（下一步）小艾的櫃台位子是 opencode。

（下一步）牆上的店規是 AGENTS.md。

（下一步）四個提醒：金鑰像鑰匙，不放進專案、不上傳；寫規格用 Plan，動手做用 Build；交代事情有四個動作，講目標、給背景、一起改、查一遍；每做完一件事就 commit。
-->

---
layout: end
---

# 下一集：把需求寫成規格

<Link to="ch03">→ 第 3 集</Link>

<!--
工具都準備好了。下一集是這門課的重頭戲：把店長的需求，寫成一份 AI 看得懂、而且可以驗收的規格。我們下一集見。
-->

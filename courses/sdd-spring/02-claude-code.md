---
title: Claude Code 上手
routeAlias: ch02
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    Claude Code 上手
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「新同事第一天：先看、先說計畫、再動手」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到第二集。

這一集我們安裝 Claude Code，打開課程工作區，跟它進行第一次對話。我們要學的不是它有多少功能，而是怎麼讓它「先看、先說計畫、再動手」。
-->

---

# 今天要學會的三件事

<v-clicks>

- **安裝與準備**：Claude Code、MySQL、先把測試跑一次
- **第一次對話**：計畫模式，只讀不改
- **安全網**：權限詢問、回到上一步、Git

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，安裝與準備。裝好 Claude Code 和 MySQL，然後先把測試跑一次，確定一開始是綠燈。

（下一步）第二，第一次對話。用計畫模式，讓 Claude Code 只讀、不改。

（下一步）第三，安全網。它要改檔案、跑指令之前會問你；改壞了可以回到上一步；再加上 Git。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 小艾有了鑰匙

<!--
先回到咖啡店。
-->

---

# 故事：小艾可以自己開抽屜了

入門課的小艾只能**聽你說、回你話**。現在林店長給了小艾一串鑰匙：

<v-clicks>

- 可以自己**打開抽屜**看文件（讀檔案）
- 可以自己**改說明書、改菜單**（改檔案）
- 可以自己**按機器的按鈕**（跑指令、跑測試）

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
林店長的規定：<b>第一天只准看，不准動</b>。要動手之前，先說你打算做什麼，我點頭才可以。
</div>

</v-click>

<!--
入門課的小艾，只能聽你說、回你話。你要把程式碼貼給它，它把程式碼回給你，你再自己貼回去。

這一次，林店長給了小艾一串鑰匙。

（下一步）它可以自己打開抽屜看文件，也就是讀專案裡的檔案。

（下一步）它可以自己改說明書、改菜單，也就是改檔案。

（下一步）它可以自己按機器的按鈕，也就是在終端機跑指令、跑測試。

（下一步）能做的事變多了，風險也變大了。所以林店長定了一條規定：第一天只准看，不准動。要動手之前，先說你打算做什麼，我點頭才可以。
-->

---

# 對應到 Claude Code

<Pairs left="轉角咖啡" right="Claude Code" rows="key,一串鑰匙=machine,讀檔、改檔、跑指令的工具|book,第一天只准看=doc,計畫模式（Plan mode）|what,動手前先問=ok,權限詢問|paper,改壞了可以撕掉重來=doc,/rewind 回到上一步|cabinet,店裡的存檔櫃=code,Git commit" />

<!--
對應到 Claude Code。

（下一步）一串鑰匙，就是 Claude Code 的工具：讀檔、改檔、跑指令。

（下一步）第一天只准看，就是計畫模式，Plan mode。它只能讀，不能改。

（下一步）動手前先問，就是權限詢問。它要改檔案或跑指令之前，會跳出來問你可不可以。

（下一步）改壞了可以撕掉重來，就是 rewind 指令，回到上一步。

（下一步）店裡的存檔櫃，就是 Git。Claude Code 的回到上一步有範圍限制，Git 才是最後一道防線，等一下會講。
-->

---

# 想一想

<Poll question="Claude Code 跟入門課用的聊天方式，最大的不同是什麼？" options="它比較會寫笑話|它可以自己讀專案的檔案、改檔案、跑測試|它不需要規格|它不會犯錯" answer="2" />

<!--
想一想：Claude Code 跟入門課的聊天方式，最大的不同是什麼？

答案是第二個：它可以自己讀專案的檔案、改檔案、跑測試。

它一樣需要規格，也一樣會犯錯。能做的事變多，反而更需要規格和檢查。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 安裝與準備

<!--
開始安裝。
-->

---

# 安裝 Claude Code

macOS、Linux、WSL：

```bash
curl -fsSL https://claude.ai/install.sh | bash
```

Windows PowerShell：

```powershell
irm https://claude.ai/install.ps1 | iex
```

<v-click>

裝好之後，到專案資料夾輸入 `claude`，第一次會開瀏覽器請你登入。

<div class="mt-2 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700 text-sm">
需要 Pro、Max、Team、Enterprise 方案或 Console（API）帳號；免費方案不能用。安裝方式以官方文件為準（2026-12 查閱）。
</div>

</v-click>

<!--
安裝 Claude Code。

macOS、Linux 或 Windows 的 WSL，用第一行指令。Windows 的 PowerShell 用第二行。以前是用 npm 安裝，現在官方建議用這個安裝程式，它會自己更新。

（下一步）裝好之後，到專案資料夾，在終端機輸入 claude。第一次會開瀏覽器請你登入。

要注意：它需要 Pro、Max、Team、Enterprise 方案，或者 Console 的 API 帳號，免費方案不能用。安裝方式偶爾會改，以官方文件為準。
-->

---

# 準備工作區和資料庫

```bash
# 1. 解壓縮課程工作區
unzip cafe-shop-sdd.zip && cd cafe-shop
git init && git add -A && git commit -m "init"

# 2. MySQL 9.7（Docker）
docker run -d --name shopdb -e MYSQL_ROOT_PASSWORD=root \
  -e MYSQL_DATABASE=cafe_shop -p 3306:3306 mysql:9.7

# 3. 先跑一次測試：一開始就要是綠燈
cd api && ./gradlew test
cd ../web && npm ci && npm test
```

<!--
準備工作區和資料庫。

第一步，解壓縮課程工作區，然後馬上 git init、commit 一次。這是你的存檔點，之後 AI 改壞了，至少能回到這裡。

第二步，用 Docker 開一個 MySQL 9.7。帳號 root、密碼 root、資料庫 cafe_shop，跟後端的預設設定一樣。

第三步很重要：在請 AI 做任何事之前，先把測試跑一次。後端 gradlew test，前端 npm ci 再 npm test。
-->

---

# 一開始就要是綠燈

<div class="grid grid-cols-2 gap-6 mt-4">
<div>

**後端**

```text
Tests: 54 total, 54 passed, 0 failed
BUILD SUCCESSFUL in 12s
```

</div>
<div>

**前端**

```text
Test Files  2 passed (2)
     Tests  10 passed (10)
```

</div>
</div>

<v-click>

<div class="mt-6 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
為什麼要先跑？之後 AI 跑出紅燈，你才知道是<b>它改壞的</b>，不是本來就壞的。
</div>

</v-click>

<!--
跑完應該看到這樣：後端 54 個測試全過，前端 10 個測試全過。

（下一步）為什麼要先跑？因為之後 AI 改完程式，跑出紅燈，你要能判斷：是它改壞的，還是本來就壞的。

說一個真的發生過的事：這個商城的前端，原本有一個 Angular 建立專案時自動產生的測試，它一直是失敗的，因為從來沒有人跑過。如果你沒先跑，就會以為是 AI 弄壞的。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 第一次對話

<!--
工具裝好了。我們跟 Claude Code 進行第一次對話。
-->

---

# 先信任這個資料夾

第一次在專案裡打 `claude`，它會問你**信不信任這個資料夾**。

<v-click>

沒按「信任」之前，專案裡的權限設定不會生效。這是實際跑出來的訊息：

```text
Ignoring 8 permissions.allow entries from .claude/settings.json:
this workspace has not been trusted. Run Claude Code interactively
here once and accept the trust dialog …
```

</v-click>

<v-click>

<div class="mt-2 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700 text-sm">
為什麼要問？專案裡的設定可以讓 Claude Code「不用問就能跑某些指令」。下載來路不明的專案，不應該自動得到這種權限。
</div>

</v-click>

<!--
第一次在專案裡打 claude，它會先問你：信不信任這個資料夾？

（下一步）沒有按信任之前，專案裡的權限設定不會生效。這是實際跑出來的訊息：它說忽略了 settings.json 裡 8 條允許的規則，因為這個工作區還沒被信任。

（下一步）為什麼要問？因為專案裡的設定可以讓 Claude Code 不用問就跑某些指令。如果你從網路下載一個來路不明的專案，裡面偷偷允許了危險的指令，一打開就生效，那就糟了。所以要你親自確認一次。

課程工作區是我們自己的，可以放心按信任。
-->

---

# 計畫模式：只讀不改

按 **Shift + Tab** 切換模式，畫面左下角會顯示目前的模式。切到 **plan mode**：

<v-clicks>

- Claude Code 只能**讀檔案、搜尋**，不能改檔案、不能跑會改東西的指令
- 適合：第一天認識專案、動手前先想清楚
- 想好了，再切回一般模式讓它動手

</v-clicks>

<v-click>

```text
我第一天加入這個專案。先不要改任何檔案。用五句以內說明這個專案在做什麼、
規格放哪裡；再告訴我 003-cart 的 R7（合併購物車）在後端哪個檔案、哪個方法
實作，有沒有測試。
```

</v-click>

<!--
計畫模式。按 Shift 加 Tab 會輪流切換模式，畫面左下角會顯示你現在在哪個模式。切到 plan mode。

（下一步）在計畫模式，Claude Code 只能讀檔案、搜尋，不能改檔案，也不能跑會改東西的指令。

（下一步）它很適合兩種時候：第一天認識專案，還有動手之前先想清楚。

（下一步）想好了，再切回一般模式，讓它動手。

（下一步）我們來問第一個問題：我第一天加入這個專案，先不要改任何檔案。請它說明專案在做什麼、規格放哪裡，再告訴我購物車規格的 R7，合併購物車，在後端哪個檔案、哪個方法，有沒有測試。

注意我加了一句「先不要改任何檔案」。就算在計畫模式，把意圖說清楚也是好習慣。
-->

---

# 它的回答（實際跑出來的）

<div class="text-sm">

- 這是「轉角咖啡」的線上商店……後端在 `api/`（Spring Boot 4.1 + Java 21 + MySQL），前端在 `web/`（Angular 21）
- 專案原則在 `specs/constitution.md`，API 契約在 `specs/contracts/openapi.yaml`
- **R7 規格**：`specs/003-cart/spec.md:43`
- **實作**：`CartService.merge(...)`，`CartService.java:76`；上限用 `Math.min(數量, 10, 庫存)`（第 88 行）
- **入口**：`CartController.merge`，路徑是 `POST /merge`
- **測試**：`CartServiceTest` 的 AC-09、AC-10、AC-11
- 「我只有讀程式碼，沒有改任何檔案，也沒有跑測試。」

</div>

<v-click>

<div class="mt-3 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700 text-sm">
大致正確，但路徑少了前綴：實際是 <code>POST /api/cart/merge</code>。<b>它給的檔名和行號，點開核對一下</b>。
</div>

</v-click>

<!--
這是它實際的回答，我節錄重點。

它說這是轉角咖啡的線上商店，後端是 Spring Boot，前端是 Angular。專案原則和 API 契約放在哪裡，它都找到了。

R7 的規格在 spec.md 第 43 行；實作在 CartService 的 merge 方法；上限用 Math.min 處理；入口是 CartController 的 merge；測試是 AC-09 到 AC-11。最後它還說：我只有讀，沒有改，也沒有跑測試。

（下一步）大致正確。但你仔細看，它說路徑是 POST /merge，實際上是 /api/cart/merge，Controller 類別上還有一段前綴，它漏看了。

這就是 Claude Code 的好處和要注意的地方：它給你檔名和行號，你可以直接點開核對。養成習慣，重要的答案點開看一眼。
-->

---

# 想一想

<Poll question="第一天認識一個新專案，最適合用哪個模式？" options="自動接受所有編輯，讓它快點把程式改好|計畫模式：只讀不改，先問清楚專案長什麼樣|關掉所有權限詢問|直接請它重寫整個專案" answer="2" />

<!--
想一想：第一天認識一個新專案，最適合用哪個模式？

答案是第二個：計畫模式，只讀不改。先問清楚專案長什麼樣子，再決定要做什麼。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 4
# 安全網

<!--
最後講安全網：它要動手的時候，怎麼確保不會出大事。
-->

---

# 權限詢問

一般模式下，Claude Code 要**改檔案、跑指令**之前會先問你：

<v-clicks>

- **Yes**：這次可以
- **Yes, and don't ask again**：這一類的以後都不用問（例如 `./gradlew test`）
- **No**：不行，並告訴它要怎麼做

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
團隊常用的「可以」和「絕對不行」，寫進 <code>.claude/settings.json</code>，大家一致（第 17 集）。
</div>

</v-click>

<!--
權限詢問。一般模式下，Claude Code 要改檔案、跑指令之前，會先問你。你有三種回答。

（下一步）Yes：這一次可以。

（下一步）Yes, and don't ask again：這一類的以後都不用問。例如跑測試，每次都問很煩，就可以選這個。

（下一步）No：不行。你可以接著告訴它要怎麼做。

（下一步）團隊常用的「可以」和「絕對不行」，例如可以跑測試、絕對不能讀 .env、不能 git push，可以寫進 .claude 資料夾的 settings.json，大家一致。第 17 集會詳細講。
-->

---

# 改壞了：回到上一步

<v-clicks>

- 按兩下 **Esc**，或輸入 `/rewind`：選一個之前的時間點，**對話和檔案**一起回去
- 但是：用**指令**（例如 `sed`、`mv`）改的檔案，它追蹤不到
- 所以：每個任務開始前 `git commit` 一次；Git 才是最後一道防線

</v-clicks>

<v-click>

```bash
git status          # 它改了哪些檔案？
git diff --stat     # 改了多少？有沒有「順手」改了別的？
git restore .       # 全部不要了，回到上次 commit
```

</v-click>

<!--
改壞了怎麼辦？

（下一步）按兩下 Esc，或者輸入 rewind 指令，可以選一個之前的時間點，對話和檔案一起回去。

（下一步）但是要注意：它只追蹤自己用編輯工具改的檔案。如果它是用終端機指令改的，例如 sed、mv，它追蹤不到，回不去。

（下一步）所以最可靠的還是 Git。每個任務開始之前 commit 一次。

（下一步）這三個指令你會一直用到：git status 看它改了哪些檔案；git diff --stat 看改了多少，有沒有順手改了任務以外的東西；git restore 點，全部不要了，回到上次 commit。
-->

---

# 常用的斜線指令

| 指令 | 做什麼 |
| ---- | ---- |
| `/init` | 讀專案，幫你起草一份 CLAUDE.md |
| `/memory` | 打開 CLAUDE.md 來改 |
| `/context` | 看目前的對話用掉多少「記憶空間」 |
| `/compact` | 把對話濃縮成摘要，騰出空間 |
| `/clear` | 清空對話，從頭開始（換任務時用） |
| `/usage` | 看用量 |
| `/model` | 換模型 |

<!--
最後列幾個常用的斜線指令，在對話框裡輸入斜線就會跳出來。

init：讀專案，幫你起草一份 CLAUDE.md。我們的工作區已經有了，不用跑。

memory：打開 CLAUDE.md 來改。

context：看目前的對話用掉多少記憶空間。對話太長，它就會開始忘記前面的事，第 18 集會講。

compact：把對話濃縮成摘要，騰出空間。

clear：清空對話從頭開始。換一個任務的時候，建議直接 clear。

usage 看用量，model 換模型。用哪個模型、花多少錢，也是第 18 集的主題。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="Claude Code" rows="what,先信任這間店=ok,第一次要信任資料夾|book,第一天只准看=doc,計畫模式：只讀不改|ok,動手前點頭=ok,權限詢問|paper,撕掉重來=doc,Esc Esc 或 /rewind|cabinet,存檔櫃=code,每個任務前 git commit" />

<v-click>

<div class="mt-4 text-center text-lg">先跑測試看到綠燈，<b>先看、先說計畫、再動手</b>。</div>

</v-click>

<!--
重點整理。

（下一步）第一次打開專案，要信任這個資料夾，專案的設定才會生效。

（下一步）第一天只准看，就是計畫模式。

（下一步）動手前點頭，就是權限詢問。

（下一步）撕掉重來，是按兩下 Esc 或 rewind。

（下一步）存檔櫃，是每個任務開始前 git commit。

（下一步）一句話：先跑測試看到綠燈，然後先看、先說計畫、再動手。
-->

---
layout: end
---

# 下一集：需求訪談

<Link to="home">← 返回目錄</Link>

<!--
工具準備好了。下一集我們回到最前面：林店長丟來一句話的需求，怎麼讓 AI 幫你把該問的問題問出來。
-->

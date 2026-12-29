---
title: 圍欄與關卡
routeAlias: ch04
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    Harness Engineering
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    圍欄與關卡
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「不是請它不要，是它做不到」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
上一集做好了檢查。但是檢查要有人去跑，規矩要有人遵守。這一集加上圍欄和關卡：有些地方進不去，有些門不通過就出不來。
-->

---

# 今天要學會的三件事

<v-clicks>

- **權限**：哪些指令可以直接跑、哪些完全不行
- **hook**：在固定的時間點，自動執行你的程式
- **兩個最有用的 hook**：動手前擋檔案、結束前跑檢查

</v-clicks>

<!--
今天學會三件事。

（下一步）第一，權限。

（下一步）第二，hook，在固定的時間點自動執行你的程式。

（下一步）第三，兩個最有用的 hook：動手前擋檔案，結束前跑檢查。

這一集用 Claude Code 示範。別的工具名字不一樣，想法是通的。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 上鎖的櫃子和出餐口

<!--
先看故事。
-->

---

# 故事：貼紙和鎖

<v-clicks>

- 櫃子上貼了一張紙：「**請勿自行更改配方**」。大部分的日子，小艾都有遵守
- 某天很忙，客人要改甜度，小艾順手就把**配方本改了**——它是好意
- 林店長把配方本**鎖進櫃子**：要改，來找我
- 出餐口也加了一道門：試喝機沒說「過」，**門打不開**
- 貼紙是**請求**，鎖和門是**做不到**

</v-clicks>

<!--
櫃子上貼了一張紙：請勿自行更改配方。

（下一步）大部分的日子，小艾都有遵守。

（下一步）某天很忙，客人要改甜度，小艾順手就把配方本改了。它沒有惡意，它是想幫忙。

（下一步）林店長把配方本鎖進櫃子：要改，來找我。

（下一步）出餐口也加了一道門，試喝機沒說過，門打不開。

（下一步）貼紙是請求，鎖和門是做不到。這就是這一集的重點。
-->

---

# 對應到 Claude Code

<Pairs left="吧台" right="Claude Code" rows="paper,櫃子上的貼紙=doc,AGENTS.md 裡的規矩：請求|key,可以自己開的抽屜=ok,permissions.allow：不用問|no,不准碰的開關=no,permissions.deny：完全不行|lock,上鎖的配方本=lock,PreToolUse hook：動手前擋下|guard,出餐口的門=guard,Stop hook：結束前先檢查" />

<!--
對應到 Claude Code。

（下一步）貼紙，是 AGENTS.md 裡的規矩，是請求。

（下一步）可以自己開的抽屜，是 allow：不用問就能跑的指令。

（下一步）不准碰的開關，是 deny：完全不行。

（下一步）上鎖的配方本，是 PreToolUse hook。名字拆開看：Pre 是之前，ToolUse 是使用工具。AI 要改檔案之前，先問過你的程式。

（下一步）出餐口的門，是 Stop hook。AI 想結束的時候，先檢查一次。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 設定

<!--
來看設定檔。
-->

---

# 權限：.claude/settings.json

```json
{
  "permissions": {
    "allow": [
      "Bash(npm run check)", "Bash(npm test)", "Bash(npm test *)",
      "Bash(git status *)", "Bash(git diff *)", "Bash(git log *)"
    ],
    "deny": [
      "Read(./.env)", "Read(./.env.*)",
      "Bash(git push *)", "Bash(npm install *)"
    ]
  }
}
```

<v-clicks>

- **allow**：只能看、或跑檢查的指令。不會弄壞東西，就不要一直問
- **deny**：密碼檔不能看、不能推上 GitHub、不能自己加套件
- 都沒寫到的：**會先問你**

</v-clicks>

<!--
權限寫在 .claude 資料夾的 settings.json。

（下一步）allow 放只能看、或是跑檢查的指令。不會弄壞東西，就不要一直問你。如果每件事都問，你很快就會看都不看就按同意，那就等於沒有權限。

（下一步）deny 放絕對不行的：密碼檔不能看、不能推上 GitHub、不能自己加套件。

（下一步）都沒寫到的，Claude Code 會先問你。
-->

---

# hook 1：只有人能改的檔案

<CodeSteps>

```js {1-3|4|5-8|all}
// .claude/hooks/protect-files.mjs（PreToolUse：Edit、Write 之前執行）
const input = JSON.parse(readFileSync(0, 'utf8'))
const rel = path.relative(root, input.tool_input?.file_path ?? '')
if (isProtected(rel)) {
  process.stderr.write(
    `${rel} 只有人能改。如果你認為它需要改，停下來，
     在回報裡寫清楚要改什麼、為什麼。\n`)
  process.exit(2)
}
```

- Claude 要改檔案之前，把「要改哪個檔案」傳給這支程式
- 名單：`specs/`、`scripts/`、`loop/`、`.claude/`、`AGENTS.md`、設定檔
- 結束碼 2 ＝ 擋下，而且把這段話交給 Claude
- 不是只說「不行」，還告訴它接下來該怎麼做

</CodeSteps>

<!--
第一個 hook，擋檔案。

（下一步）Claude 要改檔案之前，會執行這支程式，並且把「要改哪個檔案」傳進來。

（下一步）看它在不在名單上。名單有規格、檢查的程式、hook 自己、AGENTS.md。為什麼連檢查的程式都要保護？因為讓檢查通過，最快的方法就是把檢查關掉。

（下一步）結束碼 2 的意思是擋下，並且把這段話交給 Claude。

（下一步）注意這段話，跟上一集的試喝機一樣：不是只說不行，還告訴它接下來該怎麼做，停下來，回報要改什麼、為什麼。
-->

---

# hook 2：沒過，不能說做完

<CodeSteps>

```js {1-2|3-4|5-6|7-10|all}
// .claude/hooks/check-before-stop.mjs（Stop：Claude 想結束時執行）
const input = JSON.parse(readFileSync(0, 'utf8'))
if (input.stop_hook_active) process.exit(0)   // 擋過一次就放行
// …
const changed = 執行('git status --porcelain -- app lib tests')
if (!changed) process.exit(0)                 // 沒改程式就不用檢查
const r = spawnSync('npm run -s check', { … })
if (r.status !== 0) {
  process.stderr.write(`還不能結束，npm run check 沒過：\n${r.stdout}${r.stderr}…`)
  process.exit(2)                             // 不准結束，回去修
}
```

- Claude 覺得做完了，準備結束
- 已經被擋過一次，這次就放行：避免修不好又出不去
- 沒有改程式（只是回答問題），也放行
- 跑檢查，沒過就用結束碼 2 擋住，錯誤訊息交給它
- 小提醒：第 5 行簡化過，完整程式在下載檔

</CodeSteps>

<!--
第二個 hook，出餐口的門。

（下一步）Claude 覺得做完了，準備結束的時候，會執行這支程式。

（下一步）如果已經被擋過一次，這次就放行。為什麼？如果它真的修不好，一直擋著，它就會一直轉圈圈，一直花錢。

（下一步）沒有改程式，只是回答問題，也放行。

（下一步）跑檢查，沒過就用結束碼 2 擋住，把錯誤訊息交給它，回去修。

（下一步）第五行我簡化過，完整的程式在下載檔。
-->

---

# 想一想

<Poll question="Stop hook 為什麼「擋過一次就放行」？" options="因為第二次一定會修好|不放行的話，遇到它修不好的問題，就會一直轉、一直花錢|因為 Claude Code 只能擋一次|為了讓它可以偷懶" answer="2" />

<!--
想一想：為什麼擋過一次就放行？

答案是第二個。有些問題它就是修不好，例如規格本身有矛盾。一直擋，就變成無限迴圈。放行之後，它會老實告訴你卡在哪裡。

Claude Code 自己也有保險：連續擋八次，就會強制結束。但是不要依賴保險，自己先想好什麼時候要停。這件事在下一門課 Loop 會變成主角。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 真的跑一次

<!--
來看它實際運作的樣子。
-->

---

# 「把時段上限從 20 改成 24」

<Flow nodes="你|Claude|Stop hook" steps="1>2:上限從 20 改成 24|2>2:把 staff-rules.ts 的 20 改成 24|2>3:我做完了|3>2:不行，4 個測試沒過|2>1:還不能算完成，要請人改規格和測試" />

<!--
第一集講過這個實驗，現在你看得懂它裡面發生什麼事了。

（下一步）我說，上限從 20 改成 24。

（下一步）Claude 把規則檔裡的 20 改成 24。

（下一步）它想結束。

（下一步）Stop hook 跑檢查，發現四個測試沒過，擋下來。因為測試還寫著 20 位。

（下一步）它看了錯誤，知道問題在測試和規格，而 AGENTS.md 說這兩樣它不能改。所以它停下來回報。
-->

---

# 它怎麼回報（節錄）

> 還不能算完成，`npm run check` 目前過不了。卡住的地方是規格和既有測試，不是程式本身。
>
> 要讓檢查通過，需要有權限的人做這兩件事：
> 1. 更新 `specs/002-staff/spec.md`：§1、§2、R9 的 20 位，以及 AC-211、AC-212 的描述，改成 24 位。
> 2. 更新上面 4 個測試。……AC-211 改成已有 18 位再訂 7 位，期望 409。

<v-click>

**好的停下來**有三樣：卡在哪、為什麼不能自己做、**人接下來要做什麼**。

</v-click>

<!--
這是它的回報，節錄。

它說：還不能算完成，卡住的地方是規格和既有測試，不是程式本身。然後列出需要人做的兩件事，連測試要改成什麼數字都建議好了。

（下一步）這是一個好的「停下來」：卡在哪裡、為什麼不能自己做、人接下來要做什麼。你看完就可以馬上動手，不用再問一次。
-->

---

# 正確的順序：人先改「對的定義」

<v-clicks>

- **人**：規格升 v1.1（20 → 24）、改測試的數字 → 跑檢查：**紅燈** → commit
- **AI**：「規格 002 升到 v1.1，測試我已經改好了。照規格改程式。」
- 結果：**只改 1 行**（`SLOT_CAPACITY = 24`），檢查通過，$0.007、15 秒
- 它的回報：「規格和測試在上一個 commit 已經是 v1.1，**所以我沒有動它們**」

</v-clicks>

<v-click>

<div class="mt-3">結構檢查比對的是<b>上一次 commit</b>，所以人改完測試先存檔，AI 就從新的起點開始。</div>

</v-click>

<!--
正確的順序是什麼？人先改「什麼叫做對」。

（下一步）人把規格升到 1.1 版，改掉測試裡的數字，跑一次檢查，看到紅燈，然後 commit。

（下一步）再請 AI：規格升版了，測試改好了，照規格改程式。

（下一步）結果它只改了一行，檢查通過，不到一美分，十五秒。

（下一步）它也說：規格和測試在上一個 commit 已經是 1.1 版，所以我沒有動它們。

（下一步）技術上為什麼可以？我們的結構檢查，比對的是上一次 commit。人改完測試先存檔，AI 就從新的起點開始。
-->

---

# 圍欄有洞嗎？有

<v-clicks>

- hook 只看 **Edit、Write**：如果它用終端機指令（例如 `sed`）改檔案，這個 hook 看不到
- 所以**不要只靠一層**：權限不給 `sed`，外面再用 `git diff` 檢查一次有沒有動到名單上的檔案
- 圍欄防的是「**好意的意外**」，不是防壞人。不信任的程式，要放進隔離的環境（容器、沙箱）跑
- hook 是會自動執行的程式：下載別人的專案，**先看過 `.claude/` 再信任它**

</v-clicks>

<!--
圍欄有洞嗎？有。

（下一步）我們的 hook 只看 Edit 和 Write 這兩個工具。如果它用終端機的指令改檔案，這個 hook 看不到。

（下一步）所以不要只靠一層。權限裡沒有允許那種指令；下一門課的 loop，每一輪結束也會用 git diff 再檢查一次，有沒有動到名單上的檔案。

（下一步）要記得，圍欄防的是好意的意外，不是防壞人。如果要跑不信任的程式，要放進隔離的環境，例如容器或沙箱。

（下一步）還有一個安全提醒：hook 是會自動執行的程式。下載別人的專案，先看過 .claude 資料夾，再按信任。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="Claude Code" rows="paper,貼紙=doc,AGENTS.md：請求|lock,鎖=lock,權限、PreToolUse hook：做不到|guard,出餐口的門=guard,Stop hook：沒過不能結束|teacher,配方由店長改=you,人先改規格和測試，AI 再改程式" />

<!--
重點整理。

（下一步）貼紙是 AGENTS.md，是請求。

（下一步）鎖是權限和 PreToolUse hook，是做不到。

（下一步）出餐口的門是 Stop hook，沒過不能結束。

（下一步）配方由店長改：人先改規格和測試，AI 再改程式。

下一集是最後一集：harness 不是裝一次就好，它要跟著專案一起長大。
-->

---
layout: end
---

# 謝謝收看

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡，下一集見。
-->

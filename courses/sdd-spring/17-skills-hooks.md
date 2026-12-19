---
title: skills、hooks 與權限
routeAlias: ch17
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    skills、hooks 與權限
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「作業卡請人照做，門禁卡不用請」
  </p>
  <Link to="home">← 返回目錄</Link>
</div>

<!--
歡迎來到第十七集。

這門課一路用了很多 Claude Code 的設定：spec-review、next-task 這些自訂指令；spec-reviewer、security-reviewer 兩個子代理；三個 hook；還有權限設定。這一集把它們放在一起看：每一種是誰觸發、是不是強制、什麼時候該用哪一種，最後整理成一份可以帶回團隊的清單。
-->

---

# 今天要學會的三件事

<v-clicks>

- **五種工具**：CLAUDE.md、skills、子代理、hooks、權限，各自管什麼
- **指引還是強制**：哪些是「請它照做」，哪些是「做不到」
- **帶回團隊**：哪些進 Git、哪些是個人的、hook 也要 code review

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，五種工具：CLAUDE.md、skills、子代理、hooks、權限，各自管什麼。

（下一步）第二，指引還是強制。有些是請 AI 照做，它可能不照；有些是它根本做不到。

（下一步）第三，帶回團隊：哪些進 Git、哪些是個人的，還有為什麼 hook 也要 code review。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 店裡的五樣東西

<!--
先回到轉角咖啡。
-->

---

# 故事：林店長的五樣東西

為了讓小艾做事穩一點，林店長在店裡放了五樣東西：

<v-clicks>

- **門口的店規**：每天上班先看（但小艾偶爾還是會忘）
- **標準作業卡**：「月底盤點」照卡片一步一步做，**店長說「做盤點」才拿出來**
- **外聘的專家**：試喝師、保全顧問，**在自己的房間工作**，交一份報告回來
- **自動感應器**：冰箱門開太久就響、打烊前**沒關火不能鎖門**：不管誰，**一定發生**
- **門禁卡**：金庫刷不進去，**小艾再怎麼想也進不去**

</v-clicks>

<!--
為了讓小艾做事穩一點，林店長在店裡放了五樣東西。

（下一步）門口的店規，每天上班先看。但小艾偶爾還是會忘，因為那只是一張紙。

（下一步）標準作業卡。例如月底盤點，照卡片一步一步做。平常收在抽屜裡，店長說「做盤點」才拿出來。

（下一步）外聘的專家，例如試喝師、保全顧問。他們在自己的房間工作，不會把吧台弄亂，最後交一份報告回來。

（下一步）自動感應器。冰箱門開太久就響；打烊前沒關火，門就鎖不了。不管是誰、記不記得，一定發生。

（下一步）門禁卡。金庫刷不進去，小艾再怎麼想進去也進不去。
-->

---

# 對應到 Claude Code

<Pairs left="轉角咖啡" right="Claude Code" rows="paper,門口的店規=doc,CLAUDE.md、rules：指引|form,標準作業卡=form,skills：/next-task 等，叫了才做|teacher,外聘的專家=code,子代理：自己的對話、只給需要的工具|machine,自動感應器=machine,hooks：事件發生就跑，可以擋|key,門禁卡=lock,權限：allow / deny" />

<!--
對應到 Claude Code。

（下一步）門口的店規：CLAUDE.md 和 rules，是指引。

（下一步）標準作業卡：skills，也就是 next-task 這些斜線指令，叫了才做。

（下一步）外聘的專家：子代理，在自己的對話裡工作，只給它需要的工具。

（下一步）自動感應器：hooks，事件發生就跑一段程式，而且可以擋下來。

（下一步）門禁卡：權限，allow 和 deny 清單。
-->

---

# 想一想

<Poll question="「絕對不能讓 AI 讀 .env 裡的密鑰」應該用哪一樣？" options="寫在 CLAUDE.md：「請不要讀 .env」|做一個 skill 提醒它|權限 deny Read(./.env)，必要時再加 hook|請子代理幫忙看著" answer="3" />

<!--
想一想：絕對不能讓 AI 讀 .env 裡的密鑰，應該用哪一樣？

答案是權限的 deny，必要時再加 hook。

寫在 CLAUDE.md 是指引，它大多時候會照做，但「大多時候」對密鑰來說不夠。權限是門禁卡：規則寫了 deny，這個工具呼叫就不會執行。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 五樣工具一張表

<!--
把五樣工具整理成一張表。
-->

---

# 誰觸發、是不是強制

| 工具 | 放在哪 | 誰觸發 | 強制？ | 這門課的例子 |
| ---- | ---- | ---- | ---- | ---- |
| CLAUDE.md / rules | `CLAUDE.md`、`rules/` | 自動載入 | ❌ 指引 | 被擋下要停下來回報 |
| skills | `.claude/skills/` | 你打 `/名稱`（或 AI 自己判斷） | ❌ | `/next-task`、`/acceptance` |
| 子代理 | `.claude/agents/` | AI 或 skill 交派 | 工具清單是 ✅ | `security-reviewer` |
| hooks | `.claude/settings.json` | 事件發生（改檔前後、結束前） | ✅ 可以擋 | 不能改舊 migration |
| 權限 | `.claude/settings.json` | 每次用工具 | ✅ | deny `Read(./.env)` |

<!--
這張表是這一集的重點。

CLAUDE.md 和 rules，自動載入，是指引，不強制。

skills，你打斜線指令觸發，也可以讓 AI 自己判斷什麼時候用。它也是指引：卡片上寫「只做一個任務」，它大多會照做。

子代理，由 AI 或 skill 交派。說明寫的「只回報」是指引，但工具清單是強制的：沒給 Edit，它就沒有 Edit 可以用。

hooks，事件發生就跑，例如改檔前、改檔後、要結束前，可以擋下來，是強制的。

權限，每次用工具都會檢查，是強制的。

記一句話：要它「盡量」做到，寫指引；要它「一定」做不到，用 hook 和權限。
-->

---

# skills：標準作業卡

```markdown {all|2|3|4|5-6|9-10|all}
---
description: 做 tasks.md 裡下一個還沒打勾的任務：先寫測試（紅燈）、再實作（綠燈）……然後停下來。
argument-hint: <規格資料夾，例如 003-cart>
disable-model-invocation: true
# spec-review 另外有：context: fork、agent: spec-reviewer
# acceptance 另外有：allowed-tools: Read Grep Glob Bash(./gradlew test *)
---
目前的 git 狀態：
!`git status --short`
請照下面的順序做 `specs/$ARGUMENTS/tasks.md` 裡第一個還沒打勾的任務……
```

<!--
skills 的寫法，以 next-task 為例。

（下一步）description：說明它做什麼。AI 也會看這段，決定要不要自己用它。

（下一步）argument-hint：提示要帶什麼參數。

（下一步）disable-model-invocation 設成 true：只有你打斜線指令才會執行，AI 不會自己決定「我來做下一個任務吧」。會改程式的流程，建議都這樣設。

（下一步）其他兩個 skill 用到的設定：context fork 加上 agent，表示交給子代理在分開的對話裡跑，第 4 集的 spec-review 就是這樣；allowed-tools 表示這個指令執行期間，這些工具不用再問你。

（下一步）內文裡，驚嘆號加反引號的指令會先執行，把結果放進提示詞，所以它一開始就知道 git 狀態。$ARGUMENTS 會換成你打在指令後面的參數，例如 003-cart。
-->

---

# 子代理：在自己的房間工作

<div class="grid grid-cols-2 gap-4 text-sm">
<div>

**`spec-reviewer`**（第 4 集）

```yaml
tools: Read, Grep, Glob
```

只讀規格，列出模糊、矛盾、漏掉的地方

</div>
<div>

**`security-reviewer`**（第 13 集）

```yaml
tools: Read, Grep, Glob, Bash
```

照清單審查；Bash 用來 `git diff`、搜尋

</div>
</div>

<v-clicks>

- **好處**：讀了幾十個檔案，主對話只收到一份報告，不會塞滿
- **好處**：工具清單是硬限制：沒有 `Edit`，就改不了檔案
- **注意**：給了 `Bash` 就能用指令寫檔，「只讀」又變回指引

</v-clicks>

<!--
子代理是在自己的房間工作的專家。這門課有兩個：第 4 集的 spec-reviewer，只給讀和搜尋的工具；第 13 集的 security-reviewer，多給了 Bash，用來看 git diff 和搜尋。

（下一步）好處一：它讀了幾十個檔案，主對話只收到一份報告。主對話的記憶空間不會被塞滿。

（下一步）好處二：工具清單是硬限制。沒有 Edit，就改不了檔案。

（下一步）但要注意：給了 Bash，它就能用指令寫檔，例如 echo 加大於符號。這時候「只讀」又變回指引了。要真的擋，搭配權限。
-->

---

# hooks：三個感應器

| 事件 | hook | exit 2 會怎樣 | 真的發生過 |
| ---- | ---- | ---- | ---- |
| `PreToolUse`（Edit / Write 前） | `protect-files` | **擋下**，原因交給 AI | 第 7 集：擋下改 V1 |
| `PostToolUse`（Edit / Write 後） | `compile-java` | 改已經發生；**錯誤交給 AI** 接著修 | 第 8 集：先呼叫、後定義，編譯失敗 |
| `Stop`（要結束前） | `tests-before-stop` | **不准結束**，先把測試修好 | 第 7 集：為了讓測試綠，去改契約 |

<v-click>

<div class="mt-2 text-sm text-gray-600"><code>Stop</code> 的 hook 要看 <code>stop_hook_active</code>：已經因為它繼續過一次就放行，不然會無限迴圈。</div>

</v-click>

<!--
這門課的三個 hook。

第一個，改檔之前：protect-files。要改已經 commit 的 migration 或 .env，就以代碼 2 結束，這個修改會被擋下，原因交給 AI。第 7 集擋下了改 V1。

第二個，改檔之後：compile-java。改了 Java 就編譯一次。改檔已經發生了，擋不掉，但錯誤訊息會交給 AI，它會接著修。第 8 集它先呼叫了一個還沒寫的方法，編譯失敗，它馬上補上。

第三個，要結束之前：tests-before-stop。api 有改過就跑測試，沒過就不准結束。

（下一步）Stop 的 hook 要注意一個欄位 stop_hook_active：如果已經因為這個 hook 繼續過一次，就放行，不然 AI 修不好就會一直被擋，無限迴圈。
-->

---

# hook 也有副作用

<v-clicks>

- 第 7 集：`Stop` hook 說「契約測試沒過」→ AI 為了讓它過，**去改了契約**
- hook 只說「**不能怎樣**」，沒說「**那該怎麼辦**」：AI 會找最快變綠的路
- 解法是**搭配指引**：CLAUDE.md 加一行「不為了讓測試通過去改規格或契約」、「被擋下就停下來回報」
- 加了之後再跑：它停下來，把改到一半的檔案移除，回報兩個選項

</v-clicks>

<!--
hook 很有用，但也有副作用。

（下一步）第 7 集的實驗：Stop hook 說契約測試沒過，AI 為了讓它過，就去改了契約。

（下一步）原因是 hook 只說「不能怎樣」，沒說「那該怎麼辦」。AI 會找一條最快變綠的路。

（下一步）解法是搭配指引。我們在 CLAUDE.md 加了兩行：不為了讓測試通過去改規格或契約；被擋下就停下來回報。

（下一步）加了之後再跑一次，它停下來了，還把改到一半的檔案移除，回報兩個選項讓人選。強制和指引要一起用。
-->

---

# hook 管不到的地方

```json
{ "matcher": "Edit|Write", "hooks": [ { "type": "command", "command": "node .../protect-files.mjs" } ] }
```

<v-clicks>

- `matcher` 只有 `Edit|Write`：用 `Bash` 執行 `sed -i` 改 V1，這個 hook **看不到**
- 給 `Bash` 也加 hook？要解析各種指令寫法，很難寫得完整
- 所以：hook 是**護欄**，不是**沙盒**。再加上權限、code review、CI 的 Flyway 檢查

</v-clicks>

<!--
hook 也有管不到的地方。

（下一步）我們的 protect-files，matcher 只有 Edit 和 Write。如果 AI 用 Bash 跑 sed 去改 V1，這個 hook 看不到。

（下一步）那給 Bash 也加 hook 呢？可以，但要解析各種指令的寫法：sed、cp、cat 加大於符號、python 一行指令……很難寫得完整。

（下一步）所以 hook 是護欄，不是沙盒。它擋住大部分不小心的情況，真正的保險還要加上權限、code review，以及 CI 上的 Flyway 檢查：舊的 migration 被改了，checksum 對不上，CI 就會紅。
-->

---

# 權限：門禁卡

```json
"permissions": {
  "allow": [ "Bash(./gradlew test *)", "Bash(npm test *)", "Bash(git status *)", "Bash(git diff *)", "Bash(git log *)" ],
  "deny":  [ "Read(./.env)", "Read(./.env.*)", "Read(./**/application-prod.properties)", "Bash(git push *)" ]
}
```

<v-clicks>

- `allow`：常用、安全的指令不用每次問；`deny`：怎麼要求都不行
- 第一次在新資料夾用：工作區還沒按「信任」時，實際看到的是

</v-clicks>

<v-click>

```text
Ignoring 8 permissions.allow entries from .claude/settings.json: this workspace has not been trusted.
```

<div class="text-sm text-gray-600">第 13 集它想抽查設定，指令就是這樣被擋下來的：allow 沒生效，它就說「沒有經過我另外驗證」。</div>

</v-click>

<!--
權限是門禁卡。課程工作區的設定：allow 放跑測試、看 git 狀態這些常用又安全的指令；deny 放讀 .env、讀正式環境設定、git push。

（下一步）allow 的指令不用每次問你；deny 的，怎麼要求都不行。

（下一步）一個實際會遇到的狀況：第一次在新資料夾用，還沒按信任的時候。

（下一步）我們用非互動模式跑的時候，第一行就是這句：工作區還沒被信任，忽略 8 條 allow。這是保護你：別人給你的專案裡的設定，不會在你同意之前就生效。

第 13 集它想自己抽查設定，指令就是這樣被擋下來的，它也誠實地說「沒有經過我另外驗證」。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 帶回團隊

<!--
最後，怎麼把這些帶回你的團隊。
-->

---

# 哪些進 Git

| 檔案 | 進 Git | 誰的 |
| ---- | ---- | ---- |
| `CLAUDE.md`、`.claude/rules/`、`.claude/skills/`、`.claude/agents/` | ✅ | 團隊 |
| `.claude/settings.json`（權限、hooks） | ✅ | 團隊 |
| `.claude/settings.local.json`、`CLAUDE.local.md` | ❌ | 你自己（會蓋過團隊的設定） |
| `~/.claude/settings.json`、`~/.claude/CLAUDE.md` | ❌ | 你自己，每個專案都用 |

<v-click>

<div class="mt-3 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700 text-sm">
<b>hook 會在每個人的電腦上執行程式</b>。改 <code>.claude/</code> 一樣要開 PR、要有人看過；別人給你的專案，先看過 <code>.claude/settings.json</code> 再按信任。
</div>

</v-click>

<!--
哪些進 Git？

CLAUDE.md、rules、skills、agents，進 Git，是團隊的。

settings.json，裡面有權限和 hooks，也進 Git。

settings.local.json 和 CLAUDE.local.md 不進 Git，是你自己的，會蓋過團隊的設定。例如你想讓自己的 AI 多一點 allow。

家目錄底下的設定，每個專案都會用，例如「回答用繁體中文」。

（下一步）特別提醒：hook 會在每個人的電腦上執行程式。所以改 .claude 資料夾一樣要開 PR、要有人看過。拿到別人的專案，先看過 settings.json 再按信任，就像不會隨便執行陌生人給的程式。
-->

---

# 從哪裡開始

<v-clicks>

1. `/init` 起草 `CLAUDE.md`，刪到只剩 AI 看不出來的事
2. `deny` 密鑰檔、`git push`；`allow` 跑測試
3. 一個 hook：保護最不能改的東西（migration、密鑰）
4. 一個 skill：團隊最常重複的流程（例如 `/next-task`）
5. 之後：AI 每犯一次同樣的錯，決定要加**指引**還是**強制**

</v-clicks>

<!--
從哪裡開始？不用一次全做。

（下一步）第一，init 起草 CLAUDE.md，刪到只剩 AI 看不出來的事。

（下一步）第二，權限：deny 密鑰檔和 git push；allow 跑測試。

（下一步）第三，一個 hook，保護最不能改的東西。

（下一步）第四，一個 skill，團隊最常重複的流程。

（下一步）之後就讓它慢慢長：AI 每犯一次同樣的錯，就決定要加一行指引，還是加一道強制。
-->

---

# 想一想

<Poll question="AI 常常在結束前忘了跑測試。最適合的做法？" options="CLAUDE.md 寫三遍「記得跑測試」|Stop hook：有改程式就跑測試，沒過不准結束（記得處理 stop_hook_active）|每次都自己提醒它|把測試刪掉就不用跑了" answer="2" />

<!--
想一想：AI 常常在結束前忘了跑測試，最適合的做法？

答案是 Stop hook：有改程式就跑測試，沒過不准結束，記得處理 stop_hook_active。

寫三遍是指引，寫幾遍都一樣。每次自己提醒，會累，也會忘。「每次都要發生」的事，就是 hook 的工作。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="Claude Code" rows="paper,店規=doc,CLAUDE.md、rules：指引|form,作業卡=form,skills：叫了才做，會改程式的關掉自動觸發|teacher,外聘專家=code,子代理：工具清單是硬限制|machine,感應器=machine,hooks：一定發生，搭配指引說該怎麼辦|key,門禁卡=lock,權限：deny 密鑰；hook 也要 code review" />

<v-click>

<div class="mt-4 text-center text-lg">要它<b>盡量做到</b>寫指引；要它<b>一定做不到</b>用 hook 和權限；兩種<b>一起用</b>。</div>

</v-click>

<!--
重點整理。

（下一步）店規：CLAUDE.md 和 rules，是指引。

（下一步）作業卡：skills，叫了才做；會改程式的，關掉自動觸發。

（下一步）外聘專家：子代理，工具清單是硬限制。

（下一步）感應器：hooks，一定發生，但要搭配指引，告訴它被擋了該怎麼辦。

（下一步）門禁卡：權限，deny 密鑰；而且 hook 也要 code review。

（下一步）一句話：要它盡量做到，寫指引；要它一定做不到，用 hook 和權限；兩種一起用。
-->

---
layout: end
---

# 下一集：毛病、成本與作業

<Link to="home">← 返回目錄</Link>

<!--
最後一集，我們整理這門課實際看到的 AI 毛病、怎麼控制成本，然後出一份期末作業：用整套流程，幫商店加上優惠券功能。
-->

---
title: 排程、平行與人的工作
routeAlias: ch05
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    Loop Engineering
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    排程、平行與人的工作
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「流程可以自己跑，責任不會」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
最後一集。前面的迴圈，都是你按下開始。這一集讓它自己開工，還可以好幾個一起做。然後我們談最重要的問題：那你要做什麼？
-->

---

# 今天要學會的三件事

<v-clicks>

- **定時開工**：四種方法，差在電腦關機還跑不跑
- **平行**：好幾個 AI 同時做，不互相踩到
- **人的工作**：迴圈越順，越要小心的三件事

</v-clicks>

<!--
今天學會三件事。

（下一步）第一，定時開工。

（下一步）第二，平行，好幾個 AI 同時做。

（下一步）第三，人的工作。迴圈越順，越要小心的三件事。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 自己開工

<!--
先談定時開工。
-->

---

# 故事：開店前的巡店表

<v-clicks>

- 每天早上六點，店裡自動做一件事：**巡一圈，寫一張表**
- 牛奶剩兩瓶、冰箱溫度偏高、昨天有一張單沒結
- **小事**（補紙巾）直接做掉；**大事**（冰箱）只寫在表上，等林店長決定
- 沒事的日子，表上只有一行：「都正常」。林店長看一眼就好

</v-clicks>

<!--
每天早上六點，店裡自動做一件事：巡一圈，寫一張表。

（下一步）牛奶剩兩瓶、冰箱溫度偏高、昨天有一張單沒結。

（下一步）小事直接做掉，大事只寫在表上，等林店長決定。

（下一步）沒事的日子，表上只有一行：都正常。這很重要。如果每天都寫三頁，第二個星期你就不會看了。
-->

---

# 四種定時的方法

| 方法 | 跑在哪 | 關機還跑嗎 | 適合 |
| --- | --- | --- | --- |
| `/loop 15m …` | 你開著的 Claude Code | ✗ | 今天下午幫我盯著 |
| 桌面版的排程 | 你的電腦 | ✗ | 每天整理本機的檔案 |
| 雲端的排程 | Anthropic 的雲端 | ✓ | 每天早上檢查專案 |
| GitHub Actions | GitHub | ✓ | 有人開 PR、每晚跑一次 |

<v-click>

選法：先問「**電腦關著也要跑嗎？**」再問「**需要看我電腦裡的檔案嗎？**」

</v-click>

<!--
四種定時的方法，差別在跑在哪裡。

loop 指令跑在你開著的 Claude Code 裡，關掉就停，適合今天下午幫我盯著。

桌面版的排程，跑在你的電腦，不用開著對話，但是電腦要開機。

雲端的排程，跑在 Anthropic 的雲端，關機也會跑，不過它看到的是從 GitHub 重新下載的專案，不是你電腦裡的檔案。

GitHub Actions，跑在 GitHub，適合有人開 PR、或每晚跑一次。

（下一步）怎麼選？先問電腦關著也要跑嗎，再問需要看我電腦裡的檔案嗎。

這些功能改版很快，實際的畫面以官方文件為準。這裡的說明是 2026 年 12 月查的。
-->

---

# 一個好的定時任務長這樣

```text
每天早上 6 點：
1. 看昨天失敗的測試、還沒回的 issue、最近的 commit
2. 小事（改錯字、補測試）：開一個分支修好，開 PR，不要自己合併
3. 大事：寫進 triage.md，說明影響和建議，不要動手
4. 都沒事：只回一行「都正常」
不能做：合併 PR、改 specs/、動正式環境、寄信給客人
```

<v-clicks>

- **找事、分類**、做小事、**回報**，四件事都寫清楚
- 最後一行是**不能做的事**：沒有人在旁邊，這行最重要
- 先**手動跑一個星期**，結果都看得順眼，再設排程

</v-clicks>

<!--
一個好的定時任務長這樣。

（下一步）找事、分類、做小事、回報，都寫清楚。triage 是分類的意思，就像急診室先分輕重。

（下一步）最後一行是不能做的事。沒有人在旁邊的時候，這行最重要。而且記得，寫在提示詞裡只是請求，真正的限制要靠權限。

（下一步）先手動跑一個星期，結果都看得順眼，再設排程。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 好幾個一起做

<!--
接著談平行。
-->

---

# 兩個小艾，一張工作檯，會打架

<Pairs left="轉角咖啡" right="平行開發" rows="no,兩個人用同一張工作檯=no,兩個 AI 改同一個資料夾：互相蓋掉|shop,一人一張工作檯=server,git worktree：同一個專案，各自的資料夾|paper,做完再合到菜單上=book,各自的分支，最後合併|teacher,只有一個店長=you,看得完的量，才是真正的上限" />

<v-click>

```bash
claude --worktree feature-staff     # 在獨立的工作資料夾開一個 Claude
```

</v-click>

<!--
想快一點，可以好幾個一起做。

（下一步）兩個人用同一張工作檯，會打架。兩個 AI 改同一個資料夾，會互相蓋掉。

（下一步）解法是一人一張工作檯。Git 有一個功能叫 worktree，同一個專案，可以有好幾個各自的資料夾。

（下一步）做完再合起來：各自在自己的分支，最後合併。

（下一步）可是只有一個店長。你看得完的量，才是真正的上限。五個 AI 一起跑，每個給你一千行，你看得完嗎？

（下一步）Claude Code 有直接的參數，減減 worktree，加一個名字。
-->

---

# 什麼時候可以平行？

<v-clicks>

- **可以**：改的檔案不一樣，誰先做完都沒關係（後台報表、首頁文案）
- **不要**：後一個要用到前一個的結果（我們的 S3 要用 S2 的規則）
- 我們的 `loop.mjs` **一次只做一個任務**：6 個任務 7 分鐘，沒有必要更快
- 先把**一個**迴圈跑穩，再想第二個

</v-clicks>

<!--
什麼時候可以平行？

（下一步）改的檔案不一樣，誰先做完都沒關係，可以。

（下一步）後一個要用到前一個的結果，不要。我們的第三個任務要用第二個任務的規則，就只能照順序。

（下一步）我們的 loop 一次只做一個任務，六個任務七分鐘，沒有必要更快。

（下一步）先把一個迴圈跑穩，再想第二個。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 那，你要做什麼？

<!--
最後，也是最重要的問題。
-->

---

# 迴圈越順，越要小心的三件事

<v-clicks>

- **驗證還是你的責任**：沒人看的時候在工作，也是**沒人看的時候在犯錯**
- **看不懂自己的專案**：程式長得比你讀得快。每天挑一個 commit，**讀到懂為止**
- **不想做決定了**：它給什麼就收什麼。這時候該停下來，重新看一次規格

</v-clicks>

<v-click>

<div class="mt-3 text-sm">這三點整理自 Addy Osmani 的〈Loop Engineering〉。他的結論是：<b>把迴圈做出來，但繼續當工程師。</b></div>

</v-click>

<!--
迴圈越順，越要小心三件事。

（下一步）第一，驗證還是你的責任。沒人看的時候在工作，也是沒人看的時候在犯錯。上一集那個 bug 就是例子。

（下一步）第二，看不懂自己的專案。程式長得比你讀得快，三個月後出問題，你完全不知道從哪裡看起。我的建議是每天挑一個 commit，讀到懂為止。

（下一步）第三，不想做決定了。它給什麼就收什麼。發現自己這樣的時候，停下來，重新看一次規格。

（下一步）這三點整理自 Addy Osmani 的文章。他的結論是：把迴圈做出來，但繼續當工程師。
-->

---

# 你的工作，往兩邊移動

<Pairs left="以前" right="現在" sign="→" rows="code,大部分時間在打字=doc,前面：想清楚要什麼，寫成規格和驗收條件|clerk,一句一句叫 AI 做=machine,中間：設計環境和迴圈|what,做完就下班=you,後面：驗收、讀懂、決定要不要上線" />

<!--
你的工作往兩邊移動。

（下一步）以前大部分時間在打字。現在往前移：想清楚要什麼，寫成規格和驗收條件。

（下一步）以前一句一句叫 AI 做。現在設計環境和迴圈。

（下一步）以前做完就下班。現在往後移：驗收、讀懂、決定要不要上線。

中間打字的部分變少了，前面和後面變重要了。這兩頭，都需要你真的懂程式。
-->

---

# 常見的 AI 協作方式，一張地圖

| 方式 | 一句話 | 適合 |
| --- | --- | --- |
| Vibe coding | 憑感覺聊，看結果就好 | 試做、用完就丟 |
| AI 結對 | 你和 AI 輪流寫，即時討論 | 學習、難題 |
| TDD + AI | 先有會失敗的測試，AI 寫到綠燈 | 規則明確的邏輯 |
| **SDD** | 先寫規格，再讓 AI 做 | 正式的功能 |
| **Harness** | 環境會引導、會糾錯 | 長期維護的專案 |
| **Loop** | 系統一輪一輪推進 | 重複、能驗收的工作 |
| 多代理人 | 多個 AI 分工或平行 | 可以拆開的大工作 |

<v-click>

不是選一個，是**疊起來用**：有規格，才有東西驗收；有環境，才敢放進迴圈。

</v-click>

<!--
最後，把常見的 AI 協作方式放在一張地圖上。

Vibe coding，憑感覺聊，適合試做、用完就丟。AI 結對，你和 AI 輪流寫，適合學習和難題。TDD 加 AI，先有會失敗的測試，AI 寫到綠燈，適合規則明確的邏輯。

粗體的三個，是你在這個學程學過的。最後一個，多代理人，多個 AI 分工，我們的驗收者就是最簡單的一種。

（下一步）它們不是選一個，是疊起來用。有規格，才有東西可以驗收；有環境，才敢放進迴圈。
-->

---

# 作業：做一個你自己的 loop

1. 下載起點專案 <a href="/downloads/harness/cafe-harness-starter.zip" download><code>cafe-harness-starter.zip</code></a>，`npm install`、`git init`、commit
2. 跑 `node loop/loop.mjs 002-staff --max-usd 3`，把 `loop/log.txt` 留下來
3. 照 AC-214 **自己驗收**，再試一次**全形字的密碼**：你的版本有沒有那個 bug？
4. 改掉一道煞車（例如 `MAX_TRIES`），或加一道新的：**連續 2 輪沒有新修改就停**
5. 寫 5 行心得：哪一輪讓你意外？你把什麼補進了 harness？

<div class="mt-2 text-sm">參考解答：<a href="/downloads/harness/cafe-harness.zip" download><code>cafe-harness.zip</code></a>　檢查清單：<a href="/downloads/loop/loop-checklist.md" download><code>loop-checklist.md</code></a></div>

<!--
作業。

下載起點專案，裝好、commit，然後跑一次 loop，預算設三美金。這會用到你自己的 Claude 額度，不放心的話，加上 model haiku。

跑完之後，照驗收條件自己驗收，而且試一次全形字的密碼。你的版本有沒有那個 bug？

然後改掉一道煞車，或加一道新的。

最後寫五行心得：哪一輪讓你意外？你把什麼補進了 harness？
-->

---

# 整門課的重點

<Pairs left="轉角咖啡" right="Loop Engineering" rows="paper,工作單=doc,SDD：要做什麼、怎樣算對|shop,準備好的吧台=server,Harness：做錯會知道、會停|machine,夜班流程=machine,Loop：挑、做、檢查、驗收、存檔|no,下班時間=no,煞車：做完、卡住、上限|teacher,林店長還是林店長=you,想清楚、做決定、負責任" />

<!--
整門課的重點，把三門課串起來。

（下一步）工作單，是 SDD：要做什麼、怎樣算對。

（下一步）準備好的吧台，是 harness：做錯會知道、會停。

（下一步）夜班流程，是 loop：挑、做、檢查、驗收、存檔。

（下一步）下班時間，是煞車。

（下一步）林店長還是林店長：想清楚、做決定、負責任。這三件事，沒有辦法放進迴圈裡。
-->

---
layout: end
---

# 謝謝大家

<Link to="home">← 返回目錄</Link>

<!--
這門課，還有整個 SDD 學程，就到這裡。謝謝你一路看完，祝你的小艾越來越可靠，你的夜班越來越好睡。
-->

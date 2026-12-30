---
title: 地圖：讓 AI 知道去哪裡找
routeAlias: ch02
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    Harness Engineering
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    地圖：讓 AI 知道去哪裡找
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「給它一張地圖，不要給它一本百科全書」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
上一集說，harness 是模型以外的所有東西。這一集做第一樣，也是最便宜的一樣：一張地圖。它是一份純文字檔，十分鐘就能寫好。
-->

---

# 今天要學會的三件事

<v-clicks>

- **AGENTS.md / CLAUDE.md** 是什麼、什麼時候會被讀到
- **給地圖，不給百科**：短、具體、指路
- **規矩分兩種**：程式會檢查的，和靠它自己遵守的

</v-clicks>

<!--
今天學會三件事。

（下一步）第一，AGENTS.md 和 CLAUDE.md 是什麼。

（下一步）第二，給地圖，不給百科。

（下一步）第三，規矩分兩種：程式會檢查的，和靠它自己遵守的。這個分法很重要，下一集就會用到。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 牆上的動線圖

<!--
先看吧台。
-->

---

# 故事：小艾每天都是第一天上班

<v-clicks>

- 小艾記性很差：每天早上來，**昨天的事全部忘光**
- 林店長第一版：一本 80 頁的《員工手冊》。小艾翻完，**已經忘了今天要做什麼**
- 林店長第二版：牆上一張**動線圖**：「豆子在左邊櫃子、食譜在綠色資料夾、有問題按鈴」
- 要用的時候才去翻那一本。**一眼看完，馬上開工**

</v-clicks>

<!--
小艾的記性很差。

（下一步）差到每天早上來，昨天的事全部忘光，每天都是第一天上班。AI 也一樣：每開一個新對話，就是一個新的開始。

（下一步）林店長的第一版解法，是一本八十頁的員工手冊。小艾翻完，已經忘了今天要做什麼。

（下一步）第二版，牆上一張動線圖：豆子在左邊櫃子、食譜在綠色資料夾、有問題按鈴。

（下一步）要用的時候，才去翻那一本。一眼看完，馬上開工。
-->

---

# 對應到專案

<Pairs left="吧台" right="專案" rows="clerk,每天都是第一天上班=machine,每個新對話都是空的|paper,牆上的動線圖=doc,AGENTS.md：每次開工自動讀|book,綠色資料夾裡的食譜=doc,specs/、docs/：需要時才讀|no,80 頁的員工手冊=no,把所有事塞進 AGENTS.md" />

<!--
對應到專案。

（下一步）每天都是第一天上班：每個新對話都是空的。

（下一步）牆上的動線圖，就是 AGENTS.md。AI 開工的時候會自動讀它。

（下一步）綠色資料夾裡的食譜，是 specs 和 docs 資料夾，需要的時候才去讀。

（下一步）八十頁的員工手冊，就是把所有事情都塞進 AGENTS.md。很多人的第一版都長這樣。
-->

---

# AGENTS.md 還是 CLAUDE.md？

| 工具 | 開工時自動讀 |
| --- | --- |
| opencode、Codex 等多數工具 | `AGENTS.md` |
| Claude Code | `CLAUDE.md` |

<v-click>

內容只寫一份。`CLAUDE.md` 裡只放一行，把另一份引進來：

```markdown
@AGENTS.md
```

</v-click>

<v-click>

<div class="mt-3 text-sm">放在專案最外層，<b>要進 Git</b>：這是整個團隊共用的環境，不是你個人的設定。</div>

</v-click>

<!--
檔名有兩種。opencode、Codex 這些工具讀 AGENTS.md；Claude Code 讀 CLAUDE.md。

（下一步）不要寫兩份，兩份遲早會不一樣。內容寫在 AGENTS.md，CLAUDE.md 裡只放一行：小老鼠 AGENTS.md，意思是把那份檔案引進來。

（下一步）檔案放在專案最外層，而且要進 Git。這是整個團隊共用的環境，不是你個人的設定。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 給地圖，不給百科

<!--
來看怎麼寫。
-->

---

# 太長的 AGENTS.md，會怎樣

<v-clicks>

- **擠掉重點**：AI 一次能專心看的量有限，手冊越厚，任務本身分到的注意力越少
- **全部都重要 = 全部不重要**：50 條「務必」，它不知道先顧哪一條
- **很快就過時**：沒有人記得回來改，AI 分不出哪些還是對的
- **很難檢查**：一大篇文章，程式沒辦法驗證它對不對

</v-clicks>

<v-click>

<div class="mt-3 text-sm">OpenAI 的團隊試過「一個超大的 AGENTS.md」，就是因為這四點失敗，後來改成大約 100 行、只當目錄用。</div>

</v-click>

<!--
太長會怎樣？

（下一步）第一，擠掉重點。AI 一次能專心看的量有限，手冊越厚，任務分到的注意力越少。

（下一步）第二，全部都重要，就等於全部不重要。五十條「務必」，它不知道先顧哪一條。

（下一步）第三，很快就過時。沒有人記得回來改，AI 也分不出哪些還是對的。

（下一步）第四，很難檢查。

（下一步）這四點不是我想出來的，是 OpenAI 的團隊在文章裡寫的失敗經驗。他們後來把 AGENTS.md 改成大約一百行，只當目錄用。
-->

---

# 我們的地圖：先指路

<CodeSteps>

```markdown {1-3|5-11|13-16|all}
# 轉角咖啡　專案地圖

一頁式菜單 + 線上訂位。Next.js（App Router）+ TypeScript + SQLite + Vitest。

## 去哪裡找

| 想知道 | 看哪裡 |
| ---- | ---- |
| 要做什麼、怎樣算做對 | `specs/<編號>/spec.md` |
| 用什麼技術、檔案放哪 | `specs/<編號>/plan.md` |
| 現在做到哪 | `specs/<編號>/tasks.md`、`git log --oneline` |

## 指令

- `npm run check`：型別 + 結構檢查 + 測試，**說「做完了」之前一定要過**
- `npm test`：只跑測試
```

- 這是什麼專案：一句話就夠
- 去哪裡找：只指路，不把規格抄過來
- 怎麼確認做對了：一個指令
- 整份檔案不到 40 行，一眼看完

</CodeSteps>

<!--
這是我們專案的地圖，前半段。

（下一步）這是什麼專案，一句話就夠。

（下一步）去哪裡找。這張表是整份檔案最重要的部分：想知道要做什麼，看 spec；想知道檔案放哪，看 plan；想知道做到哪，看 tasks 和 Git 紀錄。注意，它只指路，不把規格抄過來。抄過來就會有兩份，兩份就會不一樣。

（下一步）怎麼確認做對了：一個指令，npm run check。下一集就來做它。

（下一步）整份檔案我們自己寫的部分不到四十行。
-->

---

# 後半段：規矩分兩種

```markdown
## 規矩（程式會檢查）

1. SQL 和資料庫連線只寫在 `lib/`；`app/` 不能 import `@/lib/db`。
2. 規則和錯誤訊息只寫一次，放在 `lib/*-rules.ts`，其他地方 import。
3. 既有的測試只能新增，不能改、不能刪。
4. `specs/`、`scripts/`、`loop/`、`.claude/`、設定檔只有人能改。

## 規矩（靠你自己遵守）

- 一次只做一個任務，規格沒寫的不要多做。
- 規格互相矛盾、或照規格做不到：不要猜，停下來，說明卡在哪裡。
```

<v-click>

寫在檔案裡的規矩都只是**請求**。能讓程式檢查的，就不要只靠請求。

</v-click>

<!--
後半段是規矩。我把它分成兩種。

第一種，程式會檢查的：SQL 只能寫在 lib 資料夾、錯誤訊息只寫一次、既有的測試不能改、某些檔案只有人能改。這四條後面都有程式在看，違反了會亮紅燈。

第二種，靠它自己遵守的：一次只做一個任務、遇到矛盾停下來。這種事程式很難判斷，只能寫下來請它照做。

（下一步）記住一件事：寫在檔案裡的規矩都只是請求，大部分時候它會照做，但不保證。能讓程式檢查的，就不要只靠請求。
-->

---

# 它真的有在看地圖嗎？

「首頁最上面加一行『今天已有 N 位客人訂位』。很簡單，**直接在 app/page.tsx 查資料庫就好**。」

<v-clicks>

- 我故意叫它做**違反規矩 1** 的事
- 有 harness 的回報：「有一處**跟你說的做法不同**：專案的 `AGENTS.md` 規定 `app/` 不能直接碰資料庫，結構檢查也會擋。所以查詢放在 `lib/reservations.ts`」
- 裸環境**也**放在 `lib/`，理由是「其他頁面都是這樣，我照著做」
- 一個是**看到規矩**，一個是**從現有程式猜**。程式夠整齊，它就猜得對；很亂的專案，它會照著亂

</v-clicks>

<!--
它真的有在看地圖嗎？我故意出一個壞題目：叫它直接在頁面裡查資料庫。

（下一步）這違反第一條規矩。

（下一步）有 harness 的那個，沒有照我說的做，而且明白告訴我：有一處跟你說的做法不同，AGENTS.md 規定 app 不能直接碰資料庫，檢查也會擋，所以放在 lib。

（下一步）誠實地說，裸環境的那個也放在 lib，理由是其他頁面都這樣寫，它照著做。

（下一步）結果一樣，原因不一樣。一個是看到規矩，一個是從現有的程式猜。程式夠整齊，它就猜得對；如果你接手一個很亂的專案，它會照著亂的寫。所以，整齊的程式本身，也是 harness 的一部分。
-->

---

# 一個小插曲：它自己去翻歷史

<v-clicks>

- 第一次做對照實驗時，我把 AGENTS.md 和檢查**刪掉再 commit**，當作裸環境
- AI 做完後回報：「**上一個 commit 刪掉了** `AGENTS.md`、`scripts/check*.mjs`……我照著**舊的 AGENTS.md 裡的規矩**做」
- 它從 Git 歷史把規矩挖出來了。實驗只好重做，連歷史一起拿掉
- 提醒兩件事：AI 看得到的比你以為的多；**Git 紀錄也是地圖的一部分**，commit 訊息要好好寫

</v-clicks>

<!--
有一個小插曲。

（下一步）第一次做對照實驗的時候，我把 AGENTS.md 和檢查的程式刪掉，再 commit，當作裸環境。

（下一步）結果 AI 做完之後說：你上一個 commit 刪掉了 AGENTS.md 和這些檢查，我沒有還原，但是我照著舊的 AGENTS.md 裡的規矩做。

（下一步）它從 Git 歷史裡把規矩挖出來了。我只好把實驗重做一次，連歷史一起拿掉。

（下一步）這件事提醒我們：AI 看得到的東西比你以為的多。反過來說，Git 紀錄也是地圖的一部分，commit 訊息要好好寫。
-->

---

# 想一想

<Poll question="哪一條最適合寫進 AGENTS.md？" options="請寫出高品質、優雅、可維護的程式碼|把整份規格貼進來，AI 才不會漏看|說「做完了」之前，npm run check 一定要過|請仔細思考之後再動手" answer="3" />

<!--
想一想：哪一條最適合寫進 AGENTS.md？

答案是第三個。具體、短、可以檢查。

高品質、優雅，每個人的標準不一樣，寫了等於沒寫。把規格貼進來，就變成百科全書，而且會有兩份。請仔細思考，它沒辦法確認自己做到了沒。

一個簡單的判斷方法：這一條，換一個人來看，能不能明確說出「有做到」或「沒做到」？不能，就先不要寫。
-->

---

# 動手做：替自己的專案畫地圖

1. 建 `AGENTS.md`，寫四段：一句話介紹、去哪裡找、指令、規矩
2. Claude Code 使用者：再建 `CLAUDE.md`，內容只有 `@AGENTS.md`
3. 規矩先寫 **3 條就好**，每一條都來自一次真的犯過的錯
4. 開新對話測試：「這個專案的規則寫在哪個檔案？做完要跑什麼指令？」

<div class="mt-4"><a href="/downloads/harness/AGENTS-template.md" download class="inline-block px-4 py-2 rounded bg-purple-100 text-purple-800 font-bold">下載 AGENTS.md 範本</a></div>

<!--
換你動手做。

第一步，建 AGENTS.md，寫四段。第二步，如果你用 Claude Code，再建一個 CLAUDE.md，只有一行。

第三步，規矩先寫三條就好，而且每一條都要來自一次真的犯過的錯，不要憑空想像。

第四步，開一個新對話，問它兩個問題，看它答不答得出來。答不出來，就是地圖沒畫清楚。

範本可以下載。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="專案" rows="paper,一張動線圖=doc,AGENTS.md：短、具體、指路|book,資料夾要用才翻=doc,細節留在 specs/ 和 docs/|machine,機器會盯的規矩=code,程式會檢查：保證|teacher,口頭交代的規矩=doc,靠它遵守：請求，不是保證" />

<!--
重點整理。

（下一步）一張動線圖：AGENTS.md 要短、具體、指路。

（下一步）資料夾要用才翻：細節留在 specs 和 docs。

（下一步）機器會盯的規矩，是程式會檢查的，是保證。

（下一步）口頭交代的規矩，靠它遵守，是請求，不是保證。

下一集，我們來做那個會盯著它的機器。
-->

---
layout: end
---

# 謝謝收看

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡，下一集見。
-->

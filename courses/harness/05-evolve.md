---
title: 越用越好的 Harness
routeAlias: ch05
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    Harness Engineering
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    越用越好的 Harness
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「同一個錯，只准犯一次」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
最後一集。地圖、感測器、圍欄都有了。但是 harness 不是裝一次就好，它要跟著專案一起長大，有時候也要變小。
-->

---

# 今天要學會的三件事

<v-clicks>

- **一個錯誤，變成一條規則**：放在哪一層最好
- **第二雙眼睛**：寫的人和驗收的人分開
- **太嚴了怎麼辦**：harness 也要減肥

</v-clicks>

<!--
今天學會三件事。

（下一步）第一，怎麼把一個錯誤變成一條規則，放在哪一層最好。

（下一步）第二，第二雙眼睛：寫的人和驗收的人分開。

（下一步）第三，太嚴了怎麼辦。harness 也要減肥。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 同一個錯，只准犯一次

<!--
先看故事。
-->

---

# 故事：林店長的「再也不要」筆記本

<v-clicks>

- 小艾把冰拿鐵做成熱的。林店長沒有罵，翻開筆記本問：「**少了什麼，才會發生？**」
- 點單條上，「冰」字太小 → **改點單條**：冰的用藍色
- 一個月後，同樣的錯**沒有再發生過**
- 半年後，筆記本翻開一看，有三條規矩**早就用不到了** → 劃掉

</v-clicks>

<!--
小艾把冰拿鐵做成熱的。

（下一步）林店長沒有罵，翻開一本筆記本，上面寫著「再也不要」。他問的不是「你怎麼這麼粗心」，而是「少了什麼，才會發生」。

（下一步）答案是點單條上的冰字太小。所以改點單條，冰的用藍色。

（下一步）一個月後，同樣的錯沒有再發生過。

（下一步）半年後翻開筆記本，有三條規矩早就用不到了，劃掉。這一步很多人會忘。
-->

---

# 錯了之後，問這一句

<div class="text-center my-5" style="font-size: 1.5rem; font-weight: 900;">「環境裡<span style="color: #5eada0;">少了什麼</span>，它才會犯這個錯？」</div>

| 它犯的錯 | 少了什麼 | 補在哪裡 |
| --- | --- | --- |
| 不知道要跑哪個指令 | 地圖沒寫 | `AGENTS.md` 加一行 |
| 照自己的意思猜營業時間 | 規格沒寫 | 改 `spec.md`，不是改 harness |
| 又在頁面裡寫 SQL | 沒有東西會亮燈 | 加一條結構檢查 |
| 說做完了，測試卻沒過 | 沒有關卡 | Stop hook |
| 每次都重複同一套步驟 | 沒有標準流程 | 寫成 skill |

<!--
AI 犯錯之後，不要急著重下提示詞，先問這一句：環境裡少了什麼，它才會犯這個錯？

不知道要跑哪個指令，是地圖沒寫，加一行。

照自己的意思猜營業時間，這是規格沒寫，要改的是規格，不是 harness。這兩個要分清楚。

又在頁面裡寫 SQL，是沒有東西會亮燈，加一條檢查。

說做完了，測試卻沒過，是沒有關卡，加 Stop hook。

每次都要重複交代同一套步驟，就寫成 skill，也就是自訂的指令。
-->

---

# 往「不會忘」的那一層放

<v-clicks>

1. **口頭提醒**：這次有效，下次就忘了
2. **寫進 `AGENTS.md`**：大部分時候有效
3. **寫成檢查**：做錯一定會知道
4. **改掉結構**：讓錯誤**根本做不出來**

</v-clicks>

<v-click>

<div class="mt-3">例：「API 回傳的手機要遮住」。與其提醒，不如讓 <code>lib/</code> 的查詢函式<b>只回傳遮過的手機</b>，頁面想漏也沒有東西可以漏。</div>

</v-click>

<!--
同一條規則，可以放在四層，越後面越不會忘。

（下一步）第一層，口頭提醒，這次有效，下次就忘了。

（下一步）第二層，寫進 AGENTS.md，大部分時候有效。

（下一步）第三層，寫成檢查，做錯一定會知道。

（下一步）第四層，改掉結構，讓錯誤根本做不出來。

（下一步）舉例：店長看訂位的 API，手機要遮住中間四碼。與其一直提醒，不如讓 lib 裡的查詢函式只回傳遮過的手機，頁面想漏也沒有東西可以漏。

不是每一條都要做到第四層。第一次犯，寫進 AGENTS.md；犯第二次，就值得寫成檢查。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 第二雙眼睛

<!--
接著加上第二雙眼睛。
-->

---

# 寫的人，不要自己打分數

<v-clicks>

- 自己寫的東西，**自己很難看出問題**：AI 也一樣，它會覺得自己寫得很合理
- 解法：開**另一個全新的對話**來驗收，它不知道「當初為什麼這樣寫」，只看規格和程式
- Claude Code 可以把它存成一個角色：`.claude/agents/verifier.md`
- 給它的工具**只能讀**：驗收的人不能順手改

</v-clicks>

<!--
寫的人，不要自己打分數。

（下一步）自己寫的東西，自己很難看出問題，AI 也一樣。

（下一步）解法是開另一個全新的對話來驗收。它不知道當初為什麼這樣寫，只看規格和程式，所以不會幫自己找理由。

（下一步）在 Claude Code 裡，可以把這個角色存成一個檔案，叫做子代理。

（下一步）給它的工具只能讀。驗收的人如果可以順手改，就又變成自己改自己的考卷了。
-->

---

# verifier.md：三個重點

```markdown
---
name: verifier
description: 對照規格驗收剛做完的一個任務。只讀不改。
tools: Read, Grep, Glob, Bash(git diff *), Bash(git status *), Bash(npm run check)
---
你是驗收的人，程式不是你寫的。你的工作是找出「跟規格不一樣」的地方，不是稱讚。
…
3. 逐條檢查：任務列的每一條 AC，測試是不是真的測到那個情境？預期值跟規格一樣嗎？
4. 規格沒寫的建議（命名、風格、「可以更好」）不算問題，不要列。

只有「違反規格」或「測試沒有真的測到」才算不通過，並且要寫檔名、行號、規格的編號。
```

<v-click>

第 4 點很重要：叫 AI 找問題，它**一定找得到**。先講清楚什麼**不算**問題。

</v-click>

<!--
這是我們的 verifier。三個重點：只能讀；任務是找跟規格不一樣的地方，不是稱讚；要寫出檔名、行號和規格的編號。

（下一步）第四點特別重要。你叫 AI 找問題，它一定找得到，就算沒問題，它也會說「這個命名可以更好」。如果每次都退件，就永遠做不完。所以先講清楚什麼不算問題。
-->

---

# 想一想

<Poll question="verifier 每次都說「建議把函式名稱改得更清楚」，結果一直退件。該怎麼改？" options="照它說的改到它滿意|不要驗收了|在 verifier 裡寫清楚：只有違反規格才算不通過，風格建議不要列|換一個更嚴格的模型" answer="3" />

<!--
想一想：verifier 一直因為命名退件，怎麼辦？

答案是第三個，改 verifier 的規則，講清楚什麼才算不通過。

這也是 harness engineering：感測器太敏感，一直亂叫，就要調整感測器，而不是叫大家忍耐。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# harness 也要減肥

<!--
最後，談談太多的問題。
-->

---

# 太嚴的 harness，長什麼樣子

<v-clicks>

- **正常的工作也被擋**：我自己改規格和測試，檢查也亮紅燈，因為它分不出是人改的還是 AI 改的 → 解法是「人先改、先 commit」
- **一直問**：每個指令都要按同意，你很快就看都不看
- **檢查越來越慢**：從 3 秒變 3 分鐘，AI 就不想跑了
- **規矩過時**：模型變強、專案改了，有些規矩只剩下佔位子

</v-clicks>

<!--
太嚴的 harness 長什麼樣子？

（下一步）正常的工作也被擋。這是我真的碰到的：我自己改規格和測試，檢查也亮紅燈，因為它分不出是人改的還是 AI 改的。上一集的解法是人先改、先 commit。

（下一步）一直問。每個指令都要按同意，你很快就會看都不看。

（下一步）檢查越來越慢，從三秒變三分鐘，AI 就不想跑了。

（下一步）規矩過時。模型變強、專案改了，有些規矩只剩下佔位子。
-->

---

# 每個月，花十分鐘整理

- [ ] `AGENTS.md` 每一條：**最近一個月有用到嗎？** 沒有就刪
- [ ] 已經寫成檢查的規矩，`AGENTS.md` 留一句就好
- [ ] `npm run check` 還在 10 秒內嗎？太慢的移到 CI
- [ ] 有沒有哪個檢查**常常誤報**？修它，或刪掉它
- [ ] 試著**拿掉一條**，跑同一個任務，結果有變差嗎？

<div class="mt-3"><a href="/downloads/harness/harness-checklist.md" download class="inline-block px-4 py-2 rounded bg-purple-100 text-purple-800 font-bold">下載 Harness 檢查清單</a></div>

<!--
每個月花十分鐘整理。

AGENTS.md 每一條，最近一個月有用到嗎？沒有就刪。已經寫成檢查的，留一句就好。

檢查還在十秒內嗎？太慢的，移到 CI，也就是推上 GitHub 之後再自動跑。

有沒有哪個檢查常常誤報？修它，或刪掉它。

最後一個很有用：試著拿掉一條，跑同一個任務，結果有變差嗎？沒有變差，就代表它不需要了。第一集的對照實驗，就是這樣做的。
-->

---

# 作業：幫你的專案裝上 harness

1. 從 SDD 課的專案，或自己的專案開始
2. 裝上三樣：`AGENTS.md`（40 行以內）、`npm run check`、Stop hook
3. 給 AI 一個**會踩到規矩的任務**（例如「直接在頁面查資料庫就好」），記錄它怎麼反應
4. 找出一個它犯的錯，**變成一條規則**，再跑一次同樣的任務
5. 寫下：補在哪一層？第二次有沒有再犯？

<div class="mt-3 text-sm">參考解答：<a href="/downloads/harness/cafe-harness.zip" download><code>cafe-harness.zip</code></a>（含 harness 與下一門課的 loop）　全部範本：<a href="/downloads/harness/harness-kit.zip" download><code>harness-kit.zip</code></a></div>

<!--
作業。

從 SDD 課的專案，或是你自己的專案開始，裝上三樣東西：地圖、檢查、Stop hook。

然後給 AI 一個會踩到規矩的任務，看它怎麼反應。

找出一個它犯的錯，變成一條規則，再跑一次同樣的任務。

最後寫下兩件事：你補在哪一層？第二次有沒有再犯？

參考解答和全部的範本都可以下載。
-->

---

# 整門課的重點

<Pairs left="轉角咖啡" right="Harness Engineering" rows="paper,動線圖=doc,地圖：AGENTS.md|machine,會說話的試喝機=code,感測器：npm run check|lock,鎖和出餐口=lock,圍欄與關卡：權限、hooks|teacher,另一個人對一遍=machine,第二雙眼睛：verifier|book,再也不要筆記本=ok,一個錯誤，變成一條規則" />

<v-click>

<div class="mt-3 text-center">環境準備好了，可以放手了：<Link to="loop/ch01">下一門課：Loop Engineering →</Link></div>

</v-click>

<!--
整門課的重點。

（下一步）動線圖，是地圖。

（下一步）會說話的試喝機，是感測器。

（下一步）鎖和出餐口，是圍欄與關卡。

（下一步）另一個人對一遍，是第二雙眼睛。

（下一步）再也不要筆記本：一個錯誤，變成一條規則。

（下一步）環境準備好了，做錯它自己會知道，該問人的時候會停下來。這時候，才可以放手讓它一直做下去。這就是下一門課，Loop Engineering。
-->

---
layout: end
---

# 謝謝收看

<Link to="home">← 返回目錄</Link>

<!--
這門課就到這裡，我們 Loop Engineering 見。
-->

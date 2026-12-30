---
title: 自己寫一個 loop
routeAlias: ch03
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    Loop Engineering
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    自己寫一個 loop
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「能用程式做的，就不要交給 AI」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
上一集的 goal，全部在同一個對話裡做。這一集我們自己寫一支程式，一個任務開一個全新的對話，把六個任務從頭到尾做完。你會看到真實的紀錄，包括中間被退件的那一次。
-->

---

# 今天要學會的三件事

<v-clicks>

- **分工**：哪些事給 AI，哪些事給程式
- **loop.mjs** 的骨架：不到 150 行
- **六個任務的實錄**：7 分鐘、$1.91、退件一次

</v-clicks>

<!--
今天學會三件事。

（下一步）第一，分工：哪些事給 AI，哪些事給程式。

（下一步）第二，loop.mjs 的骨架，不到一百五十行。

（下一步）第三，六個任務的實錄：七分鐘，不到兩美金，中間退件一次。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 誰做什麼

<!--
先談分工。
-->

---

# 工頭不用很聰明，但是要很準

<Pairs left="夜班的角色" right="程式" rows="machine,工頭：照表操課，不會忘=code,loop.mjs：一般的程式，不是 AI|clerk,小艾：動腦、動手=machine,claude -p：每輪一個新對話|teacher,驗收的人=machine,claude -p --agent verifier：只能讀|book,工作單板和帳本=doc,tasks.md 和 Git" />

<v-click>

<div class="mt-3">挑任務、跑檢查、數第幾次、算錢、打勾、commit：<b>都不需要動腦，全部交給程式</b>。</div>

</v-click>

<!--
夜班有四個角色。

（下一步）工頭，照表操課，不會忘。工頭是一般的程式，不是 AI。

（下一步）小艾負責動腦、動手，每一輪是一個新的對話。

（下一步）驗收的人，是另一個新的對話，只能讀。

（下一步）工作單板和帳本，是 tasks.md 和 Git。

（下一步）為什麼工頭不用 AI？因為挑任務、數第幾次、算花了多少錢、打勾，這些事都不需要動腦，需要的是準。AI 可能數錯，程式不會。
-->

---

# 為什麼不讓 AI 自己打勾？

<v-clicks>

- 上一門課的對照實驗，裸環境的 3 個 AI 都**自己在 `tasks.md` 打勾**
- S6 是畫面，要人在瀏覽器看過才算。它們都沒有瀏覽器
- 有的老實留著 S6 沒打勾，有的**照樣打勾**
- 同樣的提示詞、同樣的模型，**做法不一樣** → 這種事就不要交給它

</v-clicks>

<!--
為什麼不讓 AI 自己打勾？

（下一步）上一門課的對照實驗，裸環境的三個 AI 都自己在 tasks.md 打勾。

（下一步）第六個任務是畫面，要人在瀏覽器看過才算，可是它們都沒有瀏覽器可以用。

（下一步）結果有的老實留著沒打勾，有的照樣打勾。

（下一步）同樣的提示詞、同樣的模型，做法不一樣。會不一樣的事，就不要交給它，交給程式。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# loop.mjs

<!--
來看程式。
-->

---

# 骨架：一輪做四件事

<CodeSteps>

```js {1-4|6-8|10-12|14-16|18-20|all}
while (true) {
  const next = 找第一個還沒打勾的任務()
  if (!next) stop('任務全部完成')
  if (round >= MAX_ROUNDS || spent >= MAX_USD) stop('到了上限')

  // 1. 做：全新的對話，帶任務編號和上次的退件原因
  const made = claude(`/next-task 002-staff ${id}${feedback}`)
  if (made.result 裡有 'BLOCKED:') stop('需要人決定')

  // 2. 檢查：自己跑，不聽 AI 說「過了」
  const check = spawnSync('npm run -s check', …)
  if (check.status !== 0) { 寫退件字條(check); continue }

  // 3. 驗收：另一個全新的對話，只能讀
  const review = claude(`驗收 ${id}`, '--agent', 'verifier')
  if (!review.pass) { 寫退件字條(review.problems); continue }

  // 4. 打勾、存檔：由程式做
  把任務打勾(id)
  git('commit', '-m', `${id} ${title}`)
}
```

- 挑任務。沒有了就停，到上限也停
- 做：開一個新對話。它說做不到，就停下來叫人
- 檢查：程式自己跑。沒過，把原因寫下來，回到開頭
- 驗收：另一個新對話。沒過，一樣退件
- 兩關都過，程式打勾、commit
- `continue` 的意思是「回到迴圈的開頭」：同一個任務會再做一次

</CodeSteps>

<!--
這是骨架，有些地方我用中文代替，完整的程式在下載檔。

（下一步）先挑任務。沒有了就停，到上限也停。

（下一步）第一件事，做。開一個新對話，告訴它任務編號，如果上次被退件，把原因也帶上。它說做不到，就停下來叫人。

（下一步）第二件事，檢查。程式自己跑一次，不聽 AI 說過了。沒過，把原因寫下來，回到開頭。

（下一步）第三件事，驗收。另一個新對話，沒過，一樣退件。

（下一步）第四件事，兩關都過，程式打勾、commit。

（下一步）continue 的意思是回到迴圈的開頭。因為任務還沒打勾，所以下一輪會挑到同一個。這就是退件重做。
-->

---

# 怎麼用程式呼叫 AI

```bash
claude -p "/next-task 002-staff S3" \
  --output-format json \
  --permission-mode acceptEdits \
  --max-turns 60 \
  --allowedTools "Bash(npm run check)" "Bash(npm test *)" "Bash(git diff *)"
```

<v-clicks>

- **`-p`**：一次交代，做完就結束，每次都是新對話
- **`--output-format json`**：回傳花了多少錢、做了幾步，程式才能算帳
- **`acceptEdits`**：改檔案不用問；**其他沒列出來的指令，一律不准**
- **`--max-turns`**：這一次最多做幾步，也是一道煞車

</v-clicks>

<!--
怎麼用程式呼叫 AI？就是這個指令。

（下一步）減 p，一次交代，做完就結束，每次都是新對話。

（下一步）output format json，回傳花了多少錢、做了幾步，程式才能算帳。

（下一步）acceptEdits，改檔案不用問。其他沒列出來的指令，因為沒有人可以按同意，一律不准。注意，不要為了省事把所有權限都打開。沒有人在旁邊看的時候，權限要更小，不是更大。

（下一步）max turns，這一次最多做幾步，也是一道煞車。
-->

---

# /next-task：每一輪交代的事

```markdown
任務：specs/$0/tasks.md 的 **$1**。只做這一個。

1. 讀 spec.md、plan.md、tasks.md，看 git log --oneline -5。
2. 先寫這個任務列出的 AC 測試，跑一次確認是紅燈，再寫程式。
3. 跑 npm run check，全部通過才算做完。
4. 不要改 tasks.md，不要 commit：打勾和存檔由外面的程式做。
5. 最後用三行以內回報：改了哪些檔案、有沒有要人決定的事。

做不到時，不要硬做：最後一行寫 BLOCKED: 原因
```

<v-click>

最後一行是**給程式看的暗號**：loop 看到 `BLOCKED:` 就停下來叫人。

</v-click>

<!--
每一輪交代的事，寫在一個 skill 裡，也就是自訂指令。

因為每一輪都是全新的對話，所以第一步一定是讀檔案、看 Git 紀錄，搞清楚做到哪裡了。

然後先寫測試，再寫程式，跑檢查。不要自己打勾，不要自己 commit。

（下一步）最後一行是給程式看的暗號。它做不到的時候，寫 BLOCKED 加上原因，loop 看到就停下來叫人。給 AI 一個可以說「我做不到」的方法，它才不會硬做。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 六個任務的實錄

<!--
程式寫好了，讓它跑。
-->

---

# 前五個任務：很順

```text
09:06:26 ▶ 第 1 輪：S1 資料庫加狀態欄位（第 1 次）
09:06:58   做：13 步、$0.15
09:07:01   ✓ npm run check
09:07:18   驗收：通過、$0.08
09:07:18   ✓ 完成並 commit：4cb398a
09:07:18 ▶ 第 2 輪：S2 店長的規則（第 1 次）
…
09:10:08 ▶ 第 5 輪：S5 時段客滿（第 1 次）
09:10:48   做：17 步、$0.22
09:10:50   ✓ npm run check
09:11:03   驗收：通過、$0.09
09:11:03   ✓ 完成並 commit：f9991fb
```

<v-click>

每個任務約 **1 分鐘、$0.2～0.3**，每個任務**一個 commit**：哪一個有問題，就退回哪一個。

</v-click>

<!--
這是實際的紀錄，模型用 Sonnet 5.6。

前五個任務很順，每一個都一次通過。

（下一步）每個任務大約一分鐘，兩毛到三毛美金。每個任務一個 commit，所以哪一個有問題，就退回哪一個，不會全部混在一起。
-->

---

# 第六個任務：被退件了

```text
09:11:03 ▶ 第 6 輪：S6 店長頁面（第 1 次）
09:11:40   做：18 步、$0.20
09:11:42   ✓ npm run check
09:12:18   驗收：不通過、$0.12
09:12:18   ✗ 退件：……店長密碼直接放進 x-staff-pin 標頭……
```

<v-clicks>

- 型別、結構、**測試全部通過**，程式檢查沒有發現問題
- 驗收的 AI 說：密碼如果有**中文或全形字**，瀏覽器在送出前就會出錯
- 畫面會顯示「**目前無法連線**」，可是規格說要顯示「**店長密碼不正確**」

</v-clicks>

<!--
第六個任務是店長的頁面，被退件了。

（下一步）型別、結構、測試全部通過，程式的檢查沒有發現問題。

（下一步）但是驗收的 AI 說：密碼如果有中文或全形字，例如輸入法忘了切換，瀏覽器在送出之前就會出錯。

（下一步）畫面會顯示目前無法連線，請稍後再試。可是規格說，密碼錯要顯示店長密碼不正確。店長看到「無法連線」，會跑去重開路由器，而不是檢查輸入法。
-->

---

# 這是真的 bug 嗎？

<v-clicks>

- 驗收的 AI 很誠實：「由讀程式和 Fetch 標頭限制**推斷，尚未實際執行重現**」
- 我在瀏覽器試了一次，真的會出錯：

```text
TypeError: Failed to execute 'fetch' on 'Window': …
String contains non ISO-8859-1 code point.
```

- HTTP 標頭只能放**英文、數字這類字元**，放中文，瀏覽器直接拒絕送出
- 寫的 AI 沒想到，測試也沒測到，**另一雙眼睛看到了**

</v-clicks>

<!--
這是真的 bug 嗎？

（下一步）驗收的 AI 很誠實，它說這是讀程式推斷的，還沒有實際重現。

（下一步）所以我在瀏覽器試了一次，真的會出錯。

（下一步）原因是 HTTP 的標頭只能放英文、數字這類的字元，放中文，瀏覽器直接拒絕送出。

（下一步）寫的 AI 沒想到，測試也沒測到，另一雙眼睛看到了。這就是為什麼要把寫的人和驗收的人分開。
-->

---

# 第七輪：帶著字條，修好了

```text
09:12:18 ▶ 第 7 輪：S6 店長頁面（第 2 次）
09:12:57   做：14 步、$0.16
09:13:00   ✓ npm run check
09:13:26   驗收：通過、$0.11
09:13:26   ✓ 完成並 commit：6ebec79
09:13:26 ■ 停止：任務全部完成｜共 7 輪、$1.91
```

<v-clicks>

- 新的對話看到退件原因，加了 `lib/pin-headers.ts` 處理特殊字元，**還補了測試**
- 從頭到尾 **7 分鐘**，我一句話都沒說
- 測試從 29 個變成 **83 個**

</v-clicks>

<!--
第七輪，新的對話帶著退件原因開工。

（下一步）它加了一個小檔案處理特殊字元，還補了對應的測試。以後這個錯不會再發生。

（下一步）從頭到尾七分鐘，我一句話都沒說。

（下一步）測試從二十九個變成八十三個。
-->

---

# 還沒結束：人的那一關

<img src="/loop/staff.png" class="mx-auto rounded shadow" style="max-height: 250px;" />

<v-clicks>

- AC-214 寫的是「**人工驗收**」：我打開瀏覽器，查詢、取消各做一次
- 排序、遮住的手機、總人數、取消後的狀態，都符合規格
- loop 說「全部完成」，意思是**可以請你來看了**，不是可以上線了

</v-clicks>

<!--
還沒結束，還有人的那一關。

（下一步）規格的最後一條寫的是人工驗收。我打開瀏覽器，查詢、取消各做一次。

（下一步）排序、遮住的手機、總人數、取消後的狀態，都符合規格。

（下一步）記得，loop 說全部完成，意思是可以請你來看了，不是可以上線了。
-->

---

# 想一想

<Poll question="第 6 輪的程式檢查全部通過，驗收卻不通過。這代表什麼？" options="程式檢查沒有用，可以拿掉|驗收的 AI 太嚴格，應該關掉|兩種檢查看的東西不一樣：一個看規矩和測試，一個看跟規格合不合|應該換一個模型" answer="3" />

<!--
想一想：程式檢查全部通過，驗收卻不通過，這代表什麼？

答案是第三個，兩種檢查看的東西不一樣。程式檢查很快、很準，但是只看得到你事先想到的事。驗收的 AI 看得懂意思，可以發現你沒想到的，但是它也會看錯。所以兩個都要，而且便宜的先跑。
-->

---

# 重點整理

<Pairs left="夜班" right="loop.mjs" rows="machine,工頭照表操課=code,流程、計數、打勾、存檔：用程式|clerk,小艾一次一張=machine,一個任務，一個新對話|paper,退件字條=doc,feedback.md：下一輪帶著它開工|teacher,最後店長看一眼=you,人工驗收還是要人來" />

<v-click>

<div class="mt-3 text-center"><a href="/downloads/harness/cafe-harness-starter.zip" download>下載起點專案，自己跑一次</a>：<code>node loop/loop.mjs 002-staff --max-usd 3</code></div>

</v-click>

<!--
重點整理。

（下一步）工頭照表操課：流程、計數、打勾、存檔，用程式。

（下一步）小艾一次一張：一個任務，一個新對話。

（下一步）退件字條：下一輪帶著它開工。

（下一步）最後店長看一眼：人工驗收還是要人來。

（下一步）起點專案可以下載，自己跑一次。你的結果會跟我的不一樣，可能一次都沒退件，也可能退件三次，這很正常。
-->

---
layout: end
---

# 謝謝收看

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡。下一集，我們故意讓它出問題，看煞車有沒有用。
-->

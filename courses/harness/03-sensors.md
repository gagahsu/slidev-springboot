---
title: 感測器：讓 AI 自己發現錯
routeAlias: ch03
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    Harness Engineering
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    感測器：讓 AI 自己發現錯
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「做錯的時候，要有東西會亮燈」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
上一集畫了地圖，那是「做之前」的引導。但是看了地圖還是會走錯。這一集做「做之後」的感測器：做錯了，馬上有東西亮燈，而且告訴它怎麼改。
-->

---

# 今天要學會的三件事

<v-clicks>

- **一個指令**檢查全部：`npm run check`
- **檢查自己的規矩**：型別和測試抓不到的，寫一支小程式來抓
- **錯誤訊息是寫給 AI 看的**：哪裡錯、怎麼改

</v-clicks>

<!--
今天學會三件事。

（下一步）第一，用一個指令檢查全部。

（下一步）第二，檢查你自己的規矩。型別檢查和測試抓不到的，寫一支小程式來抓。

（下一步）第三，錯誤訊息怎麼寫，因為現在讀它的人是 AI。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 一台會說話的試喝機

<!--
先回到吧台。
-->

---

# 故事：只會嗶的機器，和會說話的機器

<v-clicks>

- 第一台試喝機：做錯就「**嗶——**」。小艾愣住：錯在哪？只好亂改，再嗶一次
- 第二台試喝機：「第 3 杯**太甜**。糖漿**少放一格**，再試一次。」
- 小艾照著改，**第二次就過了**，全程沒有叫店長
- 做對的時候，它只說一個字：「過。」

</v-clicks>

<!--
林店長買過兩台試喝機。

（下一步）第一台，做錯就嗶一聲。小艾愣住：錯在哪？只好亂改，再試，再嗶一次。

（下一步）第二台會說話：第三杯太甜，糖漿少放一格，再試一次。

（下一步）小艾照著改，第二次就過了，全程沒有叫店長。

（下一步）還有一個細節：做對的時候，它只說一個字，過。不會唸一大串「第一杯很好、第二杯也很好」。因為小艾的記性有限，廢話會把重要的事擠掉。
-->

---

# 對應到程式

<Pairs left="試喝機" right="程式" rows="machine,按一個鈕就全部檢查=code,npm run check|what,只會嗶=no,Error：檢查失敗|teacher,太甜，糖漿少放一格=ok,哪個檔案、哪裡錯、怎麼改|paper,做對只說「過」=ok,成功只印一行，錯了才印細節" />

<!--
對應到程式。

（下一步）按一個鈕就全部檢查，就是一個指令：npm run check。

（下一步）只會嗶，就是只印出「檢查失敗」的錯誤訊息。

（下一步）太甜、糖漿少放一格，就是寫清楚哪個檔案、哪裡錯、怎麼改。

（下一步）做對只說過：成功只印一行，錯了才印細節。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# npm run check

<!--
來做這台機器。
-->

---

# 三道檢查，快的先跑

| 順序 | 檢查 | 抓什麼 | 我的電腦上 |
| --- | --- | --- | --- |
| 1 | 型別檢查 `tsc` | 函式名打錯、少傳參數 | 約 1.6 秒 |
| 2 | **結構檢查**（自己寫的） | 違反專案的規矩 | 0.03 秒 |
| 3 | 測試 `vitest` | 行為跟規格不一樣 | 約 1 秒 |

<v-clicks>

- 前一道沒過，後面**不跑**：先把這個修好再說
- 全部加起來幾秒鐘，AI 才會願意**每改一點就跑一次**

</v-clicks>

<!--
npm run check 有三道檢查。

第一道是型別檢查，抓函式名打錯、少傳參數這種錯。第二道是結構檢查，這是我們自己寫的，等一下看。第三道是測試。

（下一步）前一道沒過，後面就不跑。一次給它一個問題，比一次給它五十個錯誤好。

（下一步）速度很重要。全部加起來只要幾秒鐘，它才會每改一點就跑一次。如果要跑十分鐘，它就會等到最後才跑，那時候錯誤已經疊在一起了。
-->

---

# scripts/check.mjs

<CodeSteps>

```js {1-5|7-8|9-12|13|all}
const steps = [
  ['型別檢查', 'npx tsc --noEmit'],
  ['結構檢查', 'node scripts/check-structure.mjs'],
  ['測試', 'npx vitest run --reporter=dot'],
]
for (const [name, command] of steps) {
  const r = spawnSync(command, { shell: true, encoding: 'utf8', … })
  if (r.status !== 0) {
    const lines = (r.stdout + r.stderr).trim().split('\n')
    console.error(`✗ ${name}沒過（${command}）\n${lines.slice(0, 60).join('\n')}`)
    process.exit(1)
  }
  console.log(`✓ ${name}`)
}
```

- 三個步驟，依序執行
- 跑一個步驟，看它的結束碼：0 是成功，其他是失敗
- 失敗：印出細節（最多 60 行），用結束碼 1 結束，後面不跑
- 成功：只印一行
- 換成別的語言也一樣：只要「有結束碼的指令」就能放進來

</CodeSteps>

<!--
程式很短。

（下一步）三個步驟，依序執行。

（下一步）跑一個步驟，看它的結束碼。每個指令結束的時候都會留下一個數字，0 是成功，其他是失敗。

（下一步）失敗的時候印出細節，最多六十行，然後用結束碼 1 結束。為什麼限制六十行？測試一次壞掉可能印出上千行，會把 AI 的注意力全部佔滿。

（下一步）成功只印一行。

（下一步）用 Java、Python 都一樣，gradlew test、pytest，只要是有結束碼的指令，都可以放進來。
-->

---

# 型別和測試抓不到的事

<v-clicks>

- 頁面直接查資料庫：**能跑**、測試也過，但是規則散得到處都是
- 同一句錯誤訊息在兩個檔案各寫一次：今天一樣，**下次只會改到其中一個**
- 測試沒過，就把**測試的預期值改掉**：變成綠燈了
- 任務說要測 AC-204，測試裡**根本沒有** AC-204

</v-clicks>

<v-click>

<div class="mt-3">這些是「規矩」，不是「語法」。沒有現成的工具認識你的規矩，所以<b>自己寫一支</b>。</div>

</v-click>

<!--
有些事，型別檢查和測試都抓不到。

（下一步）頁面直接查資料庫，能跑，測試也過，但是查詢會散得到處都是。

（下一步）同一句錯誤訊息在兩個檔案各寫一次。今天一樣，下次改的時候只會改到一個。

（下一步）測試沒過，就把測試的預期值改掉，變成綠燈了。

（下一步）任務說要測第 204 條驗收條件，但是測試裡根本沒有。

（下一步）這些是規矩，不是語法。沒有現成的工具認識你的規矩，所以自己寫一支。別擔心，等一下你會看到，每一條只要幾行，而且可以請 AI 寫。
-->

---

# 結構檢查：一條規矩，幾行程式

```js
// 規矩 1：app/ 不碰資料庫
for (const f of walk('app')) {
  if (/from ['"](@\/lib\/db|better-sqlite3|.*\/lib\/db)['"]/.test(read(f)))
    problems.push(`${f} 直接用了資料庫。怎麼改：把查詢搬進 lib/reservations.ts
      或 lib/products.ts 的函式，這裡只呼叫那個函式。`)
}
```

<v-clicks>

- 做法很土：把 `app/` 的每個檔案讀進來，**找有沒有那行 import**
- 不完美沒關係：抓到九成的情況，就省下九成的提醒
- 可以請 AI 寫：「幫我寫一支檢查，`app/` 不能 import `@/lib/db`，錯誤訊息要寫怎麼改」

</v-clicks>

<!--
這是第一條規矩的檢查，只有幾行。

（下一步）做法很土：把 app 資料夾的每個檔案讀進來，找有沒有 import 資料庫的那一行。

（下一步）不完美沒關係。真的想繞過去，一定有辦法。但是它抓得到九成的情況，就省下你九成的提醒。

（下一步）這種程式可以請 AI 寫。把規矩講清楚，並且要求錯誤訊息要寫怎麼改。寫完記得故意弄壞一次，確認它真的會亮燈。
-->

---

# 故意弄壞三個地方，看它怎麼說

```text
✓ 型別檢查
✗ 結構檢查沒過（node scripts/check-structure.mjs）
結構檢查：3 個問題
1. app/page.tsx 直接用了資料庫。怎麼改：把查詢搬進 lib/reservations.ts
   或 lib/products.ts 的函式，這裡只呼叫那個函式。
2. app/api/reservations/route.ts 又寫了一次「這個時段已客滿，請選其他時段」。
   怎麼改：從 lib/staff-rules.ts export 這個訊息……import 來用。
3. tests/capacity.test.ts 有 1 行既有的測試被改掉或刪掉。怎麼改：用 git diff
   找出來復原，新的測試另外加；如果是規格變了，停下來跟人說。
```

<v-click>

每一條都有三樣：**哪個檔案**、**哪裡錯**、**怎麼改**。第 3 條還寫了**什麼時候該停下來**。

</v-click>

<!--
我故意弄壞三個地方，這是實際的輸出，太長的地方我折了行。

型別檢查過了，代表這三個錯，型別檢查完全看不出來。

（下一步）每一條都有三樣東西：哪個檔案、哪裡錯、怎麼改。特別看第三條：它還寫了什麼時候該停下來。如果是規格變了，不要自己改測試，停下來跟人說。

這就是寫給 AI 看的錯誤訊息。等於在它犯錯的那一刻，把正確的提示詞塞給它。
-->

---

# 想一想

<Poll question="哪一個錯誤訊息，最能讓 AI 一次就改對？" options="Error: rule 2 violated|禁止！！！絕對不可以這樣寫！！！|route.ts 又寫了一次「已客滿」。怎麼改：從 staff-rules.ts import 這個訊息|程式碼品質不佳，請改善" answer="3" />

<!--
想一想：哪一個錯誤訊息，最能讓 AI 一次就改對？

答案是第三個，有檔案、有問題、有改法。

第一個它要先去查 rule 2 是什麼。第二個很兇，但是沒有資訊。第四個，它連要改哪裡都不知道。

其實這種錯誤訊息，給人看也一樣好用。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 該放幾個感測器

<!--
最後談怎麼選。
-->

---

# 兩種感測器

| | 程式檢查 | 請 AI 檢查 |
| --- | --- | --- |
| 例子 | 型別、測試、結構檢查 | 另一個 AI 對照規格驗收 |
| 速度 | 幾秒 | 十幾秒到幾十秒 |
| 花費 | 幾乎 0 | 每次都要錢 |
| 結果 | 每次一樣 | 每次可能不同 |
| 適合 | 說得清楚的規矩 | 要「看懂」才能判斷的事 |

<v-click>

能用程式檢查的，**先用程式**。AI 驗收留給程式看不懂的：測試是不是真的測到那個情境、畫面流程合不合規格。

</v-click>

<!--
感測器有兩種。一種是程式檢查，快、便宜、每次結果都一樣。一種是請另一個 AI 檢查，比較慢、要花錢、每次可能不同，但是它看得懂意思。

（下一步）原則是：能用程式檢查的，先用程式。AI 驗收留給程式看不懂的事，例如測試是不是真的測到那個情境。

請 AI 驗收，第五集和下一門課會用到。下一門課你會看到，它真的抓到了一個所有測試都沒抓到的錯。
-->

---

# 動手做：裝上你的第一個感測器

1. 建 `scripts/check.mjs`，先放你**已經有的**：型別檢查、測試
2. `package.json` 加 `"check": "node scripts/check.mjs"`
3. 選一條你**最常提醒 AI 的規矩**，請 AI 寫成結構檢查，錯誤訊息要有「怎麼改」
4. **故意弄壞一次**，確認它真的會亮燈

<div class="mt-4 text-sm">完整程式在專案下載檔裡：<a href="/downloads/harness/cafe-harness.zip" download><code>cafe-harness.zip</code></a> 的 <code>scripts/</code></div>

<!--
換你動手做。

第一步，建 check.mjs，先放你已經有的檢查。第二步，加進 package.json。

第三步，選一條你最常提醒 AI 的規矩，請 AI 寫成檢查。第四步最重要：故意弄壞一次，確認它真的會亮燈。沒看過紅燈的檢查，不算檢查。

完整的程式在專案下載檔裡。
-->

---

# 重點整理

<Pairs left="試喝機" right="感測器" rows="machine,按一個鈕=code,一個指令：npm run check|cup,先試便宜的=ok,快的先跑，沒過就停|teacher,說清楚怎麼改=doc,錯誤訊息：哪裡、什麼、怎麼改|no,故意做壞一杯=code,故意弄壞，確認會亮紅燈" />

<!--
重點整理。

（下一步）按一個鈕，就是一個指令。

（下一步）先試便宜的：快的先跑，沒過就停。

（下一步）說清楚怎麼改：錯誤訊息要寫哪裡、什麼、怎麼改。

（下一步）故意做壞一杯：故意弄壞，確認會亮紅燈。

可是還有一個問題：機器做好了，小艾忘記按鈕怎麼辦？下一集，讓它非按不可。
-->

---
layout: end
---

# 謝謝收看

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡，下一集見。
-->

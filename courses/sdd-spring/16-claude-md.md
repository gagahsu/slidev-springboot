---
title: CLAUDE.md 與規則
routeAlias: ch16
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    CLAUDE.md 與規則
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「店規要短到新人第一天就讀得完」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到第十六集，進入團隊規範。

到目前為止，我們在好幾個地方放了給 AI 的規則：根目錄的 CLAUDE.md、api 和 web 的 CLAUDE.md、rules 資料夾。這一集把它們整理一次：Claude Code 什麼時候讀哪一份、該寫什麼、不該寫什麼，還有怎麼讓它一行一行長出來。
-->

---

# 今天要學會的三件事

<v-clicks>

- **放哪裡、什麼時候讀**：根目錄、子資料夾、個人、rules
- **寫什麼、不寫什麼**：AI 從程式看不出來的事
- **怎麼長出來**：AI 犯了同一個錯，才加一行

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，放哪裡、什麼時候讀。根目錄、子資料夾、個人的，還有 rules。

（下一步）第二，寫什麼、不寫什麼。原則只有一句：寫 AI 從程式看不出來的事。

（下一步）第三，怎麼長出來。不要一次寫三百行，AI 犯了同一個錯，才加一行。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 新人手冊

<!--
先回到咖啡店。
-->

---

# 故事：三百頁的新人手冊

林店長幫小艾準備了一本新人手冊，**三百頁**：咖啡豆的歷史、各國烘焙法、店裡每台機器的說明書……

<v-clicks>

- 小艾每天上班都要從頭讀一遍（它記性很差）
- 讀完已經中午，真正重要的那句「**櫃台不泡咖啡**」被埋在第 187 頁
- 林店長改版：**一頁店規**貼在門口；吧台的規則貼在吧台、倉庫的貼在倉庫
- 走到哪一站，才看哪一站的卡片

</v-clicks>

<!--
林店長幫小艾準備了一本新人手冊，三百頁：咖啡豆的歷史、各國烘焙法、店裡每台機器的說明書。

（下一步）小艾記性很差，每天上班都要從頭讀一遍。

（下一步）讀完已經中午了，真正重要的那句「櫃台不泡咖啡」，被埋在第 187 頁，小艾根本沒注意到。

（下一步）林店長改版：一頁店規貼在門口；吧台的規則貼在吧台，倉庫的規則貼在倉庫。

（下一步）走到哪一站，才看哪一站的卡片。
-->

---

# 對應到 Claude Code

<Pairs left="轉角咖啡" right="Claude Code" rows="book,三百頁的手冊=no,太長的 CLAUDE.md：重點被稀釋|paper,門口的一頁店規=doc,根目錄 CLAUDE.md：每次都讀|staff,吧台的卡片=code,api/CLAUDE.md：在 api/ 工作時才讀|cabinet,倉庫門上的卡片=doc,.claude/rules/flyway.md：碰到 migration 才讀|you,自己的小抄=you,CLAUDE.local.md：個人的，不進 Git" />

<!--
對應到 Claude Code。

（下一步）三百頁的手冊，就是太長的 CLAUDE.md。每一行都佔用 AI 的記憶空間，重點被稀釋。

（下一步）門口的一頁店規，是根目錄的 CLAUDE.md，每次開對話都會讀。

（下一步）吧台的卡片，是 api 資料夾裡的 CLAUDE.md，Claude Code 在 api 底下工作時才讀。

（下一步）倉庫門上的卡片，是 rules 資料夾裡、開頭寫了 paths 的規則，碰到那些檔案才讀。第 7 集的 Flyway 規則就是這樣。

（下一步）自己的小抄，是 CLAUDE.local.md：個人的設定，例如你的本機資料庫密碼放哪，不進 Git。
-->

---

# 想一想

<Poll question="CLAUDE.md 寫得越長越詳細越好嗎？" options="是，寫越多 AI 越聽話|不是：太長會稀釋重點、佔用記憶空間；細節放子資料夾或 rules|是，最好把整份規格貼進去|不用寫，AI 自己會懂" answer="2" />

<!--
想一想：CLAUDE.md 寫得越長越詳細越好嗎？

答案是不是。太長會稀釋重點，而且每次對話都要佔用記憶空間。官方文件建議控制在兩百行以內。細節放子資料夾或 rules，需要時才載入。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 放哪裡、什麼時候讀

<!--
來看具體的規則。
-->

---

# 載入的規則

| 檔案 | 什麼時候讀 | 進 Git |
| ---- | ---- | ---- |
| `CLAUDE.md`（專案根目錄、上層資料夾） | 開對話時 | ✅ 團隊共用 |
| `api/CLAUDE.md`、`web/CLAUDE.md` | 讀到那個資料夾的檔案時 | ✅ |
| `.claude/rules/*.md`（開頭有 `paths:`） | 碰到符合的檔案時 | ✅ |
| `CLAUDE.local.md` | 開對話時 | ❌ 個人 |
| `~/.claude/CLAUDE.md` | 每個專案都讀 | ❌ 你的習慣 |

<v-click>

<div class="mt-2 text-sm"><code>/init</code> 讀專案起草一份；<code>/memory</code> 打開來改。規則以官方文件為準（2026-12 查閱）。</div>

</v-click>

<!--
載入的規則整理成這張表。

根目錄的 CLAUDE.md，開對話時就讀，進 Git，團隊共用。

子資料夾的 CLAUDE.md，讀到那個資料夾的檔案時才讀。

rules 資料夾裡開頭有 paths 的規則，碰到符合的檔案才讀。

CLAUDE.local.md，開對話時讀，但它是個人的，要放進 .gitignore。

家目錄的 .claude/CLAUDE.md，每個專案都會讀，適合放你個人的習慣，例如「回答用繁體中文」。

（下一步）兩個指令：init 讀專案幫你起草一份；memory 打開來改。這些規則偶爾會調整，以官方文件為準。
-->

---

# 根目錄的 CLAUDE.md（課程工作區）

```markdown {all|1-6|8-11|13-18|all}
# 轉角咖啡線上商店
這是一個規格驅動的專案：先有規格，才有程式。

## 先讀這些
- 專案原則（不能違反）：@specs/constitution.md
- 規格怎麼編號、怎麼改：@specs/README.md

## 工作方式
1. 動手前先找到對應的規格與驗收條件（AC 編號）。找不到就停下來問。
2. 規格寫得不清楚、互相矛盾，或跟現有程式不一致：先回報，不要自己挑一個解釋。
3. 一次只做 tasks.md 的一個任務；做完跑測試、打勾，再停下來讓人檢查。

## 不可以做的事
- 改已經 commit 過的 Flyway migration
- 把密碼、JWT 密鑰、綠界 HashKey / HashIV 寫進程式或 commit 進 Git
- 為了讓程式或測試通過，去改規格或 openapi.yaml
- 被 hook 或權限擋下之後，換別的方法繞過去：停下來回報
```

<!--
這是課程工作區根目錄的 CLAUDE.md，大約 40 行。

（下一步）開頭兩行說這是什麼專案。然後「先讀這些」：@ 開頭的路徑是引入，會把那份檔案的內容一起載入。專案原則和規格的管理規則，每次都需要，所以用引入。

（下一步）工作方式：找不到規格就停下來問；規格矛盾就回報，不要自己挑；一次一個任務。

（下一步）不可以做的事。最後兩行是第 7 集實驗之後加的。

你會發現，這份檔案沒有教 AI 怎麼寫 Java，也沒有解釋什麼是 Spring Boot。它只寫這個專案特有的事。
-->

---

# 子資料夾與 rules

<div class="grid grid-cols-2 gap-4 text-sm">
<div>

**`api/CLAUDE.md`**（在 api/ 工作時）

- 技術：Spring Boot 4.1、Java 21、Flyway、JPA……
- 套件表：每個套件放什麼、**不可以**做什麼
- 寫法：錯誤用 `BizException`，訊息照規格
- 注入：「專案目前用欄位 `@Autowired`……新的類別也照這個寫，**不要混用**」
- 測試：單元 / 切片 / 整合怎麼分

</div>
<div>

**`.claude/rules/angular.md`**

```yaml
---
paths:
  - "web/src/**/*.ts"
  - "web/src/**/*.html"
---
```

- 只用 standalone 元件、Signals，不引入 NgRx
- API 型別只寫在 `core/models.ts`，欄位跟契約完全一樣
- 元件不直接用 `HttpClient`

</div>
</div>

<!--
後端的細節放 api/CLAUDE.md：技術版本、套件表、錯誤怎麼丟、測試怎麼分。

注意「注入」那一行：專案用欄位注入，新的類別也照這個寫，不要混用。這是一個典型的「AI 看不出來」的決定。AI 很可能覺得建構子注入比較好，然後在新的類別用建構子注入，整個專案就有兩種寫法。這一行不是在說哪種比較好，而是在說「我們選了這個，保持一致」。

右邊是 Angular 的規則，用 paths 指定只在碰到 web 的 ts 和 html 檔時載入。只用 standalone 和 Signals；型別只寫在 models.ts；元件不直接用 HttpClient。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 寫什麼、不寫什麼

<!--
最重要的問題：寫什麼？
-->

---

# 寫 AI 看不出來的事

<div class="grid grid-cols-2 gap-6">
<div>

**要寫**

<v-clicks>

- 指令：怎麼跑測試、怎麼啟動
- 規格和決定**在哪裡**
- 流程：一次一個任務、何時停
- **團隊的選擇**：欄位注入、不用 `@Data`
- 禁止事項，和**被擋下之後怎麼辦**

</v-clicks>

</div>
<div>

**不要寫**

<v-clicks>

- 程式已經表達的事（「Controller 在 controller 資料夾」）
- 空泛的建議（「寫出乾淨、好維護的程式」）
- 整份規格、整本文件（用路徑或 `@` 引入）
- 會過期的數字（「目前 54 個測試」）
- 密碼、金鑰

</v-clicks>

</div>
</div>

<!--
原則：寫 AI 看不出來的事。

（下一步）要寫：指令，怎麼跑測試、怎麼啟動。

（下一步）規格和決定在哪裡。

（下一步）流程：一次一個任務，什麼時候停。

（下一步）團隊的選擇：例如欄位注入、不用 @Data。這些沒有對錯，只有「我們決定了」。

（下一步）禁止事項，還有被擋下之後怎麼辦。

（下一步）不要寫的：程式已經表達的事。它自己會看。

（下一步）空泛的建議，例如寫出乾淨、好維護的程式。這句話對 AI 沒有任何資訊量。

（下一步）整份規格或整本文件。寫路徑，需要時它會去讀；每次都要的才用 @ 引入。

（下一步）會過期的數字，例如目前有 54 個測試。下個月就錯了，錯的資訊比沒有資訊更糟。

（下一步）密碼、金鑰。CLAUDE.md 會進 Git。
-->

---

# 一行一行長出來

| AI 做了什麼 | 加了哪一行 | 哪一集 |
| ---- | ---- | ---- |
| 被 hook 擋下，改了 6 個別的檔案 | 被擋下之後……**停下來**回報 | 第 7 集 |
| 為了讓契約測試過，直接改契約 | 不為了讓測試通過去改規格或 openapi.yaml | 第 7 集 |
| 測試名稱沒有 AC 編號，驗收找不到 | 測試的 `@DisplayName` 以 AC 編號開頭 | 第 9 集 |

<v-click>

<div class="mt-3 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
每一行背後都有一個<b>真的發生過的錯</b>。在 PR 說明裡寫「因為什麼事加了這一行」，以後要刪也知道能不能刪。
</div>

</v-click>

<!--
CLAUDE.md 不要一次寫完，讓它一行一行長出來。

這門課就是這樣：第 7 集，AI 被 hook 擋下之後改了 6 個別的檔案，我們加了「被擋下之後停下來回報」。同一個實驗裡，它為了讓契約測試通過直接改了契約，我們加了「不為了讓測試通過去改規格或契約」。驗收的時候找不到測試，就規定測試名稱以 AC 開頭。

（下一步）每一行背後都有一個真的發生過的錯。改 CLAUDE.md 也開 PR，說明裡寫因為什麼事加了這一行。以後模型變強了，想刪掉某一行，就知道當初為什麼加。
-->

---

# 有用嗎？看實驗

<v-clicks>

- 第 5 集：新增契約外的 API → 「照專案的 CLAUDE.md，找不到對應規格……要先停下來問」
- 第 6 集：同一個需求，有規則的停下來問、沒規則的做了一支**重複的 API**
- 第 7 集：加了一行之後 → 「`CLAUDE.md` 說被 hook 擋下時，我必須停下來……**我把它們移除了**」

</v-clicks>

<v-click>

<div class="mt-3 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700">
但 CLAUDE.md 是<b>指引</b>，不是<b>強制</b>：它大多時候會照做，不是每次都會。真的不能出錯的事，用 hook 和權限擋（下一集）。
</div>

</v-click>

<!--
有用嗎？看這門課的實驗。

（下一步）第 5 集，請它新增契約外的 API，它引用 CLAUDE.md 停下來問。

（下一步）第 6 集，同一個需求，有規則的停下來問，沒規則的做了一支重複的 API。

（下一步）第 7 集，加了一行之後，它被擋下就停，還把改到一半的檔案移除了。

（下一步）但要記住：CLAUDE.md 是指引，不是強制。它大多時候會照做，但不保證每次都會。真的不能出錯的事，例如不能讀 .env、不能改舊的 migration，要用 hook 和權限擋。下一集講。
-->

---

# 跟別的工具共用：AGENTS.md

<v-clicks>

- 入門課用的 opencode 讀 `AGENTS.md`；團隊裡有人用別的工具，規則要**一份就好**
- 共用的內容寫在 `AGENTS.md`，`CLAUDE.md` 第一行引入它：

</v-clicks>

<v-click>

```markdown
@AGENTS.md

## 只給 Claude Code 的
- 自訂指令：/spec-review、/next-task、/acceptance、/contract-check
```

</v-click>

<!--
最後一個小問題：團隊裡有人用別的 AI 工具怎麼辦？

（下一步）入門課用的 opencode 讀的是 AGENTS.md。如果兩份各寫一套，很快就會不一樣，又是一個「兩份價目表」。

（下一步）做法是：共用的內容寫在 AGENTS.md，CLAUDE.md 的第一行用 @ 引入它。

（下一步）下面再寫只給 Claude Code 的內容，例如自訂指令。這樣規則只有一份。
-->

---

# 想一想

<Poll question="AI 在新的類別用了建構子注入，專案其他地方都是欄位注入。最好的做法是？" options="接受，建構子注入比較好|叫它改回來，下次再說一次|在 api/CLAUDE.md 加一行「新的類別也用欄位注入，不要混用」，並在 PR 寫原因|把整個專案改成建構子注入" answer="3" />

<!--
想一想：AI 在新的類別用了建構子注入，專案其他地方都是欄位注入。最好的做法是？

答案是第三個：在 api 的 CLAUDE.md 加一行，並在 PR 寫原因。

第二個，叫它改回來、下次再說一次，問題是下次是新的對話，它不記得。寫進 CLAUDE.md，才是讓「下一個小艾」也知道。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="Claude Code" rows="paper,門口一頁店規=doc,根目錄 CLAUDE.md，兩百行以內|staff,各站的卡片=code,子資料夾 CLAUDE.md、rules（paths）|what,只寫新人看不出來的=doc,指令、位置、流程、團隊的選擇|form,犯錯才加一條=form,每一行背後有一個真的錯|guard,真的不能錯的找警衛=guard,強制的事交給 hook 與權限" />

<v-click>

<div class="mt-4 text-center text-lg">CLAUDE.md 寫<b>AI 看不出來的事</b>，短、具體，<b>跟著錯誤一行一行長</b>。</div>

</v-click>

<!--
重點整理。

（下一步）門口一頁店規：根目錄 CLAUDE.md，兩百行以內。

（下一步）各站的卡片：子資料夾 CLAUDE.md 和 rules。

（下一步）只寫新人看不出來的：指令、位置、流程、團隊的選擇。

（下一步）犯錯才加一條：每一行背後有一個真的錯。

（下一步）真的不能錯的找警衛：強制的事交給 hook 與權限。

（下一步）一句話：CLAUDE.md 寫 AI 看不出來的事，短、具體，跟著錯誤一行一行長。
-->

---
layout: end
---

# 下一集：skills、hooks 與權限

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡。下一集把這門課用到的自訂指令、hooks、權限設定、子代理，完整整理一次，讓你可以帶回自己的團隊。
-->

---
title: 工作區與規格管理
routeAlias: ch02
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code · A 線
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    工作區與規格管理
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「開工前，先把吧台整理好」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
上一集我們看了一個人的 SDD 流程。這一集把工作區建起來：Next.js 專案、規格資料夾、CLAUDE.md，還有 Claude Code 的權限。
-->

---

# 今天要學會的四件事

<v-clicks>

- **建 Next.js 專案**，看懂它送給 AI 的一張紙條（`AGENTS.md`）
- **specs/ 資料夾**：規格、計畫、任務放哪裡，狀態和版本怎麼寫
- **CLAUDE.md**：每個新的 AI 對話都會先讀的交接單
- **Claude Code 的安全設定**：權限、擋住密鑰、擋住不能改的檔案

</v-clicks>

<!--
今天有四件事。

（下一步）建 Next.js 專案，而且看懂 Next.js 自己送給 AI 的一張紙條。

（下一步）specs 資料夾：規格、計畫、任務各放在哪裡，狀態和版本怎麼寫。

（下一步）CLAUDE.md：每個新的 AI 對話，第一件事就是讀它。

（下一步）Claude Code 的安全設定：哪些指令可以直接跑、哪些檔案絕對不能碰。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 新的工讀生第一天上班

<!--
先講故事。
-->

---

# 故事：阿凱整理吧台

小艾每天早上都是「第一天上班」，什麼都不記得。阿凱在吧台放了三樣東西：

<v-clicks>

- 一本**店規**：不管做什麼都不能違反（例如：錢一律由收銀機算）
- 一本**工作說明書**：每道飲料做到什麼程度才算對
- 一張**交接單**貼在吧台：先讀店規、今天做哪一張工作單、做完找我檢查

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-orange-50 border-l-4 border-orange-400 text-gray-700">
另外把<b>保險箱鎖起來</b>、把<b>帳本的舊頁釘死</b>：小艾手再快，也碰不到。
</div>

</v-click>

<!--
小艾有個特性：每天早上都是第一天上班，昨天的事全忘了。

所以阿凱在吧台放了三樣東西。

（下一步）一本店規，不管做什麼都不能違反。例如：錢一律由收銀機算，不聽客人說多少就收多少。

（下一步）一本工作說明書，每道飲料做到什麼程度才算對。

（下一步）一張交接單，貼在吧台最顯眼的地方：先讀店規、今天做哪一張工作單、做完找我檢查。

（下一步）另外，他把保險箱鎖起來，把帳本已經寫好的舊頁釘死。小艾手再快，也碰不到這些東西。
-->

---

# 對應到工作區

<Pairs left="吧台" right="cafe-shop 專案" rows="book,店規=doc,specs/constitution.md|paper,工作說明書=doc,specs/NNN/spec.md|card,交接單=doc,CLAUDE.md|lock,鎖起來的保險箱=key,.env（密鑰）：禁止讀取|cabinet,釘死的帳本舊頁=no,已 commit 的 migration：hook 擋下" />

<!--
對應到專案。

（下一步）店規，就是 constitution.md，專案原則。

（下一步）工作說明書，就是每個功能的 spec.md。

（下一步）交接單，就是 CLAUDE.md。Claude Code 每開一個新對話，會自動讀它。

（下一步）鎖起來的保險箱，是 .env，放資料庫密碼、JWT 密鑰、綠界金鑰的檔案。我們設定成 AI 不准讀。

（下一步）釘死的帳本舊頁，是已經 commit 的資料庫 migration。我們用一個 hook 擋下來，AI 想改，會被拒絕。
-->

---

<Poll question="小艾每天都是第一天上班。哪一樣東西「每次」都會被它讀到？" options="上週 LINE 的對話｜CLAUDE.md｜昨天 AI 對話裡的結論｜你腦袋裡的規則" answer="2" />

<!--
想一想：小艾每天都是第一天上班，哪一樣東西每次都會被它讀到？

（下一步）答案是 CLAUDE.md。Claude Code 每個新對話開始時都會讀它。LINE 的對話、昨天對話的結論、你腦袋裡的規則，新對話全部不知道，除非寫進檔案。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 建專案

<!--
開始動手。
-->

---

# 一行指令建 Next.js 專案

```bash
npx create-next-app@16.5.1 cafe-shop --ts --app --tailwind --eslint --use-npm --yes
cd cafe-shop
npm i prisma@7.10.1 @prisma/client@7.10.1 @prisma/adapter-pg pg jose bcryptjs zod
npm i -D vitest @types/node@22 @playwright/test vite-tsconfig-paths dotenv @types/pg
```

<v-clicks>

- **鎖版本**：`@16.5.1`、`@7.10.1`。課程錄製時 Prisma 的 `latest` 已經是 8 的預覽版（`8.0.0-rc`），不要跟著跳
- 資料庫用 PostgreSQL 18：本機用 Docker 跑一個，上線用雲端的（第 14 集）

</v-clicks>

<div class="mt-2 text-sm text-gray-500">懶得自己裝：下載 <a href="/downloads/sdd-next/cafe-shop-next-starter.zip" download>cafe-shop-next-starter.zip</a>（骨架 + 規格 + CLAUDE.md，還沒有功能）</div>

<!--
建專案只要一行。create-next-app 指定 16.5.1 版，TypeScript、App Router、Tailwind、ESLint。

接著裝這門課會用到的套件：Prisma 和它的 PostgreSQL 連線套件、jose 做登入的 token、bcryptjs 存密碼、zod 檢查輸入；測試用 Vitest 和 Playwright。

（下一步）注意版本都鎖住了。錄這門課的時候，npm 上 Prisma 的 latest 標籤已經指到 8 的預覽版，8.0.0-rc。不鎖版本，你裝到的可能跟課程不一樣，AI 寫的程式也可能對不上。

（下一步）資料庫用 PostgreSQL 18。本機用 Docker 跑一個；上線用雲端的，第 14 集會講。

如果不想自己一步一步裝，可以直接下載 starter 壓縮檔：骨架、規格、CLAUDE.md 都在裡面，但還沒有任何功能。
-->

---

# Next.js 送給 AI 的紙條：AGENTS.md

建好專案就有這個檔案（節錄）：

```md
## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure
may all differ from your training data. Read the relevant guide in
`node_modules/next/dist/docs/` before writing any code.
```

<v-clicks>

- 框架自己承認：**AI 學過的是舊版**。Next.js 16 的 `middleware.ts` 改名成 `proxy.ts`、預設開了 `cacheComponents`……
- 解法：在 CLAUDE.md 用 `@AGENTS.md` 把它帶進來，AI 動手前會先查 `node_modules/next/dist/docs/`

</v-clicks>

<!--
建好專案，你會看到一個 AGENTS.md。這是 create-next-app 自動放的，寫給 AI 看的。

它第一句就說：這不是你認識的 Next.js。這一版有不相容的改動，API、慣例、檔案結構都可能跟你的訓練資料不一樣。寫程式之前，先讀 node_modules 裡的文件。

（下一步）這很有意思：框架自己承認，AI 學過的是舊版。例如 Next.js 16 把 middleware.ts 改名叫 proxy.ts；我們這一版 create-next-app 產生的設定，預設就打開了 cacheComponents。AI 照舊習慣寫，就會寫錯。

（下一步）解法很簡單：在 CLAUDE.md 用 @AGENTS.md 把這張紙條帶進來。之後 AI 遇到不確定的 API，會先去查專案裡附的文件，而不是憑記憶。
-->

---

# specs/ 資料夾

```text
specs/
├── constitution.md        ← 專案原則（店規）
├── README.md              ← 編號、狀態、版本、變更流程
├── 001-auth/spec.md       ← 會員與權限
├── 002-products/ … 006-admin/
├── contracts/openapi.yaml ← API 契約（第 4 集）
├── decisions/ADR-001-…    ← 重要的決定（為什麼這樣做）
└── _template/             ← 新功能從這裡複製
```

<v-click>

- 規格沿用 B 線的同一份：**需求一樣，技術不同**
- 每個功能資料夾之後會長出 `plan.md`（怎麼做）和 `tasks.md`（工作清單）

</v-click>

<!--
這是 specs 資料夾。

constitution 是店規。README 寫規格怎麼編號、怎麼改版。001 到 006，每個功能一個資料夾。contracts 底下是 API 契約，第四集會講。decisions 放重要的決定，叫 ADR，記錄「為什麼這樣做」。_template 是範本，新功能從這裡複製。

（下一步）這六份規格跟 B 線是同一份：需求一樣，技術不同。每個功能資料夾之後會長出 plan.md 和 tasks.md，那是我們自己的技術做法。
-->

---

# constitution：Next.js 版的店規（節錄）

```md
## 2. 程式分層
- `app/api/**/route.ts` 和 Server Action 只負責：讀參數、用 zod 檢查格式、
  呼叫 `lib/services/`、包成 `AppResponse`。不寫商業邏輯、不直接用 Prisma。
- 商業規則（金額、庫存、狀態）只寫在 `lib/services/*.ts`。

## 3. 錢、庫存、狀態
- 金額一律整數（新台幣元），由伺服器用資料庫的價格重新計算。
- 扣庫存用條件式更新（updateMany + stock: { gte: n }），不准「先查再扣」。
```

<v-click>

<div class="mt-2 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
一個人的專案也要分層：<b>規則只在一個地方</b>，AI 下一次才找得到、測試才測得到。
</div>

</v-click>

<!--
這是 Next.js 版的店規，節錄兩段。

第二段，程式分層。route.ts 和 Server Action，只負責讀參數、檢查格式、呼叫 service、包成統一的回應格式。不寫商業邏輯，也不直接碰資料庫。商業規則只寫在 lib/services 裡。

第三段，錢、庫存、狀態。金額一律整數，由伺服器重新算。扣庫存要用條件式更新，不准先查再扣。為什麼？第八集會現場示範。

（下一步）你可能覺得：一個人的專案，分這麼多層幹嘛？原因是：規則只寫在一個地方，下一個 AI 對話才找得到它，測試也才測得到它。Next.js 很容易把查資料庫的程式直接寫進頁面裡，寫久了，同一條規則散在五個頁面。
-->

---

# 一個人的規格管理

| 狀態 | 意思 |
| ---- | ---- |
| 草稿 | 還在寫，不能拿來寫程式 |
| 給客戶確認中 | 已經傳給林店長，等他回覆 |
| 定稿 vX.Y | 可以照著做；之後的修改都要升版 |

<v-clicks>

- **小版本** v1.0 → v1.1：補 AC、改訊息文字；**大版本** v2.0：改規則或 API
- 客戶改需求：**先 commit 規格、再改程式**；變更紀錄寫「誰同意、哪一天」
- LINE 截圖存進 `specs/NNN/客戶確認/`：驗收吵架時的證據

</v-clicks>

<!--
規格的狀態有三種常用的：草稿，還不能寫程式；給客戶確認中，已經傳給林店長；定稿，可以照著做，之後改要升版。

（下一步）版本分大小。小版本是補驗收條件、改訊息文字，已經寫好的程式不太受影響。大版本是改規則或 API，程式要跟著改。

（下一步）客戶改需求的時候，先 commit 規格，再改程式。變更紀錄寫清楚誰同意、哪一天。

（下一步）一個人接案特別推薦的一招：把客戶在 LINE 的同意截圖，存進規格資料夾。驗收的時候，「我當初不是這樣說的」，翻出來就好。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 交接單與鎖

<!--
接著寫交接單，再把鎖裝上。
-->

---

# CLAUDE.md（節錄）

```md
# 轉角咖啡線上商店（Next.js 版）
一個人接的案子，客戶是轉角咖啡的林店長。這是一個規格驅動的專案。

@AGENTS.md

## 先讀這些
- 專案原則（不能違反）：@specs/constitution.md

## 工作方式
1. 動手前先找到對應的規格與驗收條件（AC 編號）。找不到就停下來問。
2. 規格不清楚、互相矛盾：先回報，不要自己挑一個解釋。
3. 一次只做 tasks.md 的一個任務；做完跑測試、打勾，再停下來讓我檢查。

## 不可以做的事
- 改已經 commit 過的 migration
- 伺服器的密鑰不能用 NEXT_PUBLIC_ 開頭
```

<!--
這是 CLAUDE.md，節錄。

開頭兩句介紹專案。接著 @AGENTS.md 和 @specs/constitution.md：前面加 @，代表把那個檔案的內容一起帶進來，每次對話都會讀到。

工作方式三條：先找規格和 AC；不清楚就回報，不要自己挑一個解釋；一次只做一個任務，做完停下來讓我檢查。

不可以做的事，列出最危險的幾件。其中 NEXT_PUBLIC_ 這條是 Next.js 特有的：環境變數用 NEXT_PUBLIC_ 開頭，會被打包進瀏覽器的程式碼，任何人都看得到。密鑰絕對不能這樣命名。
-->

---

# .claude/settings.json：權限

```json
"permissions": {
  "allow": ["Bash(npm test)", "Bash(npx prisma migrate dev *)", "Bash(git status *)", "…"],
  "deny":  ["Read(./.env)", "Read(./.env.*)",
            "Bash(npx prisma migrate reset *)", "Bash(git push *)"]
}
```

<v-clicks>

- **allow**：常用又安全的指令，不用每次問你
- **deny**：絕對不行。`migrate reset` 會**清空整個資料庫**；`.env` 裡是密鑰
- 第一次用要「信任這個資料夾」，否則 allow 不會生效：

</v-clicks>

<v-click>

```text
Ignoring 14 permissions.allow entries from .claude/settings.json: this workspace
has not been trusted. Run Claude Code interactively here once and accept the trust dialog…
```

</v-click>

<!--
權限寫在 .claude/settings.json，這個檔案要 commit，換電腦也一樣。

（下一步）allow 是常用又安全的指令，例如跑測試、產生 migration、看 git 狀態，AI 可以直接跑，不用每次問你。

（下一步）deny 是絕對不行的。prisma migrate reset 會清空整個資料庫，開發中不小心跑了，種子資料以外的東西全部不見。.env 裡是密鑰，AI 不需要看。

（下一步）還有一個小地方：第一次在一個資料夾用 Claude Code，它會問你要不要信任這個資料夾。沒信任之前，allow 清單不會生效。

（下一步）這是我們錄課時真的看到的訊息：忽略 14 條 allow，因為這個工作區還沒被信任。所以第一次請用互動模式打開，按下信任。
-->

---

# hook：把帳本的舊頁釘死

`.claude/hooks/protect-files.mjs`（AI 每次要改檔案之前都會先跑）：

```js
if (/^prisma\/migrations\/.+\/migration\.sql$/.test(rel) && 已經commit(rel)) {
  block(`不可以修改已經 commit 的 migration ${rel}（constitution 6）。` +
        `請改 prisma/schema.prisma，再用 npx prisma migrate dev 產生新的 migration。`);
}
```

<v-clicks>

- `exit 2` = 擋下來，訊息會傳給 AI，它就知道**為什麼不行、該怎麼做**
- 寫在 CLAUDE.md 是「請你不要」，hook 是「你做不到」
- 但它只擋 Edit / Write：hook 是**護欄，不是牢籠**（AI 用別的指令還是可能繞過，所以 CLAUDE.md 也寫了「被擋下就停下來回報」）

</v-clicks>

<!--
最後是 hook。這是一支小程式，AI 每次要改檔案之前，Claude Code 會先跑它。

它檢查：要改的檔案是不是 prisma/migrations 底下、而且已經 commit 過的 migration。是的話，就擋下來，並告訴 AI：請改 schema.prisma，再產生新的 migration。

（下一步）程式用 exit 2 結束，代表擋下來；印出的訊息會傳給 AI，它就知道為什麼不行，以及正確的做法。

（下一步）差別在這裡：寫在 CLAUDE.md 是「請你不要」，AI 有時候會忘記；hook 是「你做不到」。

（下一步）不過 hook 只擋編輯和寫入的工具。AI 如果改用終端機指令去改檔案，hook 擋不到。所以它是護欄，不是牢籠。我們在 CLAUDE.md 也寫了：被擋下來，就停下來回報，不要換方法繞過去。
-->

---

<Poll question="哪一件事只寫在 CLAUDE.md 不夠，最好用權限或 hook 擋住？" options="測試名稱以 AC 開頭｜不准讀 .env、不准清空資料庫｜一次只做一個任務｜commit 訊息的格式" answer="2" />

<!--
想一想：哪一件事只寫在 CLAUDE.md 不夠，最好用權限或 hook 擋住？

（下一步）答案是第二個：讀密鑰、清空資料庫。這兩件事一旦發生就收不回來，不能靠 AI 記得。

其他三個是工作習慣，寫在 CLAUDE.md 就夠了，就算 AI 偶爾忘記，你檢查的時候看得出來，也改得回來。
-->

---

# 每個任務前：git commit 是存檔點

<v-clicks>

- 開始一個任務前 `git status` 要乾淨：AI 改壞了，`git restore .` 就回來
- Claude Code 自己也能倒帶：按兩下 **Esc** 或 `/rewind`，對話和檔案一起回去
- 一個任務一個 commit：`feat(003-cart): T3 加入購物車 [AC-01..AC-05]`，之後查「這段為什麼這樣寫」找得到規格

</v-clicks>

<!--
最後一個習慣：git commit 是你的存檔點。

（下一步）開始一個任務之前，git status 要是乾淨的。AI 改壞了，一個指令就回到開始前。

（下一步）Claude Code 自己也能倒帶：按兩下 Esc，或輸入 rewind，選一個時間點，對話和檔案一起回去。

（下一步）一個任務一個 commit，訊息寫規格編號、任務編號、AC 編號。半年後你想知道「這段程式為什麼這樣寫」，從 commit 就找得到規格。
-->

---

# 重點整理

<Pairs left="吧台" right="cafe-shop 專案" rows="paper,Next.js 的紙條=doc,AGENTS.md：先查 node_modules 的文件|book,店規=doc,constitution.md|card,交接單=doc,CLAUDE.md（@ 帶入檔案）|lock,保險箱=key,deny：.env、migrate reset|cabinet,釘死的舊頁=no,hook 擋已 commit 的 migration" />

<!--
整理一下。

Next.js 自己送的紙條 AGENTS.md，提醒 AI 先查專案裡的文件。

店規是 constitution，交接單是 CLAUDE.md，用 @ 把重要的檔案帶進來。

保險箱是 deny 權限：不准讀 .env，不准清空資料庫。

釘死的帳本舊頁，是擋住已 commit migration 的 hook。
-->

---
layout: end
---

# 下一集：從需求訪談到規格

讓 AI 審規格、找出模糊地帶，整理成問題給客戶

<!--
工作區準備好了。下一集，我們讓 AI 審規格，把模糊的地方找出來，整理成問題問林店長。我們下一集見。
-->

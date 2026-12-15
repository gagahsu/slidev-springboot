---
title: 部署到 Vercel
routeAlias: ch14
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code · A 線
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    部署到 Vercel
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「搬進新店面之前，先在舊店面演練一次」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
這一集講上線。我們請 AI 寫部署清單，它第一句話就說：現在還不能上線。我們會查證它說的每一個陷阱，然後在自己的電腦上，用正式環境的設定完整演練一次。
-->

---

# 今天要學會的三件事

<v-clicks>

- **部署清單交給 AI 寫，但要它查官方文件、寫出查不到的**
- **在乾淨的環境重現一次**：clone → 安裝 → build，第一次部署會壞的地方，先在自己電腦上壞
- **正式資料庫只用一個指令**：`prisma migrate deploy`；種子資料帶 `VERCEL_ENV=production`

</v-clicks>

<!--
三件事。

（下一步）部署清單交給 AI 寫。它要去查 Vercel 和 Prisma 的官方文件，查不到的要寫出來。

（下一步）在乾淨的環境重現一次。你的電腦上有很多東西是之前留下來的，Vercel 上沒有。clone 一份新的、安裝、build，第一次部署會壞的地方，先在自己電腦上壞掉。

（下一步）正式資料庫只用一個 migration 指令：migrate deploy。種子資料要帶正式環境的變數，不然規則不會生效。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 搬到新店面

<!--
先講故事。
-->

---

# 故事：轉角咖啡開分店

<v-clicks>

- 林店長租了新店面。搬家前，阿凱列了一張**搬家清單**
- 新店的鑰匙、保險箱密碼**重新打一副**，不沿用舊店的；練習用的假鈔不准帶過去
- 帳本**照抄到最新一頁**，不能從頭重寫；寫過的頁不撕
- 搬之前，在舊店**照清單演練一次**：發現咖啡機的插頭新店根本沒有
- 鐵捲門的定時器：說明書寫「只在正式營業的店面運作」

</v-clicks>

<!--
轉角咖啡開分店。

（下一步）林店長租了新店面，阿凱先列一張搬家清單。

（下一步）新店的鑰匙和保險箱密碼重新打一副，不沿用舊店的。練習用的假鈔，不准帶過去。

（下一步）帳本照抄到最新一頁。不能從頭重寫，寫過的頁也不能撕。

（下一步）搬之前，在舊店照清單演練一次。結果發現咖啡機的插頭，新店根本沒有。演練就是為了在搬家那天之前發現這種事。

（下一步）鐵捲門的定時器，說明書上寫，只在正式營業的店面運作。這種限制，要先讀說明書。
-->

---

# 對應到部署

<Pairs left="轉角咖啡" right="部署" rows="doc,搬家清單=doc,docs/deploy.md|key,重新打一副鑰匙=key,JWT_SECRET、CRON_SECRET 重新產生|no,假鈔不准帶過去=no,TEST_DATABASE_URL、SEED_* 不設在 Vercel|book,帳本照抄到最新一頁=cabinet,prisma migrate deploy|machine,咖啡機的插頭=code,乾淨 clone 的 build 失敗|lock,定時器只在正式店面=server,Vercel Cron 只打 production" />

<!--
對應到部署。

（下一步）搬家清單，是 docs/deploy.md。

（下一步）重新打一副鑰匙：JWT 和排程的密鑰，正式環境重新產生，不沿用本機的。

（下一步）假鈔不准帶過去：測試資料庫的網址、種子資料的設定，不設在 Vercel 上。

（下一步）帳本照抄到最新一頁：prisma migrate deploy，只套用還沒套用的 migration。

（下一步）咖啡機的插頭：乾淨的環境 build 會失敗，等一下實際看。

（下一步）定時器只在正式店面：Vercel 的排程只打 production。
-->

---

<Poll question="本機 build 一直都成功。推到 Vercel 第一次部署，最可能在哪裡失敗？" options="Vercel 的 Node.js 版本太舊｜本機有、Git 裡沒有的東西：產生出來的檔案、.env｜Next.js 不支援 Vercel｜網路太慢" answer="2" />

<!--
想一想：本機 build 一直都成功，推到 Vercel 第一次部署，最可能在哪裡失敗？

（下一步）本機有、Git 裡沒有的東西。像是 Prisma 產生出來的程式、.env 檔。它們被 .gitignore 擋掉，你的電腦上有，Vercel 上沒有。所以要用一份乾淨的 clone 演練。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 部署清單

<!--
來看 AI 寫的部署清單。
-->

---

# 提示詞

<v-clicks>

- 「這個專案要部署到 Vercel（Pro 方案，林店長付費），資料庫用雲端的 PostgreSQL。請寫 `docs/deploy.md`」
- 要涵蓋：每個環境變數在 production 怎麼設、資料庫連線方式、migration 什麼時候用什麼指令、排程、**規格裡跟上線有關的規則**、上線前的手動檢查
- 「請查 Vercel、Prisma 的官方文件，用到的網址寫在文件最後，標上查閱日期。**查不到就寫查不到**」
- 「也把你發現『**規格或程式還沒準備好上線**』的地方列在最後一節」

</v-clicks>

<!--
提示詞是這樣寫的。

（下一步）先講清楚情境：Vercel Pro，林店長付費，雲端的 PostgreSQL。產出是 docs/deploy.md。

（下一步）列出要涵蓋的範圍。注意第五項：規格裡跟上線有關的規則。我們前幾集寫進規格的東西，像是正式網站不開放結帳、種子密碼的規則，部署時都要照做。

（下一步）一樣要它查官方文件，網址和日期寫下來，查不到就寫查不到。

（下一步）最後一句最重要：還沒準備好上線的地方，列出來。
-->

---

# 第一句話：還不能上線

<v-clicks>

- 「結論先說：**現在的程式還不能把正式網址給客人**」——花了 1.7 美元、6 分鐘，323 行
- ① 005 R15「正式網站不開放結帳」還沒做：現在部署，客人可以下單、扣庫存，但**付不了錢**，30 分鐘後被取消
- ② Vercel 的檔案系統是唯讀的：後台上傳的圖片存在 `/uploads/`，**在 Vercel 上做不到**，要改 002 規格、問林店長
- ③ 種子資料建管理員時，一定會一起建 **16 個示範商品**，重跑還會把價格、庫存蓋回示範值
- 第 ② 項，上一集的 `/spec-review 006` 也找到了——**兩個不同的審查，對到同一個問題**

</v-clicks>

<!--
清單交回來，第一句話就是結論：現在的程式還不能上線。這次花了 1.7 美元，大約六分鐘。

（下一步）第一，正式網站不開放結帳那條規則還沒做，它正在跑的 005 任務裡。現在部署，客人可以下單、扣庫存，但付不了錢，三十分鐘後訂單被取消。這比不能下單還糟。

（下一步）第二，Vercel 的檔案系統是唯讀的。後台上傳的圖片規格寫存在 uploads 資料夾，在 Vercel 上做不到。要改商品的規格，問林店長圖片要放哪裡。

（下一步）第三，種子資料。規格規定管理員只能由 seed 建立，可是 seed 建管理員時，一定會順便建十六個示範商品，重跑還會把價格蓋回示範值。正式資料庫不能這樣。

（下一步）第二項，上一集的規格審查也找到了。兩次不同的審查，從不同的方向，對到同一個問題。這種問題通常是真的。
-->

---

# 我驗證了一個：乾淨的 clone 會 build 失敗

```bash {1|2-4|5-6|all}
git clone cafe-shop build-clone && cd build-clone && npm ci
npm run build
# Error: Turbopack build failed with 3 errors:
# Module not found: Can't resolve './generated/prisma/client'
npx prisma generate      # 沒有 DATABASE_URL：
# PrismaConfigEnvError: Cannot resolve environment variable: DATABASE_URL
```

<v-click>

- 原因：Prisma 7 產生的程式在 `lib/generated/`，被 `.gitignore` 擋掉；`package.json` 沒有 `prisma generate`
- 修法：Vercel 的 Build Command 改成 `prisma generate && next build`；`DATABASE_URL` 在 Vercel 有設就好（清單第 69 行有寫）。我帶一個假的網址再跑：build 成功

</v-click>

<!--
清單說照預設部署會 build 失敗。我自己驗證。

（下一步）clone 一份乾淨的，npm ci 安裝。

（下一步）npm run build。失敗，三個錯誤，找不到 Prisma 產生的 client。

（下一步）先跑 prisma generate。又一個錯誤：沒有 DATABASE_URL。Prisma 7 的設定檔一定要讀到這個變數。

（下一步）原因是 Prisma 產生的程式被 gitignore 擋掉，package.json 也沒有產生的步驟。我的電腦上一直都有，所以本機從來沒壞過。修法是 build 指令前面加 prisma generate；DATABASE_URL 在 Vercel 上本來就會設。這一點清單也寫了。我帶一個假的網址再跑一次，build 成功。

這就是咖啡機的插頭：搬家那天才發現，就是上線那天網站掛掉。
-->

---

# 正式資料庫的兩個指令

```bash {1-2|4-5|7-9|all}
# 直連網址只放在這個 shell，不寫進 .env
read -rs PROD_DIRECT_URL

DATABASE_URL="$PROD_DIRECT_URL" npx prisma migrate status
DATABASE_URL="$PROD_DIRECT_URL" npx prisma migrate deploy

# 種子資料：一定要帶 VERCEL_ENV=production
VERCEL_ENV=production DATABASE_URL="$PROD_DIRECT_URL" \
  SEED_ADMIN_EMAIL=… SEED_ADMIN_PASSWORD=… npx prisma db seed
```

<v-click>

清單的提醒：**`migrate dev`、`migrate reset`、`db push`、`npm run test:db` 絕對不能指到正式資料庫**

</v-click>

<!--
正式資料庫，清單給了兩組指令。

（下一步）直連網址只放在這個終端機的變數裡，用 read -rs 貼上，畫面不顯示，也不寫進 .env。網站平常用的是供應商的 pooled 網址；migration 要用直連的。

（下一步）先看狀態，再套用。migrate deploy 只套用還沒套用的，不重設、不刪資料。

（下一步）種子資料。清單抓到一個陷阱：seed 在你自己的電腦上跑，環境變數不是 production，所以「正式環境密碼至少 12 字元」、「正式環境不建示範會員」這兩條規則都不會生效，而且會讀到你本機的 .env。所以一定要帶 VERCEL_ENV=production。

（下一步）還有一份黑名單：migrate dev、migrate reset、db push、跑測試，絕對不能指到正式資料庫。測試會清空資料庫。
-->

---

# 排程：我也查了一次

<v-clicks>

- 「To trigger a cron job, Vercel makes an HTTP GET request to your project's **production** deployment URL.」
- 「Cron jobs **do not follow redirects**.」「Vercel **will not retry** an invocation if a cron job fails.」
- 「Cron job delivery is **best effort**」→ 我們的逾時取消，每張訂單自己一個交易、可以重複執行（第 8 集）
- 新發現：「Cron Jobs are a **legacy** feature and will be migrated to Schedules in the future.」——清單寫「什麼時候、怎麼遷移**查不到**」
- 清單沒寫到、我補的：Vercel 文件建議 `pg` 連線池用 `@vercel/functions` 的 `attachDatabasePool`（清單列在「上線前最好處理」）

</v-clicks>

<!--
排程的部分，我去 Vercel 文件逐句對了一次。

（下一步）排程只打 production 的網址。preview 部署不會跑。

（下一步）不會跟著轉址，失敗不會重試。

（下一步）而且只是盡量送到，可能漏、可能重複。所以第八集的逾時取消，每張訂單自己一個交易，可以重複執行。規格在那時候就準備好了。

（下一步）新發現：Vercel 文件寫，Cron Jobs 是舊功能，之後會遷移到 Schedules。清單有寫這件事，也老實說什麼時候、怎麼遷移查不到。

（下一步）最後一個：Vercel 建議連線池用 attachDatabasePool。這一項清單有寫，列在上線前最好處理。我只是去確認這個函式真的存在。
-->

---

# 環境變數會漂移

<v-clicks>

- 第 9 集 T3：AI 在 `.env.example` 加了 `ECPAY_QUERY_URL`，**我自己的 `.env` 沒跟上**
- 九個任務之後，T12 的 e2e：「綠界設定缺少環境變數：`ECPAY_QUERY_URL`」→ 500
- 上線時一樣：Vercel 上的環境變數是**你手動填的**，範本改了，它不會自己更新
- 清單的做法：`.env.example` 每一個變數都列在表上，寫清楚 Production、Preview 各怎麼設，**哪些不能設**（`TEST_DATABASE_URL`、`SEED_*`）
- 程式的做法：缺變數時**列出名稱、不列值**（T3 的 `getEcpayConfig`），一看就知道少了哪個

</v-clicks>

<!--
部署還有一個常見的坑：環境變數漂移。

（下一步）第九集 T3，AI 在 .env.example 加了一個新變數。範本更新了，我自己的 .env 沒跟著加。

（下一步）九個任務之後，T12 跑畫面測試，建付款的時候才發現少一個變數，回 500。

（下一步）上線也一樣。Vercel 上的環境變數是你在後台一個一個填的，範本改了，它不會自己更新。新功能上線那天才 500。

（下一步）清單的做法是把每一個變數列成表，正式環境、預覽環境各怎麼設，還有哪些絕對不能設。

（下一步）程式的做法是缺變數時，錯誤訊息列出缺了哪些變數的名稱，但不列出值。名稱讓你一眼知道要補什麼，值不印出來，密鑰才不會跑進 log。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 上線演練

<!--
最後，在自己電腦上演練一次。
-->

---

# 演練一：正式資料庫

```text {1-3|5|7-8|10-11|all}
$ DATABASE_URL=$PROD npx prisma migrate status
Following migration have not yet been applied:
20261214182312_init
$ DATABASE_URL=$PROD npx prisma migrate deploy      → All migrations have been successfully applied.

$ （沒帶 VERCEL_ENV）SEED_ADMIN_PASSWORD=Short1234 npx prisma db seed
  → 成功，而且多了一個示範會員 demo@cornercafe.test

$ VERCEL_ENV=production SEED_ADMIN_PASSWORD=Short1234 npx prisma db seed
  → Error: 正式環境的 SEED_ADMIN_PASSWORD 至少要 12 個字元，而且要有英文字母和數字
```

<v-click>

強密碼再跑一次：「（正式環境不建立示範會員）」——但「分類 3 個、商品 **16 個**」照建，清單的第 ③ 項是真的

</v-click>

<!--
演練是我自己在電腦上做的：開一個新的資料庫，當作正式資料庫，用一份乾淨的 clone，完全照清單的指令跑。

（下一步）先看狀態：一個 migration，還沒套用。

（下一步）migrate deploy，套用成功。

（下一步）接著是清單說的陷阱。我故意不帶 VERCEL_ENV，密碼用只有 9 個字的 Short1234。結果成功了，而且多建了一個示範會員。正式環境的規則完全沒生效，因為程式不知道這是正式環境。

（下一步）帶上 VERCEL_ENV=production，同一個密碼，被擋下來，訊息就是規格寫的那句。

（下一步）換成強密碼再跑：不建示範會員，對了。但十六個示範商品照建。清單說的第三個擋上線問題，是真的。正式上線前，這件事要先問林店長：商品資料從哪裡來。
-->

---

# 演練二：用正式環境的設定啟動

```bash {1-2|4-5|7-10|all}
set -a; . prod.env; set +a        # VERCEL_ENV=production、綠界測試商店網址、新的密鑰
npx prisma generate && npm run build && npx next start -p 3100

curl -X POST :3100/api/orders -H "Authorization: Bearer $TOKEN" …
# {"code":503,"message":"線上購物即將開放","data":null}   HTTP 503

curl :3100/api/cron/expire-orders
# {"code":401,"message":"沒有權限","data":null}           HTTP 401
curl :3100/api/cron/expire-orders -H "Authorization: Bearer $CRON_SECRET"
# {"code":200,"message":"OK","data":{"cancelled":0}}
```

<v-click>

首頁出現「線上購物即將開放」，資料庫 0 張訂單。**沒有做的**：真的部署到 Vercel、雲端資料庫、Blob——上線那天照清單第 6 節手動檢查

</v-click>

<!--
演練二，用正式環境的設定啟動網站。

（下一步）環境變數照清單設：VERCEL_ENV 是 production，綠界還是測試商店的網址，密鑰都重新產生。先 prisma generate，再 build，再用 next start 啟動，這就是 Vercel 上會做的事。

（下一步）註冊一個會員、加購物車、下單。回 503，線上購物即將開放。這是第九集林店長那句話變成的規則。客人不會在付不了錢的網站上下單。

（下一步）排程 API：沒帶密鑰 401，帶對的密鑰 200，取消了 0 張。

（下一步）首頁有「線上購物即將開放」，資料庫裡 0 張訂單。

最後要老實說：這門課沒有真的部署到 Vercel、沒有開雲端資料庫和 Blob。你上線那天，照清單第六節的手動檢查做一次。演練能抓到的，是在你電腦上就會壞的東西；抓不到的，是平台本身的設定。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="部署" rows="doc,搬家清單=doc,AI 寫 deploy.md，查官方文件、寫出查不到的|machine,在舊店演練=code,乾淨 clone → npm ci → build|key,重新打鑰匙=key,正式環境的密鑰重新產生|book,帳本只往後抄=cabinet,只用 migrate deploy|no,假鈔不准帶=no,seed 帶 VERCEL_ENV=production|lock,定時器的說明書=server,Cron 只打 production、不重試" />

<!--
整理一下。

搬家清單交給 AI 寫，但要它查官方文件、寫出查不到的。在舊店演練，就是乾淨的 clone、安裝、build。鑰匙重新打，正式環境的密鑰重新產生。帳本只往後抄，只用 migrate deploy。假鈔不准帶，seed 一定要帶 production 的變數。最後，定時器要讀說明書：排程只打 production、失敗不重試。
-->

---
layout: end
---

# 下一集：上線後改規格

林店長：「可以讓客人到店自取嗎？」

<!--
上線之後，需求一定會變。下一集林店長要加一個「到店自取」，我們看新需求怎麼從規格開始，一路改到上線。我們下一集見。
-->

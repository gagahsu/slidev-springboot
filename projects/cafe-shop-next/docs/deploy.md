# 第一次部署（Vercel Pro + 雲端 PostgreSQL）

> 給接案工程師照著做的清單。寫於 2026-12-15，對應 commit `21cc53e`（005-ecpay 做到 T2）。
> 依據：`specs/constitution.md`、001-auth、004-orders（v1.4；R14 的說法 v1.5 改過）、005-ecpay（v1.3；R15 的段落在 2026-12-18 依 v1.4 更新，005 tasks T19）、004 plan §3.4、§5、005 plan §3.6、§5、Vercel 與 Prisma 官方文件（網址在最後一節）。
> **先看最後一節「還沒準備好上線的地方」**：裡面標「擋上線」的沒處理完，不要把 production 網址給客人。

## 0. 整體順序

1. 準備兩個雲端 PostgreSQL 資料庫：正式、preview（§2.1）
2. 建 Vercel 專案、設區域、設 build 指令（§1）
3. 設環境變數（§3）
4. 對**正式資料庫**手動跑 `prisma migrate deploy`（§2.3）
5. 對正式資料庫手動跑 seed，建立林店長的管理員帳號（§2.4）
6. 部署 production、接網域（§1、§4）
7. 跑「上線前手動檢查」（§6）

Migration 和 seed **都不在 Vercel 的 build 裡跑**，理由見 §2.3。

---

## 1. Vercel 專案

- [ ] 專案建在林店長付費的 **Pro** team 底下。`vercel.json` 的每分鐘排程在 Hobby 會部署失敗（004 plan §3.4.1），而且 Hobby 不能做商業用途。
- [ ] Framework 選 Next.js，Root Directory 是 repo 根目錄。
- [ ] **Build Command**：改成（Settings → Build and Deployment → Framework Settings → Override）
  ```
  prisma generate && next build
  ```
  原因：Prisma Client 產生在 `lib/generated/prisma`，這個資料夾在 `.gitignore` 裡，Vercel 上一開始沒有。Prisma 7 的 `npm install` 也不保證會自動跑 `prisma generate`（官方 Vercel 文件建議自己加在 `postinstall` 或 build 裡；Vercel 會快取 `node_modules`，不重新 generate 可能用到舊的 Client）。
  之後如果在 `package.json` 加了 `"postinstall": "prisma generate"`（見最後一節 N3），這裡可以改回預設。
  **不要**照 Prisma 的 Vercel 範例把 `prisma migrate deploy` 加進 build（§2.3）。
- [ ] **Function Region**（Settings → Functions → Function Regions，或 `vercel.json` 的 `"regions"`）：設成**跟正式資料庫同一個區域或最近的區域**。Vercel 新專案預設是 `iad1`（美國華盛頓特區）；客人在台灣、資料庫如果也選亞洲，就一定要改，不然每個查詢都要繞太平洋。區域代碼照 Vercel 的區域清單填，這裡不寫死。
- [ ] Deployment Protection：Vercel 新專案預設是 Standard Protection（保護 preview，不保護 production 網域）。**保持預設**。preview 被保護是 005 plan §5.4 預期的（preview 不接綠界通知）；production 不能開保護，不然 Vercel Cron 和之後的綠界通知都打不進來（後者是 005 plan 的推論，沒有實測）。

## 2. 資料庫

### 2.1 要幾個資料庫

| 資料庫 | 給誰用 | 誰會清空它 |
| ---- | ---- | ---- |
| 正式（production） | Vercel Production | 永遠不清空 |
| preview | Vercel Preview（004 plan §6 T-Q5：preview 接獨立的資料庫） | 可以隨時重建 |
| 本機 `cafe_shop`、`cafe_shop_test` | 本機開發、`npm run test:db` | `test:db` 每個測試都 `TRUNCATE` |

- [ ] 選供應商時確認：PostgreSQL 版本（專案在本機用 18 開發，`prisma/migrations` 是用 18 產生的）、**有沒有連線池（pooler）網址**、連線數上限、有沒有自動備份與還原、資料庫區域（要跟 Vercel Function Region 一致）。
- [ ] 確認正式資料庫的**自動備份有開**，並記下怎麼還原。

### 2.2 連線方式（Vercel Function + Prisma 7 + `@prisma/adapter-pg`）

目前程式（`lib/db.ts`）：每個 Function 實例建一個 `PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) })`，沒有傳任何連線池參數。

Prisma 7 + `pg` adapter 要知道的事（Prisma connection pool 文件）：
- 連線池設定**不能再寫在網址上**（v6 的 `connection_limit`、`pool_timeout` 在 v7 沒有作用），要寫在 `PrismaPg` 的參數裡。
- `pg` 的預設值：`max` = 10、`connectionTimeoutMillis` = **0（沒有逾時）**、`idleTimeoutMillis` = 10 秒。Prisma 升級指南特別提醒：v6 有 5 秒連線逾時，v7 的 `pg` 預設沒有。也就是資料庫連線滿了的時候，請求會一直等，直到 Vercel Function 逾時（Pro 預設 300 秒）。
- Prisma 給 serverless 的建議：連線池設小、用外部 pooler 或供應商的 pooled 網址、`PrismaClient` 建在 handler 外面（`lib/db.ts` 已經是）。
- Vercel 的 Fluid compute：同一個實例會同時處理多個請求，實例被暫停前要把閒置連線關掉。Vercel 建議用 `@vercel/functions` 的 `attachDatabasePool(pool)`，閒置逾時設短（文件舉例 5 秒）。Prisma 的 Vercel 文件也有 `new PrismaPg(pool)` + `attachDatabasePool(pool)` 的範例。**目前程式沒有這樣做**（最後一節 N4）。

PgBouncer 類的 pooler（Prisma PgBouncer 文件）：
- 一定要是 **transaction 模式**。
- PgBouncer 1.21.0 以上**不要**在網址加 `pgbouncer=true`；比較舊的才要。供應商用的是哪一版要問供應商。
- **Migration 不能經過 pooler**：Prisma 的 schema engine 不支援 PgBouncer，典型錯誤是 `prepared statement "s0" already exists`。要用直連網址。

**這個專案的做法（建議）**：

| 用途 | 網址 | 怎麼給 |
| ---- | ---- | ---- |
| 網站執行（Vercel 上的 `DATABASE_URL`） | 供應商的 **pooled 網址**（transaction 模式）；供應商沒有 pooler 才用直連 | Vercel 環境變數 |
| `prisma migrate deploy`、`prisma db seed` | **直連網址** | 只在下指令那一次用環境變數帶入，不寫進任何檔案 |
| Vercel build 裡的 `prisma generate` | 不連資料庫，但 `prisma.config.ts` 的 `env('DATABASE_URL')` 在變數不存在時會丟錯 | Vercel 的 `DATABASE_URL` 有設就好 |

`prisma.config.ts` 讀的是 `DATABASE_URL`（Prisma 7 已經拿掉 `directUrl`），所以下 migration 指令時直接用環境變數蓋掉它（`dotenv` 不會覆蓋已經存在的環境變數）。

**要實測的地方**：購物車與下單用了 `pg_advisory_xact_lock`、互動式交易（`prisma.$transaction(async tx => …)`）和 `FOR UPDATE`。004 plan §5 寫「transaction 模式下可以用，但要實測」。做法：在同一家供應商另開一個**測試用**資料庫，用它的 pooled 網址當 `TEST_DATABASE_URL` 跑一次 `npm run test:db:prepare`（這一步要用直連網址）和 `npm run test:db`。`test:db` 會清空資料庫，**絕對不能指到正式或 preview 資料庫**。

### 2.3 Migration：什麼時候、用什麼指令

**不在 Vercel build 裡跑**：
- build 每次 push 都會跑（含 preview），跑 migration 的時機不受控；build 中途失敗時資料庫可能已經改了一半，而新的程式沒上線。
- Prisma 的 migrate 文件建議 `migrate deploy` 放在 CI/CD 的獨立步驟。（Prisma 的 Vercel 頁面範例把它放在 `vercel-build` 裡，兩份文件說法不一致，這份文件採用前者。）
- Vercel 的 build 拿到的是 pooled 網址，migration 本來就不能走 pooler（§2.2）。

**唯一可以對正式資料庫跑的 migration 指令是 `prisma migrate deploy`**：只套用還沒套用的 migration，不重設、不刪資料、不需要 shadow database。

**絕對不能對正式資料庫跑**：
- `prisma migrate dev`、`prisma migrate reset`（Prisma 文件：「development command and should never be used in a production environment」）
- `prisma db push`（不經過 migration 紀錄，可能要求 `--accept-data-loss`；也違反 constitution §6「結構只用 Prisma Migrate 管理」）
- `npm run test:db`、`npm run test:db:prepare`、`npm run e2e`（會清空資料或建測試資料）

**第一次部署**（在自己電腦上，repo 根目錄，已經 `npm ci`）：

```bash
# 1) 直連網址只放在這個 shell 的變數，不要寫進 .env（.env 裡的 DATABASE_URL 是本機的）
read -rs PROD_DIRECT_URL   # 貼上正式資料庫的「直連」網址，畫面不會顯示

# 2) 先看狀態：應該列出 20261214182312_init 還沒套用
DATABASE_URL="$PROD_DIRECT_URL" npx prisma migrate status

# 3) 套用
DATABASE_URL="$PROD_DIRECT_URL" npx prisma migrate deploy

# 4) 再看一次：Database schema is up to date
DATABASE_URL="$PROD_DIRECT_URL" npx prisma migrate status
```

preview 資料庫照同樣步驟跑一次（用 preview 的直連網址）。

Prisma 文件不建議「從自己電腦對正式資料庫跑 `migrate deploy`」，建議放 CI/CD。第一次上線只有一個 migration、一個人操作，用上面的手動步驟；之後要不要改成 GitHub Actions 見最後一節 N8。

**之後每次有新的 migration**：
1. 新 migration 只能是「舊程式也能跑」的改動（加表、加可為空的欄位、加索引）。要刪欄位、改型別，分兩次上線：先上不再用那個欄位的程式，下一次再刪。
2. 順序：PR merge 前，先對正式資料庫跑上面的 `migrate status` → `migrate deploy` → 再 merge 讓 Vercel 部署新程式。
3. 已經 commit 的 migration 不能改（constitution §6）；`migrate deploy` 發現已套用的 migration 被改過會出警告，看到就停下來。

### 2.4 種子資料（管理員帳號）

規則（001-auth：ADMIN **只由 seed 建立**；001 tasks「已決定（2026-12-15，T14 開工前）」；`prisma/seed-password.ts`）：
- 「正式環境」= `NODE_ENV === 'production'` 或 `VERCEL_ENV === 'production'`。
- 管理員密碼：空值、`Admin1234` 在任何環境都拒絕；正式環境要 **12 個字元以上，同時有英文字母和數字**。
- 正式環境**不建立示範會員**（就算 `SEED_USER_EMAIL`、`SEED_USER_PASSWORD` 有設也略過）。

**陷阱**：seed 在自己電腦上跑，`NODE_ENV`、`VERCEL_ENV` 都不是 production，上面兩條「正式環境」規則**不會生效**；而 `seed.ts` 會用 `dotenv` 讀本機 `.env`，本機 `.env` 裡的 `SEED_USER_*` 會被讀進來，**示範會員就會被建到正式資料庫**。所以指令裡**一定要帶 `VERCEL_ENV=production`**。

**陷阱 2**：`seed.ts` 除了管理員，還會建 3 個分類和 16 個**示範商品**（價格、庫存是為了測試設計的，含一個下架商品），而且重跑時會用商品名稱、SKU 把價格和庫存**蓋回示範值**。正式資料庫要不要這些商品還沒決定（最後一節 B3）。決定之前：**正式資料庫只跑一次 seed，之後不要重跑**。

```bash
# 管理員密碼：產生一組亂數（長度 24、英數混合；seed 會再檢查一次）
node -e "console.log(require('crypto').randomBytes(18).toString('base64url'))"

read -rs PROD_DIRECT_URL
read -r  ADMIN_EMAIL        # 林店長實際收信的 Email，不要用 admin@cornercafe.test
read -rs ADMIN_PASSWORD     # 上面產生的密碼

VERCEL_ENV=production \
DATABASE_URL="$PROD_DIRECT_URL" \
SEED_ADMIN_EMAIL="$ADMIN_EMAIL" \
SEED_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
npx prisma db seed
```

- 輸出要看到 `ADMIN <email>` 和 `（正式環境不建立示範會員）`。沒看到第二行就是 `VERCEL_ENV` 沒帶到，立刻到資料庫刪掉示範會員。
- 密碼用密碼管理器交給林店長，不要用 LINE、Email 傳明文。
- Prisma 7 的 `migrate dev`、`migrate reset` 不會再自動跑 seed，`migrate deploy` 也不會；seed 只有自己下 `prisma db seed` 才會跑。
- `SEED_*` **不要**設在 Vercel（Vercel 上不跑 seed）。

## 3. 環境變數

在 Vercel：Settings → Environment Variables。三個環境分開設：**Production**、**Preview**、**Development**（只給 `vercel dev`／`vercel env pull` 用；這個專案本機用 `.env`，Development 全部不設）。

Vercel 的規則（環境變數文件）：
- **改了不會影響已經部署的版本，要重新部署才生效**（`CRON_SECRET` 也一樣）。
- 密鑰類請選 **Secret**（存了之後只能寫不能讀）；`Config` 類的值有權限的成員都看得到。
- 程式在 build 和執行時都讀得到這些值。
- 本機 `.env` 不會被上傳（`.gitignore` 有 `.env*`），Vercel 上看不到 `.env` 的值；每一個都要在 Vercel 自己設。

| 變數 | Production | Preview | 類型 | 說明 |
| ---- | ---- | ---- | ---- | ---- |
| `DATABASE_URL` | 正式資料庫的 **pooled** 網址（§2.2） | preview 資料庫的網址 | Secret | **兩邊一定要不同**。build 的 `prisma generate` 也需要它存在 |
| `TEST_DATABASE_URL` | **不設** | **不設** | — | 只給本機 `npm run test:db`，那個資料庫會被清空。設錯就是清空正式資料 |
| `JWT_SECRET` | **新產生**的亂數（下面的指令） | 另外**新產生**一組，跟 Production 不同 | Secret | 不能沿用本機 `.env` 的值。Production 和 Preview 不同，preview 簽出來的 token 才不能拿去登入正式網站。換掉它 = 所有人被登出 |
| `CRON_SECRET` | **新產生**的亂數（至少 32 字元，程式少於 32 字元會回 500 不執行） | **不設**（004 plan T-Q5；preview 不跑排程，手動打只會回 500，是預期的） | Secret | Vercel Cron 會自動帶 `Authorization: Bearer <CRON_SECRET>`。改了要重新部署 |
| `ECPAY_MERCHANT_ID` | `3002607`（綠界**測試**商店） | 同左 | Config | 這一版只接綠界測試環境（005 R15）。**不要**填林店長的正式商店代號。R15 的開關也看它：production 的商店代號是 `3002607` 或沒設 → 不開放結帳（005 v1.4 R15） |
| `ECPAY_HASH_KEY` | `pwFHCqoQZGmho4w6`（測試，公開的） | 同左 | Config | 正式商店的 HashKey 要等 005 另開規格版本才設，而且只設在 Production |
| `ECPAY_HASH_IV` | `EkRm7iFT261dpevs`（測試，公開的） | 同左 | Config | 同上 |
| `ECPAY_CASHIER_URL` | `https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5` | 同左 | Config | **R15 的開關看它和 `ECPAY_MERCHANT_ID`**（005 v1.4 R15、plan §3.6）：production 只有這個網址是 `https`、不帶埠號、主機（去掉結尾的點）剛好是 `payment.ecpay.com.tw`，而且商店代號有設、不是 `3002607` 才開放結帳；其他一律關。這一版填測試網址 → 不開放結帳；沒設、打錯也是關的（v1.3 時打錯會開，T19 已改） |
| `ECPAY_QUERY_URL` | （`.env.example` 還沒有；005 T3 會加） | | Config | 005 T3 完成後照 005 plan §2 補設。值等 T3 寫進 `.env.example` 再抄，這份文件不猜 |
| `PUBLIC_BASE_URL` | 正式網址，`https://` 開頭、**不要結尾的 `/`**，而且是**不會再轉址的那個網域**（有 www 就用 www） | 規格沒定（最後一節 N6）；目前程式還沒有讀它 | Config | 綠界的 `ReturnURL`、`OrderResultURL` 用它組（005 plan §3.3） |
| `SEED_ADMIN_EMAIL` | **不設** | **不設** | — | 只在 §2.4 的指令裡帶 |
| `SEED_ADMIN_PASSWORD` | **不設** | **不設** | — | 同上 |
| `SEED_USER_EMAIL` | **不設** | **不設** | — | 示範會員，正式環境本來就不會建立 |
| `SEED_USER_PASSWORD` | **不設** | **不設** | — | 同上 |

產生亂數（`JWT_SECRET`、`CRON_SECRET` 各產生一次，Production、Preview 各自一組）：
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

其他注意：
- 任何伺服器密鑰都**不能**用 `NEXT_PUBLIC_` 開頭（constitution §4）。
- `VERCEL_ENV` 是 Vercel 自動給的系統變數（`production`、`preview`、`development`），**不要自己設**；R15 的開關、seed 的「正式環境」判斷都靠它。
- `NODE_ENV`：不要自己設。Vercel 文件沒寫 preview 部署的 `NODE_ENV` 是什麼（查不到）；程式只拿它決定 cookie 要不要加 `Secure`（`lib/auth/session.ts`），`next build`／`next start` 在 Vercel 上都是 production build，§6 會實際檢查 cookie。

## 4. 排程（Vercel Cron）

`vercel.json`：
```json
{ "crons": [{ "path": "/api/cron/expire-orders", "schedule": "* * * * *" }] }
```
每分鐘把下單超過 30 分鐘還沒付款的訂單取消、庫存加回（004 R8，AC-11）。

Vercel 的規則（Cron Jobs 文件，2026-12-15 查）：
- **只在 production 部署執行**，preview 不跑。
- 每分鐘一次只有 Pro（含）以上可以；時區固定 UTC（每分鐘的排程不受影響）。
- Vercel 對 production 網址送 **GET**，user-agent `vercel-cron/1.0`；專案有 `CRON_SECRET` 時自動帶 `Authorization: Bearer <CRON_SECRET>`。
- **改 `CRON_SECRET` 要重新部署才生效**（每個部署帶的是部署那時的值）。
- **不跟隨轉址**：回 3xx 就結束。production 網域如果設了轉址（例如沒有 www 轉到 www），要確認排程打到的不是會被轉址的那個（§6 看 cron 紀錄是 200）。
- **失敗不重試**；可能漏跑、也可能重複跑；跑太久時下一次可能跟上一次重疊。程式用「狀態還是待付款才改」的條件式更新，重複、重疊都只會加回一次庫存（004 plan §3.4.3）。
- 執行時間上限跟一般 Function 一樣（Pro + Fluid compute 預設 300 秒）。程式每次最多取消 200 張。
- Vercel 標示 Cron Jobs 是 **legacy**，之後會遷移到「Schedules」。遷移的時間與做法**查不到**；上線後每次動到排程前再查一次文件。

程式這邊（`lib/auth/cron.ts`）：`CRON_SECRET` 沒設或少於 32 字元 → 500、不執行；沒帶或不符 → 401 `沒有權限`。

## 5. 規格裡跟上線有關的規則

| 來源 | 規則 | 上線時要確認什麼 |
| ---- | ---- | ---- |
| 005 R15、004 R14、AC-20 | 正式網站（production 部署）在**確定接上綠界正式環境之前不開放結帳**（005 v1.4 R15：付款網址是 `https`、不帶埠號、主機去掉結尾的點後剛好是 `payment.ecpay.com.tw`，而且商店代號有設、不是 `3002607` 才開，其他一律關；這一版接測試環境，所以是關的）：首頁顯示 `線上購物即將開放`；購物車頁不顯示「前往結帳」、改顯示同一句；結帳頁只顯示這句；訂單頁不顯示「前往付款」；`POST /api/orders` 和產生付款表單回 503 `線上購物即將開放`，不建立訂單、不扣庫存。逛商品、購物車照常；preview、本機不受影響 | **程式還沒做**（005 T11，最後一節 B1）。做完後照 §6 檢查 |
| 005 R14、AC-21 | 模擬付款通知是本機指令 `npm run ecpay:notify`，不是 API、不會部署；目標不是本機、商店不是測試商店時拒絕執行 | 部署後確認網站上沒有任何模擬付款的 API 或按鈕 |
| 005 §範圍、待釐清 | 這一版只接綠界測試環境；切換正式環境要**另開規格版本**（正式金鑰只設在 Production、換網址、實際付一筆再退款），同時拿掉 R15 和 004 R14 | 不要自己把 Production 的 `ECPAY_*` 換成正式值 |
| 005 plan §5.4 | preview 不接綠界通知（被部署保護擋下是預期的） | 不在 preview 開保護例外、不把 bypass 密鑰放進網址 |
| 001 §1、tasks T14 已決定 | ADMIN 只由 seed 建立；正式環境管理員密碼 ≥ 12 字元、英數混合；`Admin1234` 任何環境拒絕；正式環境不建立示範會員 | §2.4 帶 `VERCEL_ENV=production` |
| 004 R8 | 逾時取消由 Vercel Cron 每分鐘呼叫，要帶密鑰；Pro 方案，費用林店長 | §4 |
| 004 plan §6 T-Q5 | preview 接獨立的資料庫；`CRON_SECRET` 只設在 production | §3 |
| ADR-002 | 登入 cookie `session`：`HttpOnly`、`SameSite=Lax`、`Path=/`、`Max-Age=7200`；**正式環境加 `Secure`** | §6 用瀏覽器開發者工具看 |
| constitution §4 | 密碼、JWT 密鑰、資料庫網址、綠界金鑰只放環境變數；不能 `NEXT_PUBLIC_` | §3 |
| constitution §6 | 結構只用 Prisma Migrate 管理，已 commit 的 migration 不能改 | §2.3：只用 `migrate deploy`，不用 `db push` |

## 6. 上線前手動檢查

**部署前**
- [ ] 最後一節標「擋上線」的項目都處理完了（或林店長書面同意先不處理）
- [ ] `npm test`、`npm run test:db`、`npm run e2e`、`npm run lint`、`npm run contract:check`、`npm run build` 在本機全過
- [ ] `npm run build` 的輸出裡 `/api/cron/expire-orders` 是動態（ƒ），首頁、購物車、結帳頁也是（R15 要在執行時讀環境變數，005 plan §3.6）
- [ ] 本機用 `VERCEL_ENV=production npm run start` 開一次，首頁有 `線上購物即將開放`、購物車沒有「前往結帳」（005 tasks T11 的手動檢查）
- [ ] `git log -p` 看過沒有密鑰被 commit；`.env` 沒有進 Git
- [ ] Vercel 的 Production、Preview 環境變數照 §3 的表逐一對過；`TEST_DATABASE_URL`、`SEED_*` 不在 Vercel 上
- [ ] 正式資料庫 `prisma migrate status` 是 up to date；管理員帳號已建立；正式資料庫裡**沒有** `user@cornercafe.test`
- [ ] 正式資料庫的自動備份有開

**部署後（production 網址）**
- [ ] 首頁顯示 `線上購物即將開放`（R15、AC-20）
- [ ] 商品列表、商品明細、搜尋正常（002）
- [ ] 註冊一個自己的帳號、登入、登出正常；瀏覽器開發者工具看 `session` cookie 有 `HttpOnly`、`Secure`、`SameSite=Lax`（ADR-002）
- [ ] 購物車加商品正常；購物車頁**沒有**「前往結帳」，改顯示 `線上購物即將開放`
- [ ] 直接打開 `/checkout`：只顯示 `線上購物即將開放`
- [ ] `curl -X POST https://<正式網址>/api/orders -H "Authorization: Bearer <自己帳號的 token>" -H "Content-Type: application/json" -d '{}'` → 503 `線上購物即將開放`；資料庫沒有新增訂單、庫存沒變
- [ ] `curl https://<正式網址>/api/cron/expire-orders` 不帶密鑰 → 401；帶錯的 → 401（**不要**在別人看得到的地方貼正確的密鑰）
- [ ] Vercel 專案的 Cron Jobs 頁看得到 `/api/cron/expire-orders`；過幾分鐘看 log 有 `逾時取消 { cancelled: 0 }`、狀態 200（不是 3xx、401、500）
- [ ] 林店長用自己的帳號登入 `/admin` 看得到「後台」；用剛註冊的一般帳號打開 `/admin` 是 403 `沒有權限`
- [ ] 網站上找不到模擬付款的 API 或按鈕（005 R14）
- [ ] Vercel 的 Function log 沒有 `請在環境變數設定 JWT_SECRET`、`CRON_SECRET 未設定`、`請在 .env 設定 DATABASE_URL` 之類的錯誤
- [ ] 刪掉檢查用的測試帳號（或記下來，讓林店長知道那是測試帳號）

**上線第一週**
- [ ] 每天看一次 Vercel 的 cron 紀錄（失敗不重試、漏跑沒有通知，004 plan §5）
- [ ] 看資料庫供應商的連線數，有沒有接近上限

---

## 7. 查閱的官方文件（查閱日期：2026-12-15）

「頁面更新日」是頁面上標的日期；Prisma 的頁面都沒有標更新日。

**Vercel**
| 網址 | 頁面更新日 | 用在 |
| ---- | ---- | ---- |
| https://vercel.com/docs/environment-variables | 2026-09-17 | §3：環境、改了要重新部署、build 讀得到 |
| https://vercel.com/docs/environment-variables/sensitive-environment-variables | 2026-08-28 | §3：Secret／Config |
| https://vercel.com/docs/environment-variables/system-environment-variables | 2026-07-15 | §3：`VERCEL_ENV` 的值 |
| https://vercel.com/docs/deployments/environments | 2026-09-17 | §1、§3：preview 預設保護、各環境用哪組變數 |
| https://vercel.com/docs/deployment-protection | 2026-09-15 | §1：Standard Protection 不保護 production 網域 |
| https://vercel.com/docs/cron-jobs | 2026-09-16 | §4 |
| https://vercel.com/docs/cron-jobs/manage-cron-jobs | 2026-08-11 | §4：`CRON_SECRET`、不跟隨轉址、不重試、重疊 |
| https://vercel.com/docs/cron-jobs/usage-and-pricing | 2026-07-15 | §4：Pro 每分鐘、Hobby 每天 |
| https://vercel.com/docs/functions/limitations | 2026-08-24 | §4：執行時間上限 |
| https://vercel.com/docs/functions/runtimes | 2026-08-12 | 最後一節 B2：唯讀檔案系統；§1：資料庫要靠近 Function |
| https://vercel.com/docs/functions/configuring-functions/region | 2026-08-11 | §1：預設 `iad1`、怎麼改區域 |
| https://vercel.com/docs/fluid-compute | 2026-08-24 | §2.2 |
| https://vercel.com/kb/guide/connection-pooling-with-functions | 2026-12-12 | §2.2：`attachDatabasePool`、短的閒置逾時 |
| https://vercel.com/docs/builds/configure-a-build | 2026-08-28 | §1：改 Build Command |
| https://vercel.com/docs/frameworks/full-stack/nextjs | 2026-11-14 | 查了，沒有跟這份文件有關的內容 |

**Prisma**
| 網址 | 用在 |
| ---- | ---- |
| https://www.prisma.io/docs/orm/prisma-client/deployment/serverless/deploy-to-vercel | §1：`prisma generate`、依賴快取；§2.2：`attachDatabasePool` 範例；§2.3：它的範例把 `migrate deploy` 放 build（本文件不採用） |
| https://www.prisma.io/docs/guides/postgres/vercel | §1：Prisma 7 建議 `postinstall: prisma generate` |
| https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7 | §2.2：`pg` 沒有連線逾時；§2.4：不再自動 seed；`directUrl` 拿掉 |
| https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections | §2.2：serverless 建議 |
| https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/connection-pool | §2.2：v7 `pg` 的預設值、網址參數不再有效 |
| https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/pgbouncer | §2.2：transaction 模式、`pgbouncer=true`、migration 要直連 |
| https://www.prisma.io/docs/orm/overview/databases/database-drivers | §2.2：`PrismaPg` 的用法 |
| https://www.prisma.io/docs/orm/core-concepts/supported-databases/postgresql | §2.2：pooled／直連分開 |
| https://www.prisma.io/docs/orm/reference/prisma-config-reference | §2.2：v7 不自動讀 `.env`、`env()` 變數不存在會丟錯、`directUrl` 拿掉、`migrations.seed` |
| https://www.prisma.io/docs/orm/reference/prisma-cli-reference | §2.3：`migrate deploy` 不重設、不需要 shadow database |
| https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production | §2.3：`migrate dev`／`reset` 不能用在 production；`migrate deploy` 建議放 CI/CD |
| https://www.prisma.io/docs/orm/prisma-client/deployment/deploy-database-changes-with-prisma-migrate | §2.3：Vercel 會在 build 時拿掉 devDependencies（`prisma` 在本專案已經是 dependencies） |

**查不到的（不猜）**
- Vercel preview 部署的 `NODE_ENV` 是什麼：環境變數、系統環境變數文件都沒寫。
- Vercel Cron 遷移到 Schedules 的時間與做法：只寫「in the future」。
- Vercel Pro 對 production 部署保護的預設值：文件只寫新專案預設 Standard Protection（不保護 production 網域）。
- Prisma 7 的 `npm install` 會不會自動跑 `prisma generate`：文件沒明講，只建議自己加 `postinstall`。
- `pgbouncer=true` 對 `@prisma/adapter-pg` 有什麼作用：PgBouncer 文件的範例有用，但沒說明。
- Prisma 文件對 `db push` 用在 production 沒有明文警告（本文件禁止它是依 constitution §6）。
- Vercel build 時 `dotenv`（本專案在 devDependencies，`prisma.config.ts` 會 import）一定裝得到：Prisma 文件說 Vercel 會拿掉 devDependencies，但沒說是 build 前還是 build 後。第一次 preview 部署時看 build log 確認 `prisma generate` 有成功（見 N3）。

---

## 8. 還沒準備好上線的地方

「擋上線」= 沒處理完不能把 production 網址給客人。其他是上線前最好處理、或要有人決定的事。

### 擋上線

- **B1　005 R15／004 R14「正式網站不開放結帳」還沒做。** 005 tasks 只完成 T1、T2；`isCheckoutOpen`、`assertCheckoutOpen`、`線上購物即將開放` 在 `app/`、`lib/`、`components/` 都找不到（只在契約型別裡）。現在部署的話，production 的 `POST /api/orders` 會正常建立訂單、扣庫存，結帳頁也開著，直接違反 R14、AC-20。客人下的單付不了款（付款表單 T6 也還沒做），30 分鐘後被取消。**至少要完成 005 T3（設定）、T5（`checkout-gate.ts`）、T11 才能上線。**
- **B2　後台商品管理（006）還沒有 plan、tasks，`/admin` 只有一頁暫時的「後台，你好」。** 林店長上線後沒辦法自己上架、改價格、改庫存、出貨。另外 006 R3 的圖片上傳 + 002 R6「圖片網址以 `/uploads/` 開頭」：Vercel Function 的檔案系統是**唯讀**的（只有 `/tmp` 可寫，而且不會保留），上傳到 `public/uploads` 在 Vercel 上做不到。寫 006 plan 時要決定圖片存哪裡，可能要改 002 R6（規格變更，要問林店長）。
- **B3　正式資料庫的商品資料從哪裡來沒有決定。** `prisma/seed.ts` 只有一種模式：建管理員的同時一定會建 16 個**測試用**示範商品（例如肯亞 AA 一磅庫存 0、「季節配方 冬季限定 已經過季」），而且重跑時會用名稱、SKU 把價格和庫存蓋回示範值。規格（001）又規定 ADMIN 只能由 seed 建立，所以現在沒辦法只建管理員。要請林店長／接案工程師決定：正式環境的 seed 只建管理員（要改 seed 和 001 tasks 的決定），還是先用示範商品、上線前再由後台改（要等 B2）。

### 上線前最好處理

- **N1　連線逾時、交易逾時都沒設。** `pg` 在 Prisma 7 的預設連線逾時是 0（無限等），程式也沒有給 `$transaction` 設 `maxWait`／`timeout`。資料庫連線滿了的時候，請求會一直等到 Vercel Function 逾時（300 秒）。003 plan §5、004 plan §5 都寫了「部署前要決定」，還沒決定。
- **N2　連線池大小沒有依雲端資料庫的上限調整。** 每個 Function 實例預設最多 10 條連線，實例數 × 10 可能超過資料庫上限。要看選定的供應商的上限和有沒有 pooler 再決定 `max`。
- **N3　`package.json` 沒有 `prisma generate`。** 沒有 `postinstall`，`build` 也只是 `next build`；`lib/generated/` 不在 Git 裡，所以照預設設定部署會 build 失敗。§1 先用 Vercel 的 Build Command 改掉；建議照 Prisma 文件在 `package.json` 加 `"postinstall": "prisma generate"`（這是程式改動，要另外做）。另外 `prisma.config.ts` 會 `import 'dotenv/config'`，而 `dotenv` 在 devDependencies，第一次 preview 部署時要確認 build 沒有因此失敗。
- **N4　`lib/db.ts` 沒有用 Vercel 建議的 `attachDatabasePool`。** Fluid compute 下，實例暫停前沒有主動關掉閒置連線。Vercel 和 Prisma 的文件都有 `new PrismaPg(pool)` + `attachDatabasePool(pool)` 的範例，要加 `@vercel/functions` 套件（程式改動）。
- **N5　advisory lock、互動式交易經過 transaction 模式的 pooler 沒有實測**（004 plan §5）。照 §2.2 最後一段實測。
- **N6　preview 的 `PUBLIC_BASE_URL` 規格沒定。** 005 plan §2 的 `getEcpayConfig()` 缺任何一個設定就丟錯，preview 一定要設某個值；但 preview 的網址每次部署都不同，設成正式網址又會讓綠界把 preview 的通知送到正式網站。005 T3 做的時候要決定。
- **N7　`.env.example` 的 `SEED_ADMIN_EMAIL` 是 `admin@cornercafe.test`**（`.test` 收不到信）。正式環境要用林店長真的 Email；規格沒有說管理員要用哪個 Email，請林店長給。
- **N8　沒有 CI/CD 跑 `prisma migrate deploy`。** 第一次上線用 §2.3 的手動步驟；Prisma 文件建議放 CI/CD。之後要不要改成 GitHub Actions（直連網址存 GitHub Secrets、只在 main 分支、跑完才讓 Vercel 部署），要另外決定。
- **N9　綠界付款頁的時間限制還沒有官方答案**（ADR-001 補註、005 待釐清，等綠界客服回覆）。這一版不開放結帳所以不影響上線，但切換綠界正式環境前一定要有答案。
- **N10　005 規格開頭寫「正式上線前要再核對一次」綠界官方文件。** 這一版不接正式環境，留到切換正式環境的那一版做。
- **N11　沒有忘記密碼、也沒有改密碼的功能**（001 沒有這條規則）。林店長忘了管理員密碼，只能由接案工程師重跑 seed（而 seed 會把示範商品的價格、庫存蓋回去，見 B3）。上線前要讓林店長知道，或補規格。
- **N12　Vercel Cron 是 legacy、之後要遷移到 Schedules**（004 plan §5 也記了）。遷移時間查不到，上線後追蹤。
- **N13　`README.md` 還是 create-next-app 的預設內容**，沒有寫這個專案怎麼開發、部署。可以改成指向這份文件和 `CLAUDE.md`。

# 交接：A 線課程（courses/sdd-next）製作進度

2026-12-15 23:40 UTC 記錄。分支 `claude/sharp-curie-br0q51`（PR #1 那條，不要 merge／approve PR）。
下一個對話先讀這份，再讀 `projects/cafe-shop-next/docs/ai-runs.md`（全部真實執行的紀錄 = facts-a.md）。

> **2026-12-18 更新**：先讀 `ACCEPTANCE-2026-12-18.md`（12/18 子代理重寫的程式要你驗收）。12/16 交接對話做完的 005 T18–T23、006 T3 沒有打包回來，已遺失。12/18 已重寫並重新打包 bundle（狀態見 ACCEPTANCE-2026-12-18.md）。重跑的決定原文在 `replay-2026-12-16.md`；那天的執行紀錄已補回 `projects/cafe-shop-next/docs/ai-runs.md` 最後一節。

## 規矩（沿用）
- 投影片裡引用的 AI 輸出**一定要來自真的 `claude -p` 執行**，不能編；關鍵說法自己驗證（web-fetch、跑指令、突變測試）。
- 每章：故事 → `<Pairs>` → `<Poll>` → 概念 → 分步程式 → `<Poll>` → 重點整理；每張投影片都有講稿，`（下一步）` 對每個動畫步驟。
- `<Pairs rows>`／`<Poll options>` 裡不能有 `|`、`=`；Art 名稱只能用 `site/src/anim/Art.vue` 裡有的（沒有 phone/check/db）。
- 不能用 `~/.claude.json` 設信任（被拒過，不要再試）；用 `--allowedTools`。每次都會印「Ignoring 14 permissions.allow entries…」，正常。
- `--output-format json` 的 `total_cost_usd`：新對話是單次；**`--continue` 時是整個對話累計**（要相減）。
- commit 結尾加兩行署名（見系統提示）。只 push 到 `claude/sharp-curie-br0q51`。

## 還原工作區（cafe-shop，Next.js 專案本身有自己的 git 歷史）
```bash
W=/tmp/claude-0/s/<session>/scratchpad/next      # 新 session 的 scratchpad
mkdir -p $W && git clone /home/user/slidev-springboot/.handoff/cafe-shop-next.bundle $W/cafe-shop
cp /home/user/slidev-springboot/projects/cafe-shop-next/docs/ai-runs.md $W/facts-a.md
cp /home/user/slidev-springboot/.handoff/{loop.sh,loopj.sh,snap.sh,sum.js} $W/   # 把裡面的舊路徑改成新的 $W
cd $W/cafe-shop && npm ci && npx prisma generate
# PostgreSQL 18：docker run -d --name nextdb -e POSTGRES_PASSWORD=cafe -p 5432:5432 postgres:18
#   建 cafe_shop、cafe_shop_test；npx prisma migrate deploy；npm run test:db:prepare；npx prisma db seed
# .env：從 .env.example 複製，填 JWT_SECRET、CRON_SECRET（32+ 字元亂數）、SEED_ADMIN_PASSWORD（12+ 字元英數，不能 Admin1234）、
#   SEED_USER_PASSWORD；**要有 ECPAY_QUERY_URL**（005 T3 加的）
```
- 容器重啟後 docker 要重開：`rm -f /var/run/docker.pid; (nohup dockerd > dockerd.log 2>&1 &); docker start nextdb`
- 跑任務：`bash loopj.sh <規格> <次數> <前綴>`（沒打勾就停）；讀結果 `FULL=1 node sum.js <檔>`。
- 寫回 repo：`bash snap.sh`（複製到 projects/cafe-shop-next、starter、docs/ai-runs.md、git-log.txt），再 commit。
- `runs.tar.gz` = 這次所有執行的原始輸出（rd*/ra*）。

## 工作區狀態
| 規格 | 狀態 |
| --- | --- |
| 001 會員、002 商品、003 購物車、004 訂單 | 完成 |
| 005 綠界 v1.3 | T1–T15 完成。**T18–T23**（T15 安全審查開的，★ 要先決定）沒做；T16 手動（tunnel + 綠界測試環境刷卡，做不到 → 寫進 TODO）；T17 等 T16 |
| 006 後台 v2.0 | plan 定稿、tasks T1–T14。T1、T2 完成；**T3 做到一半**（撞用量上限，半成品已 commit 55e3187）；T13 手動 |

**005 T18–T23 待我決定（rd005c-5 的提案）**：T18 body 上限 16KB → notify 回 `0|CheckMacValue Error`、result 302 `/orders`，規格 v1.4（同意）；T19 結帳開關改成「確定是正式環境才開」（同意，比 R15 嚴）；T20 擋 `__proto__`；T21 result 核對 MerchantID（同意）；T22 腳本不跟轉址；T23 `.env.example` 測試金鑰 → 在 security-checklist S5 加例外（.env.example、docs/deploy.md 可以放綠界**公開**測試金鑰）。用 `claude -p --continue` 不行（新對話），開新對話給決定，請它寫進 tasks.md「已決定」＋規格升版，再跑 loop。

最後一次自己跑的完整驗證是 004 完成時（npm test 198、test:db 281、e2e 46、build）；005 各任務的回報：npm test 365、test:db 352、e2e 53。**收尾前要自己再全部跑一次**（npm test、test:db、seed、e2e、build）。

## 課程（courses/sdd-next）
| 章 | 狀態 |
| --- | --- |
| 01–07、10、12 | 完成 |
| 08 訂單 | 完成 |
| 09 綠界 | 完成（T1–T12 的實錄、我的突變）。可再加 T15 安全審查一頁 |
| 11 後台 | 故事、Pairs、Poll、計畫部分完成；**`# ADMIN_RESULTS` 佔位**等 006 實作（改庫存並行測試＋自己突變 `stock: seenStock`、權限掃描測試、1 MB→縮圖） |
| 13 審查 | 完成（spec-review 006、三次 security review、/acceptance 004） |
| 14 部署 | 完成（deploy.md、乾淨 clone build 失敗、seed 陷阱、正式模式演練、.env 漂移） |
| 15 上線後改規格 | **還沒寫**。計畫：林店長要「到店自取」，真的跑：影響分析（哪些規格／契約／測試要改）→ 規格升版 → plan/tasks → loop，寫成章 |
| 16 毛病與成本 | 完成（成本實測、T12 失憶例子） |

course.yaml 已有 units 和 chapters 標題（ch15「上線後改規格」）。

## 收尾待辦
1. 006 T3–T14（loop），ch11 填 ADMIN_RESULTS；005 T18–T23。
2. ch15（真的跑）。
3. **（2026-12-18 完成：README 原稿在 `.handoff/cafe-shop-next-README.md`，snap.sh 會複製；`.handoff/` 刪掉前要把原稿移到別處並改 snap.sh）** `projects/cafe-shop-next/README.md` 換成自己的（現在是 create-next-app 的）：堆疊、怎麼跑、各規格狀態、AI 執行紀錄在 docs/ai-runs.md。snap.sh 會覆蓋 README → 改 snap.sh 讓它從 scratchpad 的 README 複製。
4. `bash scripts/pack-downloads.sh`（已加 sdd-next 段：kit、模板、清單、starter.zip、cafe-shop-next.zip）→ 確認 `public/downloads/sdd-next/` 有 homework.md、cafe-shop-next-starter.zip。
5. **（2026-12-18 完成：CLAUDE.md 十門課、sdd-next 與 cafe-shop-next(-starter) 說明；TODO 第 11 項第 5 點、新增第 12 項）** CLAUDE.md：課程數改十個，加 `sdd-next/`、`projects/cafe-shop-next(-starter)` 說明；TODO.md 加一項（沒真的部署到 Vercel、綠界刷卡 T16、006 T13 手動、互動模式重跑、錄影前確認），並更新第 11 項第 5 點（A 線已做）。
6. `pnpm site:dev` 後 `pnpm -C site run audit sdd-next`，`pnpm site:build`。
7. 刪掉 `.handoff/`（或保留到課程完成），commit、push。

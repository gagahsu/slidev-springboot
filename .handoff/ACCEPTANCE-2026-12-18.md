# 驗收交接：12/18 子代理寫的程式（給 12/19 額度重置後的 Claude Code）

2026-12-18 記錄。分支 `claude/sharp-curie-br0q51`（PR #1 那條，**不要 merge／approve PR、不要推 main**）。
先讀 `HANDOFF.md`（還原工作區的方法），再讀這份。

## 為什麼要驗收

12/16 交接對話做完的 005 T18–T23、006 T3 沒打包回來，遺失了。12/18 在 Claude Duet 的任務環境重寫，但那裡：
- `claude` CLI 沒登入 → **沒有 `claude -p` 實錄和花費數字**，程式是 Claude Code 子代理照 `/next-task` 的步驟寫的；
- 沒有 Playwright 瀏覽器 → **完整 `npm run e2e` 一次都沒跑**。

Samson 決定：那邊先寫程式，驗收（實錄、e2e）交給你。每個任務的紅燈、綠燈、突變原文都寫在各規格 `tasks.md` 的驗收紀錄，摘要在 `projects/cafe-shop-next/docs/ai-runs.md` 最後兩節。

## 目前狀態（bundle `.handoff/cafe-shop-next.bundle` = cafe-shop 的完整 git 歷史）

| 規格 | 任務 | commit（cafe-shop repo） | 備註 |
| --- | --- | --- | --- |
| 005 | 決定寫進文件（spec v1.4、004 v1.5） | 77a6e6e | 子代理提醒：照 specs/README 應算大版本；openapi 的 notify／result 說明還沒提 16KB |
| 005 | T18–T23 | 599fc19、ff1bf75、17e080b、308a7ed、9bbc882、bc64536 | 契約 1.6.1；沒動畫面，沒有 e2e |
| 006 | T3（驗收上一輪 55e3187 的程式） | 482ae4d | 001 tamper 改中間字元；003／005 e2e 測試資料縮短（**要跑 e2e 確認**） |
| 006 | T4、T5 | eda7e8e、e6ce22f | T5 並行測試＋突變 |
| 006 | T8、T9、T10 | 3f07a48、5b0d87c、135f18a | |
| 006 | T11 | 01088da | 假 fetch，沒連綠界 |
| 006 | **T6、T7、T12** | — | 沒做：T6 要 `npm install @vercel/blob`，等 Samson 同意 |
| 006 | T13（手動）、T14（安全審查） | — | T14 留給你做（security-reviewer） |

最後一次（T11 後）：`npm test` 486、`npm run test:db` 499、`tsc` 無錯、`npm run build` 過。新路由要先 `npx next typegen` tsc 才會過。

## 你要做的事

1. 還原工作區（HANDOFF.md 的步驟；這次 Postgres、`.env` 也照那裡）。另外裝 Playwright 瀏覽器：`npx playwright install chromium-headless-shell`。
2. **先全部跑一次**：`npm test`、`npm run test:db`、`npx prisma db seed`、`npm run e2e`（完整）、`npm run build`。
   - 已知風險：006 T1 把貨號、規格名稱限 30 字，T3 縮短了 cart-member、cart-merge、payment 的 e2e 資料。如果還有同原因失敗：**只改測試資料、不改預期值**（已決定的規則），列在回報。
3. Samson 12/18 決定這次先不裝 `@vercel/blob`，T6、T7、T12 留到這次驗收。要裝之前先問他一聲，再用 loop 跑 T6、T7、T12（`bash loopj.sh 006-admin 3 <前綴>`），這三個是**真的 `claude -p` 實錄**。T12 要等 T6／T7，因為它掃描每個後台 action（含上傳圖片）。
4. **補 `claude -p` 實錄**（給投影片用）。投影片要引用的 AI 輸出一定要來自真的執行，所以至少：
   - `/acceptance 006-admin`（review-clone，只給 Read/Grep/Glob/npm test，照 ch13 的做法），對照 spec 檢查 T3–T5、T8–T11；
   - 第 11 集 `ADMIN_RESULTS` 要的三段：改庫存並行（T5）、權限掃描（T12）、1 MB→縮圖（T7）。T5 若要真實錄影／引用，用 `claude -p` 在新的 clone 重做一次「拿掉 `stock: input.seenStock` → 看測試失敗」的突變並記錄；
   - T14 安全審查（`security-reviewer`）。
   - 花費照 HANDOFF.md 的規則記（`--continue` 是累計，要相減）。
5. 把驗收紀錄裡「完整 e2e 未跑（2026-12-18 環境沒有瀏覽器），待補」逐一改成實際結果。
6. 002 T9（分類快取被清掉）一直等 006：006 的分類 action 已呼叫 `updateTag(CATEGORIES_TAG)`（`app/admin/_actions/categories.ts`），可以照 002 tasks.md 收尾打勾。
7. 驗收完，把 `.handoff/cafe-shop-next-README.md`（snap.sh 會複製成 README）最後那段「目前的程式是在沒有 `claude -p` 的環境補寫的」改成實際結果，規格狀態表也一起更新。

## 打勾規則（已寫在 006 tasks.md「已決定」）

- 改到資料表欄位長度、型別的任務，打勾前要跑完整 `npm run e2e`（T1、T3 適用，這次還沒跑）。
- e2e 測試資料超過欄位長度造成的失敗：只改測試資料、不改預期值，直接改、在回報列出。
- 驗收時發現 12/18 的任務有問題：取消打勾、寫進驗收紀錄，再照 next-task 修，不要只改預期值。

## 子代理留下、要 Samson 決定的事（都在 006 驗收紀錄）

前三件 Samson 12/18 回「依照常見的網站設計去實作」，已定案並改好（規格 006 v2.1 `043c8f9`，程式和測試 `4908a80`，手動改、沒有 `claude -p`，一起驗收）：
- 會員列表只列 `USER`，不列管理員帳號：後台的會員列表是看顧客的，管理員帳號只有店長自己，列進去會讓會員數、搜尋結果失真。
- 向綠界查詢失敗（檢查碼不對、拒絕、網路錯誤、看不懂）回 502 加 R9 的訊息：失敗在第三方，一般網站接金流、物流失敗都回 502；原本 200 加 `kind: 'error'` 會讓呼叫端把失敗當成功。已經是已付款、金額不符維持 409。
- 報表日期錯誤維持頁面顯示訊息、網頁回 200：報表是 GET 表單頁面，一般網站的表單驗證都在原頁面顯示錯誤；Next.js 的頁面除了 403、404 也沒辦法回 400。規格加了一段說明，程式只補註解。
還沒決定的（驗收時一起問 Samson）：
- 「照查詢結果更新」重新查到未付款，只能回付款狀態，不能回金額等完整結果；要完整結果就得改 005 `applyQueryResult` 的回傳和測試。
- T4 AC-34：51 字名稱經 action（zod）擋 → 400，service 不重複檢查。

## 之後（驗收完）

照 HANDOFF.md「收尾待辦」：第 11 集 ADMIN_RESULTS、第 15 集、打包下載檔、audit、build，最後刪 `.handoff/`。每做完一段都要 `bash snap.sh`＋**重新打包 bundle**（`git -C <cafe-shop> bundle create <repo>/.handoff/cafe-shop-next.bundle --all`）再 commit、push，不要只留在容器裡。

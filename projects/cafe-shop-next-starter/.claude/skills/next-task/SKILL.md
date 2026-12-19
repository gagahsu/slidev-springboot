---
description: 做 tasks.md 裡下一個還沒打勾的任務：先寫測試（紅燈）、再實作（綠燈）、跑全部測試、打勾，然後停下來。
argument-hint: <規格資料夾，例如 003-cart>
disable-model-invocation: true
---

目前的 git 狀態：
!`git status --short`

請照下面的順序做 `specs/$ARGUMENTS/tasks.md` 裡**第一個還沒打勾**的任務，**只做這一個**：

1. 讀這個任務對應的 `spec.md`（只看任務寫到的 AC）和 `plan.md`。
2. 把任務要做的事、會改哪些檔案、要寫哪些測試，用條列說一次。有不清楚的地方就**停下來問**，不要猜。
3. 先寫測試：測試名稱以 AC 編號開頭。跑一次，確認是**紅燈**（失敗的原因要是「還沒實作」，不是編譯錯誤或寫錯測試）。
4. 實作到測試通過。遵守 `specs/constitution.md` 的分層規則。用到 Next.js 的 API 前，先查 `node_modules/next/dist/docs/`。
5. 跑全部測試（`npm test`；任務有資料庫測試時再跑 `npm run test:db`），全部通過才算完成。
6. 在 tasks.md 這個任務前面打勾 `[x]`。
7. 回報：改了哪些檔案、新增哪些測試、紅燈與綠燈各是什麼結果。**不要 commit，不要開始下一個任務**。

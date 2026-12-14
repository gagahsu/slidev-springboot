---
description: 驗收一份規格：每條 AC 有沒有對應的測試、測試有沒有過，列出缺的。
argument-hint: <規格資料夾，例如 003-cart>
disable-model-invocation: true
allowed-tools: Read Grep Glob Bash(npm test) Bash(npm test *)
---

驗收 `specs/$ARGUMENTS/spec.md`：

1. 列出規格裡全部的驗收條件（AC 編號與一句話）。
2. 在 `tests/` 和 `e2e/` 找測試名稱（`it(...)`、`test(...)`）裡提到這些 AC 編號的測試。
3. 跑 `npm test`（需要資料庫的 `npm run test:db` 和 Playwright 不要跑，標示「需手動」）。
4. 輸出表格：

| AC | 情境 | 測試 | 結果 |
| -- | ---- | ---- | ---- |

結果：✅ 有測試而且通過／❌ 測試失敗／⚠️ 沒有測試／🖐 需手動驗證。

最後檢查**反方向**：有沒有程式行為是規格沒寫的（例如錯誤訊息跟規格不一樣、多了規格沒有的限制）。有的話列在「規格沒寫，但程式這樣做」。

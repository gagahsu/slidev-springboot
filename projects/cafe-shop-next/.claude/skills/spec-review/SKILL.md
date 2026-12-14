---
description: 審查一份功能規格，找出模糊、矛盾、漏掉的地方。只回報，不改檔案。
argument-hint: <規格資料夾，例如 003-cart>
disable-model-invocation: true
context: fork
agent: spec-reviewer
---

請審查 `specs/$ARGUMENTS/spec.md`。

一起讀：
- `specs/constitution.md`（專案原則）
- `specs/contracts/openapi.yaml` 裡跟這份規格有關的路徑
- 這份規格引用到的其他規格（例如 `004-orders` 引用 `003-cart R5`）
- `docs/review-checklist.md` 的「規格」那一節

回報格式（只要表格，不要改任何檔案）：

| # | 嚴重度 | 位置 | 問題 | 建議怎麼改 |
| - | ------ | ---- | ---- | ---------- |

嚴重度：🔴 會做錯（矛盾、缺規則）／🟡 會有人問（模糊、沒有數字）／⚪ 文字。
最後一行寫：「建議新增的驗收條件」列出 AC 草稿（情境 → 預期），每條都要有具體的數字。

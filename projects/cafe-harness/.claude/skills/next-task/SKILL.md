---
name: next-task
description: 做 tasks.md 裡的一個任務。用法：/next-task 002-staff S3
---
任務：specs/$0/tasks.md 的 **$1**。只做這一個。

1. 讀 `specs/$0/spec.md`、`plan.md`、`tasks.md`，看 `git log --oneline -5`。
2. 先寫這個任務列出的 AC 測試，跑一次確認是紅燈，再寫程式。
3. 跑 `npm run check`，全部通過才算做完。
4. 不要改 `tasks.md`，不要 commit：打勾和存檔由外面的程式做。
5. 最後用三行以內回報：改了哪些檔案、有沒有要人決定的事。

做不到（規格矛盾、缺資料、要改只有人能改的檔案）時，不要硬做：最後一行寫 `BLOCKED: 原因`。

# cafe-harness：Harness Engineering 與 Loop Engineering 兩門課的參考解答

以 SDD 入門課的成品（`projects/sdd-cafe`：菜單 + 線上訂位）為底，加上 AI 的工作環境（harness）和一支自動推進的迴圈（loop），
再讓 loop 照 `specs/002-staff` 做出「店長看訂位、取消、時段客滿」。`app/`、`lib/`、`tests/` 裡 002 的程式都是 loop 跑出來的，沒有手改。

```bash
npm install
npm run check                              # 型別 + 結構檢查 + 測試（83 個）
STAFF_PIN=2468 npm run dev                 # http://localhost:3000/staff
```

Windows PowerShell 設環境變數：`$env:STAFF_PIN="2468"; npm run dev`。

| 檔案 | 做什麼 | 哪一集 |
| ---- | ---- | ---- |
| `AGENTS.md`、`CLAUDE.md` | 地圖 | Harness 第 2 集 |
| `scripts/check.mjs`、`check-structure.mjs` | 感測器：`npm run check` | Harness 第 3 集 |
| `.claude/settings.json`、`.claude/hooks/`、`scripts/protected.mjs` | 權限、擋檔案、沒過不能結束 | Harness 第 4 集 |
| `.claude/agents/verifier.md` | 只能讀的驗收者 | Harness 第 5 集 |
| `.claude/skills/next-task/` | 每一輪交代的事 | Loop 第 3 集 |
| `loop/loop.mjs` | 迴圈本體 | Loop 第 3、4 集 |
| `docs/loop-log.txt`、`docs/ai-runs.md` | 實際跑的紀錄，投影片引用的數字都在這裡 | |

## 自己跑一次 loop

用起點專案（`cafe-harness-starter.zip`，由 `scripts/pack-downloads.sh` 組出來：這裡的 harness + sdd-cafe 的程式 + 還沒打勾的任務）。
會用到你自己的 Claude 額度；先在專案裡開一次 `claude`、看過 `.claude/` 再按信任。

```bash
npm install
git init && git add -A && git commit -m "起點"
node loop/loop.mjs 002-staff --max-usd 3 --model haiku
```

結束碼：0 做完、1 沒辦法開始或 claude 沒正常回覆、2 到上限、3 要請人來看。
Windows 用 npm 安裝的 `claude` 是 `.cmd`，`spawnSync('claude')` 會找不到；請改用官方安裝程式，或在 WSL 裡跑。

## 已知限制

- `protect-files` hook 只看 Edit / Write；用終端機指令改檔案它看不到，所以 loop 每輪結束再用 `git status` 查一次。
- 結構檢查比對的是上一次 commit：人要改規格和測試時，先改、先 commit，再請 AI 改程式。
- 店長密碼用環境變數，是教學用的最小做法；正式的登入看 Spring Boot 或 A 線的會員章節。

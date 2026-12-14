# cafe-shop-sdd：轉角咖啡線上商店的 SDD 工作區

〈SDD x Claude Code：企業級線上商城的 AI 協作開發〉（B 線）的參考解答。
程式本身就是 `projects/cafe-shop-api`（Spring Boot）與 `projects/cafe-shop-web`（Angular），這個資料夾放的是**讓團隊與 AI 一起開發它們所需的一切**：規格、契約、決策紀錄、CLAUDE.md、自訂指令、hooks。

## 學員拿到的工作區長這樣

`bash scripts/pack-downloads.sh` 會把三個資料夾組成 `cafe-shop-sdd.zip`：

```
cafe-shop/
├── CLAUDE.md                 ← 整個專案的守則（每次對話都會讀）
├── .claude/
│   ├── settings.json         ← 權限、hooks（團隊共用，要 commit）
│   ├── hooks/*.mjs           ← hooks 的腳本（用 Node 寫，Windows / macOS 都能跑）
│   ├── skills/<名稱>/SKILL.md ← 自訂指令：/spec-review、/next-task、/acceptance、/contract-check
│   ├── agents/*.md           ← 子代理：spec-reviewer、security-reviewer
│   └── rules/*.md            ← 只在碰到特定檔案時才載入的規則（Flyway、Angular）
├── specs/
│   ├── constitution.md       ← 專案原則：所有規格與程式都不能違反
│   ├── README.md             ← 規格的編號、版本、狀態、變更流程
│   ├── 001-auth/ … 006-admin/  ← 每個功能一個資料夾：spec.md（+ plan.md、tasks.md）
│   ├── contracts/openapi.yaml  ← API 契約（前後端共同的依據）
│   └── decisions/ADR-*.md    ← 架構決策紀錄
├── docs/
│   ├── review-checklist.md   ← AI 程式碼審查清單
│   └── security-checklist.md ← 安全審查清單
├── api/                      ← = projects/cafe-shop-api，另有 api/CLAUDE.md
└── web/                      ← = projects/cafe-shop-web，另有 web/CLAUDE.md
```

## 驗證（2026-12-14）

- `api/`：`./gradlew test` 53 個測試全過（單元測試 + Web 層切片測試，不需要資料庫，含讀 `specs/contracts/openapi.yaml` 的契約測試）；`./gradlew integrationTest` 2 個測試連 MySQL 9.7 全過（兩人搶最後一件、交易復原）。
- `web/`：`npx ng test --watch=false` 10 個測試全過（訪客購物車的檢查、localStorage、版面）；`npx ng build` 成功。
- 004 AC-11（逾時取消）用 bootRun 連 MySQL 實際跑過，紀錄在 `specs/004-orders/tasks.md`。
- hooks：用 Claude Code 2.1 實際觸發過，PreToolUse 收到的 JSON 有 `tool_input.file_path`。
- 每份 spec 的驗收條件都對得到測試：測試的 `@DisplayName` 以 `AC-xx` 開頭。

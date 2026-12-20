# sdd-cafe：SDD 入門課的參考解答

〈AI 寫程式不亂套：SDD 規格驅動開發入門〉第 3～7 集做出來的成品。
轉角咖啡的菜單 + 線上訂位，Next.js 16 + SQLite（better-sqlite3）+ Vitest。

```bash
npm install
npm test        # 訂位規則的測試（spec §8 AC-03～AC-11）
npm run dev     # http://localhost:3000，第一次執行會自動建立 data/cafe.db
```

| 檔案 | 哪一集 |
| ---- | ------ |
| `specs/001-reservation/spec.md` | 第 3 集寫、第 4 集審過的規格 |
| `specs/001-reservation/plan.md`、`tasks.md` | 第 5 集：計畫與任務 |
| `AGENTS.md` | 第 2 集起：給 AI 的專案守則 |
| `.opencode/commands/*.md` | 審規格、做下一個任務、驗收的指令範本（opencode 輸入 `/review-spec` 等） |
| `tests/reservation-rules.test.ts` | 第 6 集：由驗收條件變成的測試 |

驗證紀錄（2026-12-14，Node 22、Next.js 16.5.1）：`npm test` 29 個測試通過；`npm run build` 通過；
curl 驗證 AC-01、AC-02、AC-11、AC-12（含非 JSON 的請求回 400）；Playwright 驗證首頁 4 個分類 11 個品項、
表單錯誤顯示在欄位下方、送出成功顯示編號並清空、斷線時顯示「目前無法連線，請稍後再試」（AC-13）、選星期一出現「週一公休，請選擇其他日期」（AC-14，API 也回 400）。

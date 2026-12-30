# cafe-tdd：結帳計算與集點

「TDD × AI」課程的專案。TypeScript + Vitest，沒有網頁、沒有資料庫。

```bash
npm install
npm test          # 69 個測試
npm run mutate    # 故意弄壞 lib/checkout.ts，看測試有沒有發現（約 3 秒）
```

- `specs/checkout.md`：結帳規則 C1～C6
- `tests/checkout.test.ts`：人寫的 18 個測試；`lib/checkout.ts` 是 AI 照著寫的
- `tests/points.test.ts`、`lib/points.ts`：沒有測試的舊程式 → 現狀測試 → 修 bug → 整理（第 5 集）
- `.claude/skills/tdd/`：`/tdd C3`，一次做一條規則
- `docs/ai-runs.md`：課程引用的 AI 執行紀錄

起點專案 `cafe-tdd-starter` 只有規格、skill 和舊的 `lib/points.ts`，沒有 `checkout` 的程式和測試。

# cafe-tdd-starter：結帳計算（起點）

「TDD × AI」課程的起點專案。TypeScript + Vitest，沒有網頁、沒有資料庫。

```bash
npm install
git init
git add -A
git commit -m "起點"
```

現在跑 `npm test` 會說 `No test files found`，這是對的：還沒有測試，也還沒有 `lib/checkout.ts`。

- `specs/checkout.md`：結帳規則 C1～C6
- `.claude/skills/tdd/`：在 Claude Code 裡打 `/tdd C1`，一次做一條規則，做到 C6
- `lib/points.ts`：沒有測試的舊程式（第 5 集用）
- `npm run mutate`：`lib/checkout.ts` 和測試做好之後再跑，看測試夠不夠好

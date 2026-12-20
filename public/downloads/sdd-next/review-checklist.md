# AI 程式碼審查清單

> 一個人接案，沒有同事幫你看，這份清單就是你的同事。每次 commit AI 寫的程式前，至少看過「必看」。
> `/spec-review`、`security-reviewer` 也會讀這份。

## 規格
- [ ] 每條規則都有具體數字；「剛好等於」算哪邊有寫
- [ ] 錯誤情況寫了 HTTP 狀態碼和一字不差的訊息
- [ ] 同時發生、重送、逾時的情況有寫
- [ ] 驗收條件是「輸入 → 預期」，能直接變成測試
- [ ] 跟 constitution、其他規格、openapi.yaml 沒有矛盾

## 必看（每次）
- [ ] **範圍**：只改了任務說要改的檔案？有沒有「順手」改別的？（`git diff --stat`）
- [ ] **測試是真的**：先紅燈再綠燈？預期值來自規格，不是照著程式的結果抄？有沒有 `expect`？
- [ ] **沒有偷改測試**：既有測試的預期值被改了，要有規格變更作依據
- [ ] **分層**：`route.ts`、Server Action、頁面沒有商業邏輯，沒有直接用 `prisma`

## 伺服器端
- [ ] 改兩張以上的表 → 包在 `prisma.$transaction`，而且交易裡用的是 `tx`，不是外面的 `prisma`
- [ ] 扣庫存是條件式更新（`updateMany` + `stock: { gte }`，檢查 `count`），不是「先查再扣」
- [ ] 金額由伺服器重新計算
- [ ] 查會員資料都有確認「是不是你的」（`where` 裡有 `userId`）
- [ ] 錯誤轉成 `BizError` + 規格的訊息，不會變成 500
- [ ] 回應裡沒有 `passwordHash`、沒有整個 Prisma model
- [ ] `$queryRaw` 用標籤樣板（`` $queryRaw`… ${x}` ``），沒有 `$queryRawUnsafe` 拼字串

## 畫面
- [ ] 型別在 `lib/types.ts`，欄位名稱跟 openapi.yaml 一樣
- [ ] 錯誤顯示 API 的 `message`
- [ ] 只在瀏覽器做的檢查（訪客購物車）有測試；伺服器一定要再檢查一次
- [ ] `'use client'` 的元件沒有 import 伺服器的程式（`lib/services`、`lib/db`）

## 常見的 AI 毛病（看到就退回）
- 測試裡 `expect(true).toBe(true)`、只呼叫不檢查、mock 了要測的東西本身
- 為了讓測試通過，把預期值改成程式現在的輸出
- 吞掉錯誤（`catch {}`）
- 新增規格沒有的功能、參數、欄位
- 「順便重構」一大片跟任務無關的程式
- 用訓練資料裡的舊寫法（`middleware.ts`、`getServerSideProps`、Prisma 6 的設定方式），沒有看 `node_modules/next/dist/docs/`

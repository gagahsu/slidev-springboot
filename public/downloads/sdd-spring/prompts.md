# SDD × Claude Code：課程用到的提示詞

> 每一段都在課程工作區（cafe-shop）裡實際跑過。把規格資料夾、AC 編號換成你自己的就能用。
> 會改檔案的工作，先按 Shift+Tab 切到 plan mode，看過計畫再讓它動手。

## 第 2 集：第一天認識專案（plan mode）
```text
我第一天加入這個專案。先不要改任何檔案。用五句以內說明這個專案在做什麼、
規格放哪裡；再告訴我 003-cart 的 R7（合併購物車）在後端哪個檔案、哪個方法
實作，有沒有測試。
```
它給的檔名、行號、路徑，點開核對一下。

## 第 3 集：需求訪談（plan mode）
```text
林店長傳來一段話：「（照抄需求原話）」

你是需求訪談員，先不要寫規格。
列出你要問林店長的問題，最多 10 個，
依「不問清楚就會做錯」的程度排序；
每個問題後面用括號寫「為什麼要問」，並給 2～3 個選項讓店長勾。
```

## 第 3 集：從訪談起草規格
```text
根據 specs/NNN-名稱/interview.md 的訪談答案，照 specs/_template/spec.md
的格式起草 specs/NNN-名稱/spec.md，狀態寫「草稿 v1.0」。

規則：
- 訪談沒有回答到的地方，寫進「待釐清」，不要自己決定
- 每條規則要有具體數字；每個錯誤情況要有 HTTP 狀態碼和完整訊息
- 驗收條件寫成「輸入 → 預期」，至少 10 條
```

## 第 4 集：審規格
```text
/spec-review NNN-名稱
```

## 第 5 集：起草契約
```text
根據 specs/NNN-名稱/spec.md（定稿 v1.x），在 specs/contracts/openapi.yaml
加上這個功能的 API。

規則：
- 沿用檔案裡已有的 AppResponse、Error 回應格式，不要另外發明
- summary 寫對應的規格與規則編號，例如（003-cart R1～R4）
- 每個錯誤狀態碼都要對到規格錯誤表的一行
- example 用規格驗收條件裡的數字
- 規格沒寫到的欄位，列出來問我，不要自己加
```

## 第 8 集：一次做一個任務
```text
/next-task NNN-名稱
```
做完先看 `git diff --stat`，確認只改了該改的檔案，再 commit。

## 第 9 集：照 AC 寫測試
```text
幫 specs/001-auth/spec.md 的 AC-01～AC-04、AC-10 寫 AuthService 的單元測試。

規則：
- 用 Mockito，不連資料庫；AuthService 本身不能是替身
- 每條 AC 至少一個測試，@DisplayName 以 AC 編號開頭
- 預期值從規格抄（狀態碼、訊息一字不差），不要跑程式看結果再填
- 測試失敗時，先告訴我是測試寫錯還是程式有 bug，不要直接改程式或改預期值
```
寫完故意改壞一行程式（例如運費 80 → 100），確認測試會紅，再改回來。

## 第 12 集：有官方範例的演算法，先寫測試
```text
實作 api 的 EcpayCheckMac.compute（specs/005-ecpay R2、AC-01）。
先寫測試、看到紅燈，再實作。

綠界文件「檢查碼機制」的官方範例（我從文件貼過來的）：
HashKey=…，HashIV=…
參數：…
預期結果就是 AC-01 的值。
```

## 第 13 集：安全審查（plan mode）
```text
請 security-reviewer 照 docs/security-checklist.md 審查 api/
```
報告回來後：先挑最嚴重的幾項自己查證，再分類（改程式 / 要決定 / 看部署）。

## 第 14 集：前端頁面
```text
照 specs/003-cart/spec.md 做購物車頁（web/src/app/pages/cart）。
- API 用 core/shop-api.service.ts 已經有的方法；需要新方法先跟我說
- 這頁要滿足的 AC：AC-06（運費）、AC-13（數量 1～10）、AC-15（訪客金額是估算）
- 錯誤訊息用 errorMessage()
- 先在 plan mode 列出要改的檔案和畫面上的元素，我確認了再寫
```

## 第 14、15 集：對帳與驗收
```text
/contract-check
/acceptance NNN-名稱
```

## 回覆 AI 時講明範圍
它問「要不要照做」時，同意的範圍要說清楚，例如：
```text
只同意新增 V3 migration。openapi.yaml 和規格都不要動，要改的話列出來給我。
```

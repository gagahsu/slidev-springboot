# A 線提示詞範本（Claude Code）

> 課程〈SDD × Claude Code：一個人加 AI 做出線上商城〉用到的提示詞。`<…>` 換成你的內容。
> 這些都是課程錄製時實際用過的寫法；AI 每次回答不一樣，但流程一樣。

## 1. 開工前：先規劃，不寫程式（計畫模式，Shift + Tab）

```text
我要開始做 <專案>。先不要寫程式。請讀 specs/ 裡的規格、openapi.yaml 和 constitution，
規劃 <資料模型 / 某個功能>：<要它規劃的內容>。
也告訴我規格裡有哪些地方你決定不了、需要我回答。
```

## 2. 審規格

```text
/spec-review <NNN-名稱>
```

## 3. 把客戶的回覆寫回規格（只改規格的 commit）

```text
<客戶>回覆了（<日期>，LINE）：
1 … 2 … 3 …
請先把這些決定寫進對應規格（小版本升版、變更紀錄寫<客戶>同意），commit 一次（只有規格）。
```

## 4. 技術決定 → ADR

```text
我決定：<決定>。這是技術決定，請寫成 specs/decisions/ADR-NNN，
<規格>的文字改成不綁技術的寫法（小版本）。
```

## 5. 寫計畫與工作清單

```text
寫 specs/<NNN-名稱>/plan.md 和 tasks.md，先不要寫程式。
plan 要說明 <最在意的事，例如：怎麼確保 API 回應跟 openapi.yaml 一致 / 怎麼防止超賣>。
```

## 6. 一次做一個任務

```text
/next-task <NNN-名稱>
```

AI 停下來問問題時，回答後加一句：

```text
請把這個決定寫進 tasks.md 的開頭說明，讓下一個對話也知道，然後做 T<n>。
```

## 7. 新版本的框架：先查文件

```text
用 <Prisma 7 / Next.js 16> 的寫法，不確定就查 node_modules 裡的文件。
```

## 8. 驗收

```text
/acceptance <NNN-名稱>
```

## 9. 安全審查（子代理，只讀不改）

```text
請 security-reviewer 照 docs/security-checklist.md 審 <範圍，例如 app/api 和 lib/services>。
```

## 10. 修 bug：先找原因，不要先改

```text
<現象>。請先找出原因、說明你怎麼確定的，再提修法；修之前先寫一個會重現這個 bug 的測試。
```

## 11. 上線後改需求

```text
<客戶>要 <新需求>。網站已經上線、資料庫有真的訂單。
請先列出：規格要改哪些、資料表要不要改、舊資料要不要搬、部署順序。先不要寫程式。
```

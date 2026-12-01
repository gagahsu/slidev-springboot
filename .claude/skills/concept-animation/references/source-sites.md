# 三個參考網站的拆解

同一位作者（Dilum Sanjaya）的三個教學網站，用同一套方法教不同主題。以下是 2026-12 拆解 bundle 與實際操作得到的重點，只記方法與資料結構，不收錄程式碼或美術。

| 網站 | 主題 | 網址 |
|---|---|---|
| Protocol Explorer | 網路協定（HTTP、TCP、DNS、TLS…，39 個） | https://protocol-explorer-alpha.vercel.app/ |
| Algo Lab | 資料結構與演算法（86 課） | https://byte-sized-algorithms.vercel.app/ |
| Designed to Scale | 系統設計（40 課） | https://designed-to-scale.vercel.app/ |

## 共通介面

- 三欄：左＝課程樹與進度；中＝等角（isometric）SVG 舞台；右＝「第 N 步」說明（標題、內文、提示框、**What changed** 清單：`+ DNS resolver`、`~ DNS answer cached`）。
- 下方：整課步驟時間軸，可點任一步；鍵盤 ← → 換步、R 重播、Space 暫停。
- 右下「You'll learn」：學習目標各綁一個步驟，走到就打勾。
- Designed to Scale 舞台上方有**指標列**（DNS 20 ms、CONNECT 60 ms、TOTAL 120 ms；USERS、REQUESTS/S、P95、ERRORS），每步更新。
- Algo Lab 右側同步顯示**虛擬碼（高亮目前行）**與**狀態表**（例：O(1)=1、O(n)=8、O(n²)=64）。
- Protocol Explorer 同一份資料有四種視圖：網路拓樸動畫、序列圖、Wireshark 式封包表、點一個封包看**逐 byte 解碼**（每欄位：值＋白話說明，範例值標 `E.G.`）。鏡頭會拉近到正在動作的節點。

## 共通敘事

Designed to Scale 每一步都標 `chapter`，全站統計：problem 120、technique 106、solution 97、recap 40、insight 39、setup 23、tradeoff 20。
也就是：先演痛點（「Users say the shop feels slow」）→ 介紹技術 → 解法 → 取捨 → 回顧。常故意演失敗：LB 掛掉、poison message、攻擊者的請求（紅色粒子）。

## 程式架構

- 三個都是 Vite + 原生 TypeScript，沒有框架；SVG 用樣板字串 + `innerHTML` 產生；hash 路由 `#/<lesson>/<step>`；語系檔延遲載入；進度、主題存 localStorage。
- **課程 = 純資料，渲染器共用。** 新增一課只寫資料。

Designed to Scale 一課的形狀：
```
{ id, title, summary, minutes, level, metrics: [...], legend: [...],
  goals: [{ text, step }],
  steps: [{ short, chapter, title, body: [...], callout: { kind, text }, changes: [...],
            metrics: { dns: 20, total: 20 },
            scene: { entities: { dev, dns }, links: { q: C.dns() }, flows: [{ route: ['q'], bounce: true, rate: 0.8 }] } }] }
```
- 每一步是**完整場景狀態**，但用工廠函式（`C.web({ label })`、`C.dns({ style: 'off' })`）組合，實際只寫差異。
- 渲染器以 key 比對前後兩步的 entities：新的淡入、消失的淡出、還在的 tween 到新位置；連線用 stroke-dashoffset 畫出；flows 依 route 定時產生粒子沿路徑移動（輪流、加權、fanout、bounce 來回）；等角深度排序；標籤自動避讓；spotlight 強調某元件。

Algo Lab：每課一個 diagram builder 註冊具名零件（`add('frame-0', …)`），每步用 `state` 列出顯示哪些零件、`lines: [6]` 高亮虛擬碼行、`facts` 填狀態表、`callout` 提示。

Protocol Explorer：每步 `{ title, desc, detail, facts: [[k, v]], events: [...] }`，event 是封包（from、to、顏色、標籤、payload 文字，以及用 helper 產生的真實 header 位元組，可標 `lost`），或 `note`（在某節點顯示「SEGMENT 1 LOST」）。同一份 events 驅動拓樸動畫、序列圖、封包表與解碼器。

## 對照到本 repo

| 他們 | 本 repo |
|---|---|
| step 資料陣列 | 元件內 `frames: Frame[]`，`useFixedSteps(frames.length - 1)` |
| What changed / 右欄說明 | 底部 `caption` 一句話＋講稿 `（下一步）` |
| 指標列 | 舞台內的小數字卡或表格（空間小，最多 3 個） |
| 粒子持續流動 | 一張訊息小卡從 A 移到 B 後停住（PDF 與列印看得懂） |
| 三欄大畫面 | 980×552 投影片，舞台 876px 寬 |
| 學習目標打勾 | 章節開頭「今天要搞懂的三件事」＋結尾回顧 `<Pairs>` |

# NNN 功能名稱：技術計畫

> 對應規格 vX.Y。規格寫「做什麼」，這份寫「怎麼做」。不可以違反 `specs/constitution.md`。

## 1. 做法摘要
三到五句話：資料怎麼存、流程怎麼走、哪裡要特別小心。

## 2. 檔案
| 層 | 檔案 | 做什麼 |
| -- | ---- | ------ |
| 資料庫 | `prisma/schema.prisma` + 新的 migration（不改舊的） |  |
| service | `lib/services/*.ts` |  |
| API | `app/api/**/route.ts` |  |
| 頁面 | `app/**/page.tsx`、`components/` |  |

## 3. 關鍵設計
- （交易範圍、鎖、冪等、快取……；重要的選擇另寫 ADR）

## 4. 測試計畫
| AC | 測試檔 | 單元（Vitest）/ 資料庫 / 畫面（Playwright） |
| -- | -------- | ------------------ |
| AC-01 |  |  |

## 5. 風險
- 

# 計畫：轉角咖啡　菜單與線上訂位

> 對應規格：`spec.md`。這份寫「用什麼技術、檔案放哪裡、怎麼做」。
> 規格沒寫的功能，計畫裡不准多做。

## 1. 技術選擇

| 項目 | 選擇 | 理由 |
| ---- | ---- | ---- |
| 框架 | Next.js（App Router）+ TypeScript | 前端畫面和 API 放在同一個專案，一個指令就能跑 |
| 資料庫 | SQLite，套件 `better-sqlite3` | 一個檔案就是資料庫，不用另外安裝資料庫伺服器 |
| 測試 | Vitest | 設定少，跑得快 |
| 樣式 | 一般 CSS（`app/globals.css`） | 不加 UI 套件，專案保持小 |

## 2. 檔案結構

```
app/
  layout.tsx              全站外框（<html lang="zh-Hant">）
  page.tsx                首頁：頁首 + <Menu /> + <ReservationForm />
  globals.css
  components/
    Menu.tsx              伺服器元件，直接呼叫 listProducts()
    ReservationForm.tsx   用戶端元件（"use client"），fetch POST /api/reservations
  api/
    products/route.ts     GET
    reservations/route.ts POST
lib/
  db.ts                   開資料庫、建表、放範例資料
  products.ts             listProducts()
  reservation-rules.ts    validateReservation()：spec §7 的所有規則（純函式）
  reservations.ts         createReservation()
  today.ts                todayInTaipei()
tests/
  reservation-rules.test.ts   spec §8 的 AC-03～AC-11
data/cafe.db              執行時自動產生，不進 Git
```

## 3. 關鍵設計

1. **規則集中在一個純函式**：`validateReservation(input, today)` 回傳 `{ ok: true, value }` 或 `{ ok: false, fields }`。
   - `today` 從參數傳進來，不在函式裡讀時鐘，測試才能固定「今天 = 2026-12-14」。
   - 前端表單和後端 API **呼叫同一個函式**，規則只寫一次。
2. **日期只用字串比較**：`YYYY-MM-DD` 字串可以直接比大小；「今天 + 30 天」用 UTC 的 `Date` 加天數再轉回字串，避免時區把日期推前一天。
3. **資料庫第一次使用時自動建立**：`lib/db.ts` 用 `CREATE TABLE IF NOT EXISTS`，`products` 是空的才放範例資料。學員不需要先跑任何 SQL。
4. **API 錯誤格式固定**：400 一律回 `{ message, fields }`（spec §6）；JSON 解析失敗也回 400。

## 4. 不做的事

- 不加 ORM（Prisma 等）、不加 UI 套件、不加狀態管理套件。
- 不做 spec §3 列為「不做」的功能。

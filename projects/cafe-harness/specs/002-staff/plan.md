# 計畫：002 店長看訂位

- **不加新套件。**
- `lib/db.ts`：`reservations` 加 `status TEXT NOT NULL DEFAULT 'BOOKED'`。舊檔案用 `PRAGMA table_info` 判斷，沒有才 `ALTER TABLE`。
- `lib/staff-rules.ts`：純函式，不碰資料庫：`checkPin(header, pin)`、`maskPhone(phone)`、`isRealDate(text)`、`exceedsCapacity(booked, people)`，以及 002 的錯誤訊息。
- `lib/reservations.ts`：所有 SQL 都在這裡。訂位的「算人數 + 新增」要包在同一個 `transaction`。
- `app/api/staff/...`：只做「讀請求 → 呼叫 lib → 回應」，不寫規則、不寫 SQL。
- 測試：API 測試直接 `import { GET } from '@/app/api/…/route'` 呼叫；資料庫用 `:memory:`（`vitest.config.mts` 已設定 `CAFE_DB`、`STAFF_PIN=2468`）。

# 轉角咖啡　訂位 API（Spring Boot 版）

SDD 入門課第 9 集（加映）的參考解答：把 `projects/sdd-cafe`（Next.js）的**同一份規格** `specs/001-reservation/spec.md`，
換一份 Spring Boot 的 `plan.md` / `tasks.md`，交給 Claude Code 一次做一個任務做出來的後端 API（不含畫面）。

- Spring Boot 4.1.2、Java 21、Gradle；H2（記憶體模式）；Bean Validation；JUnit 5 + MockMvc
- `GET /api/products`、`POST /api/reservations`（JSON 格式與錯誤訊息照 spec §6、§7）

```bash
./gradlew test       # 66 個測試
./gradlew bootRun    # http://localhost:8080/api/products
```

## 怎麼做出來的（2026-12-14，`claude -p`，每個任務一個新對話）

| 任務 | 結果 |
| ---- | ---- |
| T1 菜單 API | 第一次**沒有動手**：規格只說「12 筆、其中季節水果塔暫停供應」，沒列出品項，它擬了一份草稿請人確認。給了店裡的菜單之後才做：紅燈 4 個（404）→ 綠燈 66 個 |
| T2 訂位規則 | 空殼時 52 個測試 37 個失敗 → 實作後 52 個全過 |
| T3 訂位 API | 10 個失敗（404）→ 62 個全過 |

人工檢查：`./gradlew test` 66 個全過；`bootRun` 後用 curl 打 AC-02（201）、多欄同時錯（`fields` 同時有 phone、reserveDate、reserveTime、people）、人數 2.5（`人數請填 1～8 的整數`），都跟規格一致。

## AI 提出、規格沒有回答的問題（規格下一版的候選）

- 人數沒填（null）用哪一句訊息（目前：一次最多預約 8 位）
- 日期沒填或格式錯、時段沒填用哪一句（目前：各欄表格上的訊息）
- JSON 本身壞掉（`people: "abc"`）時的格式（目前是 Spring 預設的 400，不是 `{ message, fields }`）
- 成功時回哪些欄位、`createdAt` 的格式
- 姓名存進資料庫時要不要去掉前後空白（目前檢查時去掉，存的是原字串）

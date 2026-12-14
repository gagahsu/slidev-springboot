# 計畫（Spring Boot 版）：轉角咖啡　菜單與線上訂位

> 對應規格：`spec.md`（v1.1，跟 Next.js 版是**同一份**）。這份只寫「用什麼技術、檔案放哪裡、怎麼做」。
> 規格沒寫的功能，計畫裡不准多做。這一版**只做後端 API**（spec §6、§7）；畫面（spec §4、AC-01 的畫面部分、AC-13）不在這個專案。

## 1. 技術選擇

| 項目 | 選擇 | 理由 |
| ---- | ---- | ---- |
| 框架 | Spring Boot 4.1、Java 21、Gradle | 進階課用的技術 |
| 資料庫 | H2（記憶體模式） | 不用安裝；重開就清空，示範用夠了 |
| 欄位檢查 | Bean Validation（`@NotBlank`、`@Pattern`…）+ 日期規則自己寫 | 日期規則跟「今天」有關，註解做不到 |
| 測試 | JUnit 5 + MockMvc | Spring Boot 內建 |

## 2. 檔案結構（套件 `com.example.cafe`）

```
product/    Product（Entity）、ProductRepository、ProductController（GET /api/products）
reservation/
  Reservation（Entity）、ReservationRepository
  ReservationRequest（record，Bean Validation 註解）
  ReservationRules（日期、時段規則：純 Java，today 由參數傳入）
  ReservationService、ReservationController（POST /api/reservations）
common/     ApiExceptionHandler（400 的格式：{ message, fields }）
config/     TimeConfig：Clock（Asia/Taipei），測試時換成固定的日期
resources/  application.properties、data.sql（12 筆品項）
```

## 3. 關鍵設計

- 「今天」從 `Clock` 取得（`LocalDate.now(clock)`），時區 `Asia/Taipei`；測試用 `Clock.fixed` 把今天固定在 2026-12-15（AC-06 用），其他 AC 依規格的日期換算。
- 400 的 `fields` 要列出**所有**錯的欄位，每欄一個訊息，訊息跟 spec §7 一字不差。
- 人數不是整數（2.5）也要回 `fields.people`，不能變成 JSON 解析錯誤的 500 或另一種格式。
- 回傳的 JSON 欄位名稱照 spec §6（`reserveDate`、`reserveTime`）。

## 4. 測試計畫

| AC | 測試 |
| -- | ---- |
| AC-03～AC-11、AC-14 | `ReservationRulesTest` 或 MockMvc（訊息一字不差） |
| AC-02、AC-12 | MockMvc：POST 回 201 / 400 |
| AC-01（API 部分） | MockMvc：GET 回 11 筆，沒有「季節水果塔」 |

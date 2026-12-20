# 004 訂單：技術計畫

> 對應規格：`004-orders/spec.md` v1.0。相關決定：ADR-001（何時扣庫存）、ADR-002（怎麼防超賣）。

## 1. 做法摘要
- `OrderService.create` 一個方法、一個 `@Transactional`：讀購物車 → 逐項扣庫存 → 建立訂單與明細 → 清空購物車。
- 扣庫存用 `ProductVariantRepository.decreaseStock`：`UPDATE … SET stock = stock - :qty WHERE id = :id AND stock >= :qty`，回傳 0 就丟 `BizException(STOCK_NOT_ENOUGH)`，交易整個 rollback（R4、R5）。
- 狀態轉換交給 `Order.changeStatus` → `OrderStatus.canChangeTo`；Service 把 `IllegalStateException` 轉成 409。
- 逾時取消：`scheduler/OrderTimeoutScheduler` 每分鐘呼叫 `OrderService.cancelExpired()`（排程不直接碰 Repository）。

## 2. 為什麼不用「先查庫存再扣」
兩個請求同時查到庫存 1，都覺得夠，都扣下去 → 超賣。條件式 UPDATE 讓資料庫在**同一個指令裡**檢查並扣除，第二個請求一定拿到影響筆數 0。
`product_variants.version`（`@Version`）是第二道保險：就算有人改成「先查再改」，也會被樂觀鎖擋下（但會變成 500，不符合規格的 409，所以不能只靠它）。

## 3. 檔案
| 檔案 | 內容 |
| ---- | ---- |
| `service/OrderService.java` | create、myOrders、myOrder、cancelByCustomer、cancelExpired、findOwn |
| `entity/Order.java`、`OrderItem.java`、`OrderStatus.java` | 狀態機在 `OrderStatus.canChangeTo` |
| `repository/ProductVariantRepository.java` | `decreaseStock`、`increaseStock` |
| `scheduler/OrderTimeoutScheduler.java` | `@Scheduled(fixedDelay = 60_000)` |
| `dto/CheckoutRequest.java` | 收件資料的 Bean Validation |

## 4. 測試計畫
| 層 | 測試 | 涵蓋 |
| -- | ---- | ---- |
| 單元 | `OrderStatusTest` | AC-10（25 種組合） |
| 單元 | `OrderServiceTest`（Mockito） | AC-01～AC-04、AC-06～AC-09 |
| 整合（MySQL） | `OversellIT`（`@Tag("integration")`） | AC-04 交易復原、AC-05 兩人搶最後一件 |
| Web 切片 | `SecurityRulesTest` | AC-12 |

AC-11 逾時取消：`cancelExpired` 用 Mockito 測查詢條件不划算，改在整合環境手動驗證（把 `created_at` 改成 31 分鐘前，等一分鐘）。

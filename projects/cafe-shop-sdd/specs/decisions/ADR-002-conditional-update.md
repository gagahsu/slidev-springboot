# ADR-002 防超賣用條件式 UPDATE

- 狀態：已採用（2026-11-19）
- 參與：阿哲

## 背景
兩個人同時買最後一件，只能有一個人成功（004-orders R5）。

## 選項
| 做法 | 優點 | 缺點 |
| ---- | ---- | ---- |
| 先 SELECT 再 UPDATE | 好懂 | **會超賣**（兩個人同時讀到 1） |
| 悲觀鎖 `SELECT … FOR UPDATE` | 一定正確 | 鎖住整列，熱門商品排隊；要注意加鎖順序避免死結 |
| 樂觀鎖 `@Version` | 不用鎖 | 衝突時丟 `ObjectOptimisticLockingFailureException`，要自己轉成 409 或重試 |
| **條件式 UPDATE**：`SET stock = stock - ? WHERE id = ? AND stock >= ?` | 一個指令完成檢查與扣除，影響筆數 0 = 不夠 | 不能在扣之前顯示「剩幾件」 |

## 決定
條件式 UPDATE（`ProductVariantRepository.decreaseStock`）。`@Version` 保留當第二道保險。

## 驗證
`OversellIT`（MySQL 9.7）：兩條執行緒同時買庫存 1 的規格 → 一個成功、一個 `STOCK_NOT_ENOUGH`，庫存 0。
把它改成「先查再扣」再跑一次：樂觀鎖擋住了超賣，但第二個人拿到的是 `ObjectOptimisticLockingFailureException`（客人看到 500），不符合規格的 409。

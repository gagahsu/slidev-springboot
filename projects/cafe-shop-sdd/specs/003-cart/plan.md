# 003 購物車：技術計畫

> 對應規格：`003-cart/spec.md` v1.3（v1.2 只動前端：R9、R10；v1.3 只動後端：R4）。遵守 `specs/constitution.md`。

## 1. 做法摘要
- 會員的購物車存在 `cart_items`（`UNIQUE(user_id, variant_id)` 保證 R1）。
- 訪客的購物車存在瀏覽器 `localStorage`（只存 `variantId`、`quantity`），登入後呼叫 `POST /api/cart/merge`。
- 每次回傳整個購物車（`CartVO`），前端不用自己算金額。
- 運費規則獨立成 `ShippingPolicy`（純函式，好測試），購物車與結帳共用。

## 2. 後端檔案
| 檔案 | 內容 |
| ---- | ---- |
| `controller/CartController.java` | 5 支 API，只做 `@Valid` 與呼叫 Service |
| `service/CartService.java` | R1～R7 全部在這裡 |
| `service/ShippingPolicy.java` | `fee(itemsAmount)`、`freeShippingGap(itemsAmount)` |
| `dto/CartItemRequest.java`、`QuantityRequest.java`、`CartMergeRequest.java` | Bean Validation：數量 1～10（R2 的格式檢查） |
| `vo/CartVO.java`、`CartItemVO.java` | 回應：每行含目前單價、庫存、小計；整體含小計、運費、總額、還差多少免運 |
| `repository/CartItemRepository.java` | `findByUserIdOrderById`、`findByUserIdAndVariantId`、`deleteByUserId` |

## 3. 關鍵設計
- **R2 檢查兩次**：DTO 的 `@Max(10)` 擋單次送出的數量；Service 再檢查「相加後」的數量（AC-03 只有 Service 擋得到）。
- **R3 用目前庫存**：加入時不扣庫存，所以下單時還要再檢查一次（004-orders）。
- **R7 合併不丟例外**：一個規格有問題不能讓整批合併失敗；用 `Math.min(數量, 10, 庫存)` 調整。
- **價格不存**：`cart_items` 沒有價格欄位，`CartVO` 每次用 `variant.price` 算（R6）。

## 4. 測試計畫
| 層 | 測試 | 涵蓋 |
| -- | ---- | ---- |
| 單元 | `ShippingPolicyTest`（參數化） | AC-06～AC-08 |
| 單元 | `CartServiceTest`（Mockito） | AC-01～AC-07、AC-09～AC-11 |
| Web 切片 | `SecurityRulesTest` | AC-12、AC-13 的錯誤格式 |

## 5. 風險
- 訪客購物車裡的規格可能在合併前就下架：R7 略過，前端合併後要重新顯示購物車，讓客人看到結果。

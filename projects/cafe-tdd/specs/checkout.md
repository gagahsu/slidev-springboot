# 結帳金額計算 v1.0

`checkout(order)` 算出一張訂單要付多少錢。金額都是新台幣整數。

照下面的順序算，每一步都用上一步的結果：

| 編號 | 規則 |
| ---- | ---- |
| C1 | 小計＝每個品項的單價 × 數量，全部加起來 |
| C2 | 自備杯：每杯飲料折 5 元。自備杯數比飲料杯數多時，只算飲料的杯數（蛋糕不能用杯子折） |
| C3 | 滿額：C2 之後的金額**滿 300 元**（含 300）折 30 元，只折一次 |
| C4 | 會員：C3 之後的金額打 95 折，四捨五入到整數 |
| C5 | 外送：C4 之後的金額**滿 500 元**（含 500）免運，否則加運費 60 元。自取沒有運費 |
| C6 | 沒有任何品項：丟出錯誤，訊息「購物車是空的」 |

## 輸入

```ts
type Item = { name: string; kind: 'drink' | 'food'; price: number; qty: number }
type Order = { items: Item[]; ownCups?: number; member?: boolean; delivery?: boolean }
```

`ownCups` 沒給是 0，`member`、`delivery` 沒給是 `false`。

## 輸出

```ts
type Receipt = {
  subtotal: number        // C1
  cupDiscount: number     // C2 折掉多少
  fullDiscount: number    // C3 折掉多少
  memberDiscount: number  // C4 折掉多少
  shipping: number        // C5
  total: number           // 要付的錢
}
```

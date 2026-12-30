export type Item = { name: string; kind: 'drink' | 'food'; price: number; qty: number }
export type Order = { items: Item[]; ownCups?: number; member?: boolean; delivery?: boolean }

export type Receipt = {
  subtotal: number        // C1
  cupDiscount: number     // C2 折掉多少
  fullDiscount: number    // C3 折掉多少
  memberDiscount: number  // C4 折掉多少
  shipping: number        // C5
  total: number           // 要付的錢
}

export function checkout(order: Order): Receipt {
  const { items, ownCups = 0, member = false, delivery = false } = order

  // C6：沒有任何品項
  if (items.length === 0) throw new Error('購物車是空的')

  // C1：小計
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0)

  // C2：自備杯每杯折 5 元，只算飲料杯數（自備杯多於飲料杯時以飲料杯數為上限）
  const drinkCups = items
    .filter((item) => item.kind === 'drink')
    .reduce((sum, item) => sum + item.qty, 0)
  const cupDiscount = 5 * Math.min(ownCups, drinkCups)
  const afterCups = subtotal - cupDiscount

  // C3：滿 300（含）折 30，只折一次
  const fullDiscount = afterCups >= 300 ? 30 : 0
  const afterFull = afterCups - fullDiscount

  // C4：會員 95 折，四捨五入到整數（用整數運算避免浮點誤差，例如 110 × 0.95 = 104.5 → 105）
  const afterMember = member ? Math.round((afterFull * 95) / 100) : afterFull
  const memberDiscount = afterFull - afterMember

  // C5：外送且折完後未滿 500（含 500 免運）才加運費 60；自取無運費
  const shipping = delivery && afterMember < 500 ? 60 : 0

  return {
    subtotal,
    cupDiscount,
    fullDiscount,
    memberDiscount,
    shipping,
    total: afterMember + shipping,
  }
}

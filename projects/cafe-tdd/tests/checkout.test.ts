import { describe, expect, it } from 'vitest'
import { checkout, type Order } from '../lib/checkout'

// 預期金額都是照 specs/checkout.md 用計算機按出來的，不是從程式抄的。
const drink = (price: number, qty = 1) => ({ name: '拿鐵', kind: 'drink' as const, price, qty })
const food = (price: number, qty = 1) => ({ name: '蛋糕', kind: 'food' as const, price, qty })

type Row = [name: string, order: Order, total: number]

const rows: Row[] = [
  ['C1 一杯 120', { items: [drink(120)] }, 120],
  ['C1 兩杯 120 加一塊 50', { items: [drink(120, 2), food(50)] }, 290],

  ['C2 兩杯都自備杯', { items: [drink(120, 2)], ownCups: 2 }, 230],
  ['C2 帶 3 個杯子只買 1 杯', { items: [drink(120)], ownCups: 3 }, 115],
  ['C2 只買蛋糕，杯子不能折', { items: [food(80)], ownCups: 1 }, 80],

  ['C3 299 不折', { items: [food(299)] }, 299],
  ['C3 剛好 300 要折', { items: [food(300)] }, 270],
  ['C3 600 也只折一次', { items: [food(600)] }, 570],
  ['C3 折完杯子只剩 295，不折', { items: [drink(150, 2)], ownCups: 1 }, 295],

  ['C4 會員 100', { items: [food(100)], member: true }, 95],
  ['C4 會員 110，104.5 進位', { items: [food(110)], member: true }, 105],
  ['C4 會員 300，先折 30 再打折', { items: [food(300)], member: true }, 257],

  ['C5 外送 200 加運費', { items: [food(200)], delivery: true }, 260],
  ['C5 折完剩 499，還是要運費', { items: [food(529)], delivery: true }, 559],
  ['C5 折完剛好 500，免運', { items: [food(530)], delivery: true }, 500],
  ['C5 會員折完剩 499，要運費', { items: [food(555)], member: true, delivery: true }, 559],
]

describe('checkout 要付的錢', () => {
  it.each(rows)('%s', (_name, order, total) => {
    expect(checkout(order).total).toBe(total)
  })

  it('C6 購物車是空的', () => {
    expect(() => checkout({ items: [] })).toThrow('購物車是空的')
  })
})

it('收據的每一行', () => {
  const order = { items: [drink(150, 2), food(60)], ownCups: 2, member: true, delivery: true }
  expect(checkout(order)).toEqual({
    subtotal: 360,
    cupDiscount: 10,
    fullDiscount: 30,
    memberDiscount: 16,
    shipping: 60,
    total: 364,
  })
})

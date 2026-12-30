// 現狀測試：記錄 lib/points.ts「現在」的行為，不代表這些行為是正確的。
// 標了【可疑】的測試如果日後確定要改，請連同期望值一起改。
import { describe, expect, it } from 'vitest'
import { pts } from '../lib/points'

const member = {}
const vip = { vip: true }
const normalDay = new Date('2026-03-15T12:00:00Z')
const firstDay = new Date('2026-03-01T12:00:00Z')

describe('會員判斷', () => {
  it.each([null, undefined, false, 0, ''])('m 是 %j 時得 0 點', (m) => {
    expect(pts(500, m, normalDay)).toBe(0)
  })

  it.each([{}, true, 1, 'guest', []])('【可疑】m 是任何 truthy 值 %j 都當會員', (m) => {
    expect(pts(500, m, normalDay)).toBe(10)
  })
})

describe('金額', () => {
  it.each([
    [0, 0],
    [49, 0],
    [49.99, 0],
    [50, 1],
    [99.99, 1],
    [100, 2],
    [999, 19],
    [1000, 20],
  ])('金額 %d 得 %d 點', (amount, expected) => {
    expect(pts(amount, member, normalDay)).toBe(expected)
  })

  it.each([-100, NaN, -Infinity])('【可疑】無效金額 %d 不報錯，得 0 點', (amount) => {
    expect(pts(amount, member, normalDay)).toBe(0)
  })

  it('【可疑】Infinity 得 20 點', () => {
    expect(pts(Infinity, member, normalDay)).toBe(20)
  })

  it('【可疑】執行期傳字串金額會被自動轉成數字', () => {
    expect(pts('150' as any, member, normalDay)).toBe(3)
  })
})

describe('每月 1 號加倍', () => {
  it('1 號點數乘 2', () => {
    expect(pts(500, member, firstDay)).toBe(20)
  })

  it.each(['2026-03-02', '2026-03-10', '2026-03-11', '2026-03-21', '2026-03-31'])(
    '%s 不加倍',
    (day) => {
      expect(pts(500, member, new Date(`${day}T12:00:00Z`))).toBe(10)
    },
  )

  // 日期以台灣時間（UTC+8）判斷，以下用 +08:00 表示，結果不受執行機器時區影響
  it.each([
    ['2026-03-01T00:00:00+08:00', 20],
    ['2026-03-01T07:59:59+08:00', 20],
    ['2026-03-01T08:00:00+08:00', 20],
    ['2026-03-02T07:59:59+08:00', 10],
    ['2026-03-02T08:00:00+08:00', 10],
  ])('台灣時間 %s 得 %d 點', (time, expected) => {
    expect(pts(500, member, new Date(time))).toBe(expected)
  })

  it('客人案例：12/1 07:30 台灣時間消費 200 元，應得 8 點（4 點雙倍）', () => {
    expect(pts(200, member, new Date('2026-12-01T07:30:00+08:00'))).toBe(8)
  })
})

describe('VIP', () => {
  it('VIP 多 1 點', () => {
    expect(pts(500, vip, normalDay)).toBe(11)
  })

  it('1 號先加倍，再加 VIP 的 1 點', () => {
    expect(pts(200, vip, firstDay)).toBe(9)
  })

  it('未滿 50 元時 VIP 也沒有點數', () => {
    expect(pts(49, vip, firstDay)).toBe(0)
  })

  it.each([1, '1', [1]])('【可疑】vip 是 %j 也算 VIP（用 == 比較）', (value) => {
    expect(pts(500, { vip: value }, normalDay)).toBe(11)
  })

  it.each([false, 'true', 'yes', 2, {}])('vip 是 %j 不算 VIP', (value) => {
    expect(pts(500, { vip: value }, normalDay)).toBe(10)
  })
})

describe('上限 20 點', () => {
  it('一般消費最多 20 點', () => {
    expect(pts(5000, member, normalDay)).toBe(20)
  })

  it('1 號加倍後仍最多 20 點', () => {
    expect(pts(800, member, firstDay)).toBe(20)
  })

  it('【可疑】VIP 的加 1 點也受上限限制', () => {
    expect(pts(1000, vip, normalDay)).toBe(20)
  })
})

describe('無效日期', () => {
  const invalid = new Date('not a date')

  it('【可疑】會員且滿 50 元時丟出 RangeError', () => {
    expect(() => pts(50, member, invalid)).toThrow(RangeError)
  })

  it('【可疑】非會員或未滿 50 元時不會讀日期，回傳 0', () => {
    expect(pts(500, null, invalid)).toBe(0)
    expect(pts(49, member, invalid)).toBe(0)
  })
})

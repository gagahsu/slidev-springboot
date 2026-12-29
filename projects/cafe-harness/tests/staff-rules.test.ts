import { describe, expect, it } from 'vitest'
import { checkPin, exceedsCapacity, isRealDate, maskPhone, STAFF_ERRORS } from '@/lib/staff-rules'

describe('checkPin（spec 002 R1、R2）', () => {
  it.each([
    ['', undefined],
    ['', ''],
    [null, undefined],
    [null, ''],
    ['2468', undefined],
    ['2468', ''],
  ])('AC-202 STAFF_PIN 沒設定或是空字串，帶 %j（設定值 %j）一律拒絕', (header, pin) => {
    expect(checkPin(header, pin)).toBe(false)
  })

  it('密碼相同才通過', () => {
    expect(checkPin('2468', '2468')).toBe(true)
  })

  it.each([null, '', '1111', '24680'])('帶 %j 不通過', (header) => {
    expect(checkPin(header, '2468')).toBe(false)
  })
})

describe('maskPhone（R4）', () => {
  it('遮住中間四碼', () => {
    expect(maskPhone('0912345678')).toBe('0912****78')
  })
})

describe('isRealDate（R5）', () => {
  it.each(['2026-12-20', '2028-02-29'])('%s 可以', (date) => {
    expect(isRealDate(date)).toBe(true)
  })

  it.each(['2026/12/20', '2026-02-30', '2026-02-29', '2026-13-01', '2026-12-00', '2026-1-5', '2026-12-20 ', ''])(
    '%j 不行',
    (date) => {
      expect(isRealDate(date)).toBe(false)
    },
  )
})

describe('exceedsCapacity（R9）', () => {
  it.each([
    [18, 2, false],
    [18, 3, true],
    [0, 8, false],
    [20, 1, true],
  ])('已有 %i 位再訂 %i 位 → %s', (booked, people, expected) => {
    expect(exceedsCapacity(booked, people)).toBe(expected)
  })
})

describe('錯誤訊息（spec 002 §3）', () => {
  it('跟規格一字不差', () => {
    expect(STAFF_ERRORS).toEqual({
      pin: '店長密碼不正確',
      date: '日期格式不正確',
      notFound: '找不到這筆訂位',
      alreadyCancelled: '這筆訂位已經取消',
      full: '這個時段已客滿，請選其他時段',
    })
  })
})

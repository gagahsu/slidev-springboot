import { describe, expect, it } from 'vitest'
import { validateReservation } from '@/lib/reservation-rules'
import { addDays, todayInTaipei } from '@/lib/today'

// spec §8：今天 = 2026-12-14
const TODAY = '2026-12-14'
const ok = { name: '王小明', phone: '0912345678', reserveDate: '2026-12-20', reserveTime: '18:30', people: 4, note: '靠窗' }
const fieldsOf = (input: object) => {
  const r = validateReservation({ ...ok, ...input }, TODAY)
  return r.ok ? {} : r.fields
}

describe('validateReservation（spec §7、§8）', () => {
  it('AC-02 正確的資料通過，姓名去掉前後空白', () => {
    const r = validateReservation({ ...ok, name: '  王小明 ' }, TODAY)
    expect(r).toEqual({ ok: true, value: { ...ok, name: '王小明' } })
  })

  it.each(['912345678', '0812345678', '09123456789', '09-1234567'])('AC-03 手機 %s 不正確', (phone) => {
    expect(fieldsOf({ phone })).toEqual({ phone: '手機格式不正確' })
  })

  it('AC-04 人數 9 超過上限', () => {
    expect(fieldsOf({ people: 9 })).toEqual({ people: '一次最多預約 8 位' })
  })

  it.each([0, 2.5, '', 'abc'])('AC-05 人數 %s 不是 1～8 的整數', (people) => {
    expect(fieldsOf({ people })).toEqual({ people: '人數請填 1～8 的整數' })
  })

  it('表單送來的字串人數 "8" 可以', () => {
    expect(fieldsOf({ people: '8' })).toEqual({})
  })

  it('AC-06 今天可以（v1.1：12-14 是週一，改用今天 = 12-15）', () => {
    const r = validateReservation({ ...ok, reserveDate: '2026-12-15' }, '2026-12-15')
    expect(r.ok).toBe(true)
  })

  it('AC-07 第 30 天（跨年）可以', () => {
    expect(fieldsOf({ reserveDate: '2027-01-13' })).toEqual({})
  })

  it.each(['2027-01-14', '2026-12-13', '2026/12/20', ''])('AC-08、AC-09 日期 %s 不行', (reserveDate) => {
    expect(fieldsOf({ reserveDate })).toEqual({ reserveDate: '只能預約今天起 30 天內的日期' })
  })

  it('AC-14 週一公休（v1.1）', () => {
    expect(fieldsOf({ reserveDate: '2026-12-21' })).toEqual({ reserveDate: '週一公休，請選擇其他日期' })
  })

  it('超出範圍又是週一，只顯示範圍的訊息', () => {
    expect(fieldsOf({ reserveDate: '2027-01-18' })).toEqual({ reserveDate: '只能預約今天起 30 天內的日期' })
  })

  it.each(['20:00', '10:15', '09:30', ''])('AC-10 時段 %s 不是營業時段', (reserveTime) => {
    expect(fieldsOf({ reserveTime })).toEqual({ reserveTime: '請選擇營業時段' })
  })

  it.each(['10:00', '19:30'])('第一個和最後一個時段 %s 可以', (reserveTime) => {
    expect(fieldsOf({ reserveTime })).toEqual({})
  })

  it('AC-11 好幾欄錯，每一欄都列出來', () => {
    expect(fieldsOf({ phone: '123', people: 9 })).toEqual({
      phone: '手機格式不正確',
      people: '一次最多預約 8 位',
    })
  })

  it('姓名空白、超過 20 字；備註超過 200 字', () => {
    expect(fieldsOf({ name: '   ', note: 'x'.repeat(201) })).toEqual({
      name: '請輸入姓名（1～20 字）',
      note: '備註最多 200 字',
    })
    expect(fieldsOf({ name: '王'.repeat(21) })).toEqual({ name: '請輸入姓名（1～20 字）' })
  })
})

describe('日期工具', () => {
  it('台灣時間：UTC 12/14 16:30 已經是台灣 12/15', () => {
    expect(todayInTaipei(new Date('2026-12-14T16:30:00Z'))).toBe('2026-12-15')
  })
  it('加天數會跨月、跨年', () => {
    expect(addDays('2026-12-14', 30)).toBe('2027-01-13')
  })
})

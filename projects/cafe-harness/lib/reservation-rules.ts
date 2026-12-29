import { addDays } from './today'

/** 表單或 API 送進來的訂位資料（還沒檢查，欄位可能缺或型別不對）。 */
export interface ReservationInput {
  name?: unknown
  phone?: unknown
  reserveDate?: unknown
  reserveTime?: unknown
  people?: unknown
  note?: unknown
}

/** 檢查通過後的訂位資料。 */
export interface Reservation {
  name: string
  phone: string
  reserveDate: string
  reserveTime: string
  people: number
  note: string | null
}

export type FieldErrors = Partial<Record<keyof Reservation, string>>

export type CheckResult =
  | { ok: true; value: Reservation }
  | { ok: false; fields: FieldErrors }

/** 營業時段 10:00～19:30，每 30 分鐘一個，共 20 個（spec §7）。 */
export const TIME_SLOTS: string[] = Array.from({ length: 20 }, (_, i) => {
  const minutes = 10 * 60 + i * 30
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0')
  const mm = String(minutes % 60).padStart(2, '0')
  return `${hh}:${mm}`
})

const MAX_DAYS_AHEAD = 30

/** spec §7 v1.1：週一公休 */
const isMonday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay() === 1

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/**
 * spec §7 的所有訂位規則。前端表單和後端 API 都呼叫這個函式。
 * @param today 台灣時間今天的日期（YYYY-MM-DD），由呼叫的人傳進來，測試才能固定日期。
 */
export function validateReservation(input: ReservationInput, today: string): CheckResult {
  const fields: FieldErrors = {}

  const name = text(input.name)
  if (name.length < 1 || name.length > 20) fields.name = '請輸入姓名（1～20 字）'

  const phone = text(input.phone)
  if (!/^09\d{8}$/.test(phone)) fields.phone = '手機格式不正確'

  const reserveDate = text(input.reserveDate)
  const lastDay = addDays(today, MAX_DAYS_AHEAD)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reserveDate) || reserveDate < today || reserveDate > lastDay) {
    fields.reserveDate = '只能預約今天起 30 天內的日期'
  } else if (isMonday(reserveDate)) {
    fields.reserveDate = '週一公休，請選擇其他日期'
  }

  const reserveTime = text(input.reserveTime)
  if (!TIME_SLOTS.includes(reserveTime)) fields.reserveTime = '請選擇營業時段'

  // 表單送來的可能是字串 "4"，空字串當成沒填
  const people = input.people === '' || input.people == null ? NaN : Number(input.people)
  if (!Number.isInteger(people) || people < 1) fields.people = '人數請填 1～8 的整數'
  else if (people > 8) fields.people = '一次最多預約 8 位'

  const note = text(input.note)
  if (note.length > 200) fields.note = '備註最多 200 字'

  if (Object.keys(fields).length > 0) return { ok: false, fields }
  return { ok: true, value: { name, phone, reserveDate, reserveTime, people, note: note || null } }
}

/** 002 店長功能的規則和錯誤訊息（specs/002-staff/spec.md §3）。純函式，不碰資料庫。 */
export const STAFF_ERRORS = {
  pin: '店長密碼不正確',
  date: '日期格式不正確',
  notFound: '找不到這筆訂位',
  alreadyCancelled: '這筆訂位已經取消',
  full: '這個時段已客滿，請選其他時段',
} as const

/** 同一天同一時段最多坐幾位（R9）。 */
const SLOT_CAPACITY = 20

/** R1、R2：`x-staff-pin` 標頭要等於 STAFF_PIN；STAFF_PIN 沒設定或是空字串時一律拒絕。 */
export function checkPin(header: string | null, pin: string | undefined): boolean {
  return !!pin && header === pin
}

/** R4：`0912345678` → `0912****78`。 */
export function maskPhone(phone: string): string {
  return `${phone.slice(0, 4)}****${phone.slice(-2)}`
}

/** R5：格式是 YYYY-MM-DD，而且真的有這一天。 */
export function isRealDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const d = new Date(`${text}T00:00:00Z`)
  // 不存在的日期有的是 Invalid Date，有的會進位到下個月（02-30 → 03-02）
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(text)
}

/** R9：沒取消的人數 booked 再加上 people，會不會超過上限。 */
export function exceedsCapacity(booked: number, people: number): boolean {
  return booked + people > SLOT_CAPACITY
}

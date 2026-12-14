/** 台灣時間（Asia/Taipei）今天的日期，格式 YYYY-MM-DD（spec §7）。 */
export function todayInTaipei(now: Date = new Date()): string {
  // en-CA 的日期格式剛好是 YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(now)
}

/** YYYY-MM-DD 加上 days 天。用 UTC 計算，不會被時區推前一天（plan §3-2）。 */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

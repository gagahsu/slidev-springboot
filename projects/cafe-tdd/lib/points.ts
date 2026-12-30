// 集點：原本沒有測試，先寫現狀測試、修正時區 bug，再整理（課程第 5 集）

const AMOUNT_PER_POINT = 50 // 每 50 元 1 點
const MAX_POINTS = 20
const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000 // 台灣時間 UTC+8

function isVip(member: unknown): boolean {
  // 用 == 比較，維持原行為：vip 為 1、'1'、[1] 也算 VIP
  return (member as { vip?: unknown }).vip == true
}

function isFirstDayInTaipei(time: Date): boolean {
  // 先平移到台灣時間再取日期，不受執行機器時區影響
  const taipeiDate = new Date(time.getTime() + TAIPEI_OFFSET_MS).toISOString()
  return taipeiDate.slice(8, 10) === '01'
}

export function pts(amount: number, member: unknown, time: Date): number {
  if (!member) return 0
  // 寫成 !(>=) 而不是 <，是為了讓 NaN 金額也得 0 點
  if (!(amount >= AMOUNT_PER_POINT)) return 0

  let points = Math.floor(amount / AMOUNT_PER_POINT)
  if (isFirstDayInTaipei(time)) points *= 2
  if (isVip(member)) points += 1
  return Math.min(points, MAX_POINTS)
}

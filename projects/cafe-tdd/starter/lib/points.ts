// 集點（上一位工讀生寫的，沒有測試）
export function pts(a: number, m: any, t: Date) {
  let p = 0
  if (m) {
    if (a >= 50) {
      p = Math.floor(a / 50)
      const d = t.toISOString().slice(0, 10)
      if (d.slice(8, 10) == '01') {
        p = p * 2
      }
      if (m.vip == true) {
        p = p + 1
      }
      if (p > 20) p = 20
    } else {
      p = 0
    }
  }
  return p
}

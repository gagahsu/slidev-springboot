import { getDb } from './db'
import type { Reservation } from './reservation-rules'
import { exceedsCapacity, maskPhone } from './staff-rules'

export interface StaffReservation {
  id: number
  name: string
  phone: string
  reserveTime: string
  people: number
  note: string | null
  status: 'BOOKED' | 'CANCELLED'
}

/** 店長看的某一天訂位（002 R3、R4）：依時段、編號排序，手機已遮住；總人數不算已取消的。 */
export function listReservationsByDate(date: string): {
  date: string
  totalPeople: number
  reservations: StaffReservation[]
} {
  const rows = getDb()
    .prepare(
      `SELECT id, name, phone, reserve_time AS reserveTime, people, note, status
         FROM reservations
        WHERE reserve_date = ?
        ORDER BY reserve_time, id`,
    )
    .all(date) as StaffReservation[]
  return {
    date,
    totalPeople: rows.reduce((sum, r) => (r.status === 'CANCELLED' ? sum : sum + r.people), 0),
    reservations: rows.map((r) => ({ ...r, phone: maskPhone(r.phone) })),
  }
}

/** 取消訂位（002 R6～R8）：只改狀態，資料留著；成功回傳取消後的那一筆（手機已遮住）。 */
export function cancelReservation(id: number): StaffReservation | 'notFound' | 'alreadyCancelled' {
  const db = getDb()
  const { changes } = db
    .prepare(`UPDATE reservations SET status = 'CANCELLED' WHERE id = ? AND status = 'BOOKED'`)
    .run(id)
  const row = db
    .prepare(
      `SELECT id, name, phone, reserve_time AS reserveTime, people, note, status
         FROM reservations
        WHERE id = ?`,
    )
    .get(id) as StaffReservation | undefined
  if (!row) return 'notFound'
  if (changes === 0) return 'alreadyCancelled'
  return { ...row, phone: maskPhone(row.phone) }
}

/** 存一筆已經檢查過的訂位，回傳含 id 的資料；那個時段坐不下（002 R9）回傳 'full'。 */
export function createReservation(r: Reservation): (Reservation & { id: number }) | 'full' {
  const db = getDb()
  // 「算人數 + 新增」包在同一個 transaction；immediate 讓別的連線不能插進兩步中間
  return db
    .transaction(() => {
      const { booked } = db
        .prepare(
          `SELECT COALESCE(SUM(people), 0) AS booked
             FROM reservations
            WHERE reserve_date = ? AND reserve_time = ? AND status = 'BOOKED'`,
        )
        .get(r.reserveDate, r.reserveTime) as { booked: number }
      if (exceedsCapacity(booked, r.people)) return 'full'
      const result = db
        .prepare(
          `INSERT INTO reservations (name, phone, reserve_date, reserve_time, people, note)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(r.name, r.phone, r.reserveDate, r.reserveTime, r.people, r.note)
      return { id: Number(result.lastInsertRowid), ...r }
    })
    .immediate()
}

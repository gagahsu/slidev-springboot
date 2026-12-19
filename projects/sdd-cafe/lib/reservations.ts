import { getDb } from './db'
import type { Reservation } from './reservation-rules'

/** 存一筆已經檢查過的訂位，回傳含 id 的資料。 */
export function createReservation(r: Reservation): Reservation & { id: number } {
  const result = getDb()
    .prepare(
      `INSERT INTO reservations (name, phone, reserve_date, reserve_time, people, note)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(r.name, r.phone, r.reserveDate, r.reserveTime, r.people, r.note)
  return { id: Number(result.lastInsertRowid), ...r }
}

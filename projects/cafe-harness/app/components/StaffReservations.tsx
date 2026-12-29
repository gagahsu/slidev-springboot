'use client'

import { useState } from 'react'
import { pinHeaders } from '@/lib/pin-headers'
import type { StaffReservation } from '@/lib/reservations'

interface List {
  date: string
  totalPeople: number
  reservations: StaffReservation[]
}

const STATUS_TEXT = { BOOKED: '已訂位', CANCELLED: '已取消' } as const

export default function StaffReservations({ today }: { today: string }) {
  const [pin, setPin] = useState('')
  const [date, setDate] = useState(today)
  const [list, setList] = useState<List | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  // 成功回傳資料；失敗顯示 API 的 message，回傳 null
  async function call(url: string, method = 'GET') {
    try {
      const res = await fetch(url, { method, headers: pinHeaders(pin) })
      const data = await res.json()
      if (res.ok) return data
      setMessage(data.message)
    } catch {
      setMessage('目前無法連線，請稍後再試')
    }
    return null
  }

  const load = (day: string): Promise<List | null> =>
    call(`/api/staff/reservations?date=${encodeURIComponent(day)}`)

  async function search(e: React.FormEvent) {
    e.preventDefault()
    setMessage('')
    setBusy(true)
    setList(await load(date))
    setBusy(false)
  }

  async function cancel(id: number, day: string) {
    setMessage('')
    setBusy(true)
    await call(`/api/staff/reservations/${id}/cancel`, 'POST')
    // 成功或失敗都重新查一次：別人可能已經先取消了
    const latest = await load(day)
    if (latest) setList(latest)
    setBusy(false)
  }

  return (
    <section className="card">
      <h2>訂位列表</h2>
      <form onSubmit={search}>
        <label>店長密碼<input type="password" value={pin} onChange={(e) => setPin(e.target.value)} /></label>
        <label>日期<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <button disabled={busy}>查詢</button>
      </form>
      {message && <p className="message" role="status">{message}</p>}
      {list && (
        <>
          <p className="message">共 {list.totalPeople} 位</p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>時段</th><th>姓名</th><th>手機</th><th>人數</th><th>備註</th><th>狀態</th><th>取消</th>
                </tr>
              </thead>
              <tbody>
                {list.reservations.map((r) => (
                  <tr key={r.id}>
                    <td>{r.reserveTime}</td>
                    <td>{r.name}</td>
                    <td>{r.phone}</td>
                    <td>{r.people}</td>
                    <td>{r.note}</td>
                    <td>{STATUS_TEXT[r.status]}</td>
                    <td>
                      {r.status === 'BOOKED' && (
                        <button type="button" disabled={busy} onClick={() => cancel(r.id, list.date)}>取消</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

'use client'

import { useState } from 'react'
import { TIME_SLOTS, validateReservation, type FieldErrors } from '@/lib/reservation-rules'
import { todayInTaipei } from '@/lib/today'

const EMPTY = { name: '', phone: '', reserveDate: '', reserveTime: '', people: '2', note: '' }

export default function ReservationForm() {
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  const set = (key: keyof typeof EMPTY) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [key]: e.target.value })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setMessage('')
    // 先用跟後端同一個函式檢查（plan §3-1）
    const check = validateReservation(form, todayInTaipei())
    if (!check.ok) {
      setErrors(check.fields)
      return
    }
    setSending(true)
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(check.value),
      })
      const data = await res.json()
      if (res.status === 201) {
        setErrors({})
        setForm(EMPTY)
        setMessage(`已收到您的訂位（編號 ${data.id}）`)
      } else {
        setErrors(data.fields ?? {})
        setMessage(data.message ?? '資料格式不正確')
      }
    } catch {
      setMessage('目前無法連線，請稍後再試')
    } finally {
      setSending(false)
    }
  }

  const error = (key: keyof FieldErrors) => errors[key] && <p className="error">{errors[key]}</p>

  return (
    <section id="reserve" className="card">
      <h2>線上訂位</h2>
      <form onSubmit={submit} noValidate>
        <label>姓名<input value={form.name} onChange={set('name')} /></label>
        {error('name')}
        <label>手機<input value={form.phone} onChange={set('phone')} placeholder="0912345678" inputMode="numeric" /></label>
        {error('phone')}
        <label>日期<input type="date" value={form.reserveDate} onChange={set('reserveDate')} /></label>
        {error('reserveDate')}
        <label>時段
          <select value={form.reserveTime} onChange={set('reserveTime')}>
            <option value="">請選擇</option>
            {TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        {error('reserveTime')}
        <label>人數<input type="number" min={1} max={8} value={form.people} onChange={set('people')} /></label>
        {error('people')}
        <label>備註<textarea value={form.note} onChange={set('note')} rows={2} /></label>
        {error('note')}
        <button disabled={sending}>{sending ? '送出中…' : '送出訂位'}</button>
        {message && <p className="message" role="status">{message}</p>}
      </form>
    </section>
  )
}

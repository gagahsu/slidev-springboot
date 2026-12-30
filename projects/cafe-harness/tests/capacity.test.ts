import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { POST as reserve } from '@/app/api/reservations/route'
import { POST as cancel } from '@/app/api/staff/reservations/[id]/cancel/route'
import { createReservation } from '@/lib/reservations'

const guest = (reserveTime: string, people: number) => ({
  name: '王小明',
  phone: '0912345678',
  reserveDate: '2026-12-20',
  reserveTime,
  people,
  note: null,
})

const post = (reserveTime: string, people: number) =>
  reserve(
    new Request('http://localhost/api/reservations', {
      method: 'POST',
      body: JSON.stringify(guest(reserveTime, people)),
    }),
  )

/** 在某個時段先放幾筆訂位。 */
const fill = (reserveTime: string, ...groups: number[]) => {
  for (const people of groups) createReservation(guest(reserveTime, people))
}

// 固定今天，訂位日期才會一直在 30 天內
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-15T12:00:00+08:00'))
})
afterAll(() => {
  vi.useRealTimers()
})

describe('時段客滿（R9）', () => {
  it('AC-210 同時段已有 18 位，再訂 2 位 → 201', async () => {
    fill('10:00', 8, 8, 2)
    expect((await post('10:00', 2)).status).toBe(201)
  })

  it('AC-211 同時段已有 18 位，再訂 3 位 → 409', async () => {
    fill('11:00', 8, 8, 2)
    const res = await post('11:00', 3)
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ message: '這個時段已客滿，請選其他時段' })
    // 被擋下的那筆沒有存進去：還剩 2 位可以訂
    expect((await post('11:00', 2)).status).toBe(201)
  })

  it('AC-212 同時段 20 位，取消其中 4 位後再訂 4 位 → 201', async () => {
    fill('12:00', 8, 8)
    const four = await (await post('12:00', 4)).json()
    expect((await post('12:00', 1)).status).toBe(409)

    const id = String(four.id)
    const cancelled = await cancel(
      new Request(`http://localhost/api/staff/reservations/${id}/cancel`, {
        method: 'POST',
        headers: { 'x-staff-pin': '2468' },
      }),
      { params: Promise.resolve({ id }) },
    )
    expect(cancelled.status).toBe(200)
    expect((await post('12:00', 4)).status).toBe(201)
  })
})

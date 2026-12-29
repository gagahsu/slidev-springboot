import { beforeAll, describe, expect, it } from 'vitest'
import { GET } from '@/app/api/staff/reservations/route'
import { POST } from '@/app/api/staff/reservations/[id]/cancel/route'
import { createReservation } from '@/lib/reservations'
import { todayInTaipei } from '@/lib/today'

const get = (query: string, pin?: string) =>
  GET(
    new Request(`http://localhost/api/staff/reservations${query}`, {
      headers: pin === undefined ? {} : { 'x-staff-pin': pin },
    }),
  )

const book = (reserveDate: string, reserveTime: string, people: number) =>
  createReservation({ name: '王小明', phone: '0912345678', reserveDate, reserveTime, people, note: '靠窗' })

beforeAll(() => {
  book('2026-12-20', '18:30', 4)
  book('2026-12-20', '10:00', 2)
  book('2026-12-20', '18:30', 3)
  book('2026-12-21', '12:00', 5)
})

describe('GET /api/staff/reservations', () => {
  it.each([undefined, '', '1111'])('AC-201 密碼 %j → 401', async (pin) => {
    const res = await get('?date=2026-12-20', pin)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ message: '店長密碼不正確' })
  })

  it('AC-203 依時段、再依編號排序，只列那一天', async () => {
    const res = await get('?date=2026-12-20', '2468')
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.date).toBe('2026-12-20')
    expect(body.totalPeople).toBe(9)
    expect(body.reservations.map((r: { id: number }) => r.id)).toEqual([2, 1, 3])
    expect(body.reservations[1]).toEqual({
      id: 1,
      name: '王小明',
      phone: '0912****78',
      reserveTime: '18:30',
      people: 4,
      note: '靠窗',
      status: 'BOOKED',
    })
  })

  it('AC-204 手機遮住中間四碼，回應裡沒有完整號碼', async () => {
    const body = await (await get('?date=2026-12-20', '2468')).text()
    expect(body).toContain('0912****78')
    expect(body).not.toContain('0912345678')
  })

  it.each(['2026/12/20', '2026-02-30', ''])('AC-205 date=%j → 400', async (date) => {
    const res = await get(`?date=${date}`, '2468')
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ message: '日期格式不正確' })
  })

  it('沒給 date 就是台灣時間的今天（R5）', async () => {
    const res = await get('', '2468')
    expect((await res.json()).date).toBe(todayInTaipei())
  })
})

const cancel = (id: string, pin?: string) =>
  POST(
    new Request(`http://localhost/api/staff/reservations/${id}/cancel`, {
      method: 'POST',
      headers: pin === undefined ? {} : { 'x-staff-pin': pin },
    }),
    { params: Promise.resolve({ id }) },
  )

const list = async () => (await get('?date=2026-12-20', '2468')).json()

describe('POST /api/staff/reservations/{id}/cancel', () => {
  it.each([undefined, '', '1111'])('AC-201 取消時密碼 %j → 401，不會取消', async (pin) => {
    const res = await cancel('1', pin)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ message: '店長密碼不正確' })
    expect((await list()).totalPeople).toBe(9)
  })

  it('AC-206 取消編號 1 → 200 CANCELLED，列表還看得到', async () => {
    const res = await cancel('1', '2468')
    expect(res.status).toBe(200)
    const cancelled = {
      id: 1,
      name: '王小明',
      phone: '0912****78',
      reserveTime: '18:30',
      people: 4,
      note: '靠窗',
      status: 'CANCELLED',
    }
    expect(await res.json()).toEqual(cancelled)
    expect((await list()).reservations).toContainEqual(cancelled)
  })

  it.each(['999', 'abc', '2.0'])('AC-207 取消編號 %s → 404', async (id) => {
    const res = await cancel(id, '2468')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ message: '找不到這筆訂位' })
  })

  it('AC-208 同一筆取消兩次 → 第二次 409', async () => {
    expect((await cancel('3', '2468')).status).toBe(200)
    const res = await cancel('3', '2468')
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ message: '這筆訂位已經取消' })
  })

  it('AC-209 totalPeople 不算已取消的', async () => {
    const body = await list()
    expect(body.reservations).toHaveLength(3)
    expect(body.totalPeople).toBe(2)
  })
})

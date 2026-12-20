import { validateReservation } from '@/lib/reservation-rules'
import { createReservation } from '@/lib/reservations'
import { todayInTaipei } from '@/lib/today'

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ message: '資料格式不正確', fields: {} }, { status: 400 })
  }
  if (typeof body !== 'object' || body === null) {
    return Response.json({ message: '資料格式不正確', fields: {} }, { status: 400 })
  }

  const check = validateReservation(body, todayInTaipei())
  if (!check.ok) {
    return Response.json({ message: '資料格式不正確', fields: check.fields }, { status: 400 })
  }
  return Response.json(createReservation(check.value), { status: 201 })
}

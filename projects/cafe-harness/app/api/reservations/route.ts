import { validateReservation } from '@/lib/reservation-rules'
import { createReservation } from '@/lib/reservations'
import { STAFF_ERRORS } from '@/lib/staff-rules'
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
  const saved = createReservation(check.value)
  if (saved === 'full') return Response.json({ message: STAFF_ERRORS.full }, { status: 409 })
  return Response.json(saved, { status: 201 })
}

import { listReservationsByDate } from '@/lib/reservations'
import { checkPin, isRealDate, STAFF_ERRORS } from '@/lib/staff-rules'
import { todayInTaipei } from '@/lib/today'

export function GET(request: Request) {
  if (!checkPin(request.headers.get('x-staff-pin'), process.env.STAFF_PIN)) {
    return Response.json({ message: STAFF_ERRORS.pin }, { status: 401 })
  }
  const date = new URL(request.url).searchParams.get('date') ?? todayInTaipei()
  if (!isRealDate(date)) {
    return Response.json({ message: STAFF_ERRORS.date }, { status: 400 })
  }
  return Response.json(listReservationsByDate(date))
}

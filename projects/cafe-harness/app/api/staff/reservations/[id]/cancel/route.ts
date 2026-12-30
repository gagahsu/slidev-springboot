import { cancelReservation } from '@/lib/reservations'
import { checkPin, STAFF_ERRORS } from '@/lib/staff-rules'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!checkPin(request.headers.get('x-staff-pin'), process.env.STAFF_PIN)) {
    return Response.json({ message: STAFF_ERRORS.pin }, { status: 401 })
  }
  const { id } = await params
  // 編號只會是正整數；Number() 會把 '2.0'、'0x2' 也當成 2，所以先擋掉
  const result = /^\d+$/.test(id) ? cancelReservation(Number(id)) : 'notFound'
  if (result === 'notFound') {
    return Response.json({ message: STAFF_ERRORS.notFound }, { status: 404 })
  }
  if (result === 'alreadyCancelled') {
    return Response.json({ message: STAFF_ERRORS.alreadyCancelled }, { status: 409 })
  }
  return Response.json(result)
}

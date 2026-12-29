import { describe, expect, it } from 'vitest'
import { GET } from '@/app/api/staff/reservations/route'
import { pinHeaders } from '@/lib/pin-headers'
import { STAFF_ERRORS } from '@/lib/staff-rules'

describe('畫面送出的密碼標頭', () => {
  const get = (pin: string) =>
    GET(new Request('http://test/api/staff/reservations?date=2026-12-20', { headers: pinHeaders(pin) }))

  it('正確的密碼可以查詢', async () => {
    expect((await get('2468')).status).toBe(200)
  })

  it.each(['密碼', '２４６８', '2468\u3000', '24\n68'])('放不進標頭的密碼 %j：API 回店長密碼不正確', async (pin) => {
    const res = await get(pin)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ message: STAFF_ERRORS.pin })
  })
})

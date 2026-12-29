import StaffReservations from '../components/StaffReservations'
import { todayInTaipei } from '@/lib/today'

// 「今天」要在每次開頁面時算，不能在建置時固定下來
export const dynamic = 'force-dynamic'

export default function StaffPage() {
  return (
    <main>
      <header className="hero">
        <h1>轉角咖啡</h1>
        <p>店長看訂位</p>
      </header>
      <StaffReservations today={todayInTaipei()} />
    </main>
  )
}

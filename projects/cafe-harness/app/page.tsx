import Menu from './components/Menu'
import ReservationForm from './components/ReservationForm'

// 菜單每次都從資料庫讀，不在建置時固定下來
export const dynamic = 'force-dynamic'

export default function Home() {
  return (
    <main>
      <header className="hero">
        <h1>轉角咖啡</h1>
        <p>巷口的小咖啡店，線上就能訂位</p>
      </header>
      <Menu />
      <ReservationForm />
    </main>
  )
}

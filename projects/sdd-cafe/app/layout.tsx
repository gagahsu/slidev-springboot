import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '轉角咖啡',
  description: '巷口的小咖啡店：看菜單、線上訂位',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  )
}

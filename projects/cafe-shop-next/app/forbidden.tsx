// forbidden() 的畫面（001 R8、AC-06）：403 頁面顯示「沒有權限」。
import Link from 'next/link';

export default function Forbidden() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">沒有權限</h1>
      <p className="mt-4">
        <Link href="/" className="underline">
          回首頁
        </Link>
      </p>
    </main>
  );
}

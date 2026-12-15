// 頁首（001 R4、R9；plan §3.6）：沒登入顯示「登入」「註冊」；登入後顯示姓名與「登出」按鈕。
// 誰在登入要讀 cookies()，是請求時才知道的資料：cacheComponents 底下只有 <AccountNav> 包在 <Suspense> 裡，
// 店名、商品連結留在靜態外殼，002 的頁面照樣可以預先產生
// （node_modules/next/dist/docs/app/guides/authentication-with-cache-components.md「Step 2」）。
// <header> 本身在 Suspense 外面，畫面上任何時候都只有一個頁首。
import Link from 'next/link';
import { Suspense } from 'react';
import { logoutAction } from '@/app/actions/auth';
import { getSession } from '@/lib/auth';

export function SiteHeader() {
  return (
    <header className="border-b border-black/10 dark:border-white/15">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <nav className="flex items-center gap-4">
          <Link href="/" className="font-semibold">
            轉角咖啡
          </Link>
          <Link href="/products">商品</Link>
        </nav>
        <Suspense fallback={null}>
          <AccountNav />
        </Suspense>
      </div>
    </header>
  );
}

async function AccountNav() {
  const user = await getSession();

  if (!user) {
    return (
      <nav className="flex items-center gap-4 text-sm">
        <Link href="/login">登入</Link>
        <Link href="/register">註冊</Link>
      </nav>
    );
  }

  return (
    <div className="flex items-center gap-4 text-sm">
      <span>{user.name}</span>
      <form action={logoutAction}>
        <button type="submit" className="underline">
          登出
        </button>
      </form>
    </div>
  );
}

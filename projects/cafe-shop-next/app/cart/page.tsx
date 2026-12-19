// 購物車頁 /cart（003 R5、R8～R11；plan §2、§3.2）。
// Server Component：誰在登入要讀 cookies()，是請求時才知道的資料，放在 <Suspense> 裡；標題留在靜態外殼
// （node_modules/next/dist/docs/app/guides/authentication-with-cache-components.md）。
// - 會員：呼叫 getCart(user.id)（不打自己的 API、不直接用 Prisma，constitution §2），交給 <CartView mode="member">。
// - 訪客：購物車在瀏覽器的 localStorage，交給 <CartView mode="guest">，由 client 讀。
// getSession() 先 await connection()，之後的 Prisma 查詢只在真正的請求時執行。
// - 結帳開關（005 R15、004 R14；005 plan §3.6）：checkoutOpenAtRequest() 在請求時讀環境變數，
//   關閉時 CartView 不顯示「前往結帳」、改顯示「線上購物即將開放」。改數量、刪除照常。
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CartView } from '@/components/cart/CartView';
import { getSession } from '@/lib/auth';
import { checkoutOpenAtRequest } from '@/lib/ecpay/checkout-gate';
import { getCart } from '@/lib/services/cart';

export const metadata: Metadata = { title: '購物車' };

export default function CartPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold">購物車</h1>
      <Suspense fallback={<p className="text-zinc-500">載入中…</p>}>
        <CartContent />
      </Suspense>
    </main>
  );
}

async function CartContent() {
  const [user, checkoutOpen] = await Promise.all([getSession(), checkoutOpenAtRequest()]);
  if (!user) return <CartView mode="guest" checkoutOpen={checkoutOpen} />;
  const cart = await getCart(user.id);
  return <CartView mode="member" initialCart={cart} checkoutOpen={checkoutOpen} />;
}

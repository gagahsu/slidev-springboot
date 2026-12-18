// 結帳頁 /checkout（004 R1、R2、R12；AC-02、AC-12、AC-17；plan §3.5、§3.8）。
// Server Component：誰在登入要讀 cookies()，是請求時才知道的資料，放在 <Suspense> 裡；標題留在靜態外殼
// （node_modules/next/dist/docs/app/guides/authentication-with-cache-components.md）。
// - 購物車：呼叫 getCart(user.id)（資料庫的購物車，跟購物車頁同一份），顯示頁面當下的價格；
//   下單用按下「前往付款」那一刻的價格（R2），不另外比對。
// - 收件資料：姓名、手機帶入會員資料（getCheckoutProfile，只回姓名、手機），地址空白（R12、AC-17）。
// - 沒登入：轉到登入頁，登入後回到這裡（001 R11 的 next）。
// - 結帳開關（005 R15、004 R14；005 plan §3.6）：還沒確定接上綠界正式環境的正式網站只顯示「線上購物即將開放」。
//   checkoutOpenAtRequest() 先 await connection() 才讀環境變數，在 <Suspense> 裡、不會在 build 時固定。
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { CheckoutForm } from '@/components/orders/CheckoutForm';
import { money } from '@/components/orders/format';
import { getSession } from '@/lib/auth';
import { cartItemIssue } from '@/lib/cart/rules';
import { checkoutOpenAtRequest } from '@/lib/ecpay/checkout-gate';
import { PAYMENT_MESSAGES } from '@/lib/ecpay/messages';
import { getCheckoutProfile } from '@/lib/services/auth';
import { getCart } from '@/lib/services/cart';
import type { Cart } from '@/lib/types';

export const metadata: Metadata = { title: '結帳' };

export default function CheckoutPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold">結帳</h1>
      <Suspense fallback={<p className="text-zinc-500">載入中…</p>}>
        <CheckoutContent />
      </Suspense>
    </main>
  );
}

async function CheckoutContent() {
  // 005 R15、004 R14：結帳關閉時只顯示這句（不讀購物車、不要求登入；下單的 API 另外會回 503）
  if (!(await checkoutOpenAtRequest())) {
    return (
      <p data-testid="checkout-closed" className="font-medium text-amber-700 dark:text-amber-400">
        {PAYMENT_MESSAGES.checkoutClosed}
      </p>
    );
  }
  const user = await getSession();
  if (!user) redirect('/login?next=/checkout');
  const [cart, profile] = await Promise.all([getCart(user.id), getCheckoutProfile(user.id)]);
  if (!profile) redirect('/login?next=/checkout');

  if (cart.items.length === 0) {
    return (
      <p className="text-zinc-500">
        購物車是空的。
        <Link href="/products" className="underline">
          去逛逛商品
        </Link>
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <CartSummary cart={cart} />
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">收件資料</h2>
        <CheckoutForm defaultName={profile.name} defaultPhone={profile.phone ?? ''} />
      </section>
    </div>
  );
}

function CartSummary({ cart }: { cart: Cart }) {
  const blocked = cart.items.some((item) => cartItemIssue(item) !== null);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">購買明細</h2>
      <ul className="flex flex-col divide-y divide-black/10 text-sm dark:divide-white/15">
        {cart.items.map((item) => {
          const issue = cartItemIssue(item);
          return (
            <li key={item.variantId} className="flex flex-wrap justify-between gap-2 py-2">
              <span>
                {item.productName} {item.variantName} × {item.quantity}
                {issue && <span className="ml-2 text-amber-700 dark:text-amber-400">{issue}</span>}
              </span>
              <span className={item.available ? '' : 'text-zinc-400 line-through'}>{money(item.subtotal)}</span>
            </li>
          );
        })}
      </ul>
      <dl className="ml-auto grid w-full max-w-xs grid-cols-2 gap-y-1 text-sm">
        <dt>小計</dt>
        <dd className="text-right">{money(cart.itemsAmount)}</dd>
        <dt>運費</dt>
        <dd className="text-right">{money(cart.shippingFee)}</dd>
        <dt className="font-semibold">總額</dt>
        <dd className="text-right font-semibold">{money(cart.totalAmount)}</dd>
      </dl>
      {blocked && (
        <p role="note" className="text-sm text-amber-700 dark:text-amber-400">
          購物車裡有不能購買的商品，請先
          <Link href="/cart" className="underline">
            回購物車
          </Link>
          處理。
        </p>
      )}
    </section>
  );
}

'use client';
// 共用的購物車畫面（003 plan §3.2）：訪客、會員都交給這裡，畫面只認 CartStore（Cart + 改數量／刪除）。
// - 明細：不能買的行（R11、AC-19）標原因、小計畫成灰色、不算金額；已下架的行數量不能改、只能刪除（R4）。
// - 金額：小計／運費／總額／「再買 X 免運」（R5）、「到店自取不用運費」（R12）；訪客在金額下方顯示估算提示（AC-15）。
// - 改數量的錯誤訊息直接顯示規則或 API 給的 message（R9：訊息跟伺服器一樣）。
// - 會員收到 401：顯示「請先登入」和登入連結（帶 next = 目前頁面；plan §6 Q10）。
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { CART_MESSAGES, cartItemIssue } from '@/lib/cart/rules';
import { PAYMENT_MESSAGES } from '@/lib/ecpay/messages';
import { COMMON_MESSAGES } from '@/lib/messages';
import type { Cart, CartItem } from '@/lib/types';
import { useGuestCart, useMemberCart, type CartStore } from './useCartStore';

/** checkoutOpen：結帳開關（005 R15、004 R14），由 Server Component 在請求時讀環境變數後傳進來 */
type Props = ({ mode: 'guest' } | { mode: 'member'; initialCart: Cart }) & { checkoutOpen: boolean };

export function CartView(props: Props) {
  return props.mode === 'member' ? (
    <MemberCart initialCart={props.initialCart} checkoutOpen={props.checkoutOpen} />
  ) : (
    <GuestCart checkoutOpen={props.checkoutOpen} />
  );
}

function GuestCart({ checkoutOpen }: { checkoutOpen: boolean }) {
  return <CartBody store={useGuestCart()} checkoutOpen={checkoutOpen} />;
}

function MemberCart({ initialCart, checkoutOpen }: { initialCart: Cart; checkoutOpen: boolean }) {
  return <CartBody store={useMemberCart(initialCart)} checkoutOpen={checkoutOpen} />;
}

const money = (n: number) => `NT$ ${n.toLocaleString('zh-TW')}`;

function CartBody({ store, checkoutOpen }: { store: CartStore; checkoutOpen: boolean }) {
  const { cart } = store;

  return (
    <div className="flex flex-col gap-6">
      {store.needLogin && <NeedLogin />}
      {cart.items.length === 0 ? (
        <p className="text-zinc-500">
          購物車是空的。
          <Link href="/products" className="underline">
            去逛逛商品
          </Link>
        </p>
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-black/10 dark:divide-white/15">
            {cart.items.map((item) => (
              // 數量變了就換一個 key：輸入框回到新的數量、舊的錯誤訊息清掉
              <CartLine key={`${item.variantId}:${item.quantity}`} item={item} store={store} />
            ))}
          </ul>
          <Totals cart={cart} />
          {/* 005 R15、004 R14：結帳關閉時不顯示「前往結帳」，改顯示同一句（訪客、會員都顯示） */}
          {!checkoutOpen && (
            <p data-testid="checkout-closed" className="ml-auto text-right font-medium text-amber-700 dark:text-amber-400">
              {PAYMENT_MESSAGES.checkoutClosed}
            </p>
          )}
          {checkoutOpen && store.mode === 'member' && <CheckoutLink cart={cart} />}
          {store.mode === 'guest' && (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{CART_MESSAGES.guestEstimate}</p>
          )}
        </>
      )}
    </div>
  );
}

function NeedLogin() {
  const pathname = usePathname();
  return (
    <div role="alert" className="rounded border border-amber-400 bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950">
      {COMMON_MESSAGES.unauthorized}{' '}
      <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="underline">
        登入
      </Link>
    </div>
  );
}

function CartLine({ item, store }: { item: CartItem; store: CartStore }) {
  const [draft, setDraft] = useState(String(item.quantity));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const issue = cartItemIssue(item);
  const offShelf = issue === CART_MESSAGES.offShelf;

  async function update(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    // 空白 → 0（數量至少 1）；不是數字 → NaN（資料格式不正確）：交給規則或 API 判斷，訊息才會一致
    const err = await store.setQuantity(item.variantId, draft.trim() === '' ? 0 : Number(draft));
    setPending(false);
    if (err) {
      // 數量不變（AC-14、AC-16）：輸入框回到原本的數量；401 由上方的「請先登入」處理
      setDraft(String(item.quantity));
      setError(err.status === 401 ? null : err.message);
    }
  }

  async function remove() {
    setPending(true);
    const err = await store.remove(item.variantId);
    setPending(false);
    if (err) setError(err.status === 401 ? null : err.message);
  }

  return (
    <li data-testid="cart-line" className="flex flex-wrap items-start gap-4 py-4">
      <div className="min-w-48 flex-1">
        <Link href={`/products/${item.productId}`} className="font-medium hover:underline">
          {item.productName}
        </Link>
        <div className="text-sm text-zinc-500">{item.variantName}</div>
        <div className="text-sm">{money(item.price)}</div>
        {issue && (
          <p data-testid="line-issue" className="mt-1 text-sm font-medium text-amber-700 dark:text-amber-400">
            {issue}
          </p>
        )}
      </div>

      <form onSubmit={update} noValidate className="flex items-center gap-2">
        <label className="flex items-center gap-2 text-sm">
          數量
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={offShelf || pending}
            className="w-16 rounded border border-black/20 px-2 py-1 disabled:opacity-50 dark:border-white/25 dark:bg-transparent"
          />
        </label>
        <button
          type="submit"
          disabled={offShelf || pending}
          className="rounded border border-black/20 px-2 py-1 text-sm disabled:opacity-50 dark:border-white/25"
        >
          更新
        </button>
      </form>

      <div className={`w-28 text-right ${item.available ? '' : 'text-zinc-400 line-through'}`} data-testid="line-subtotal">
        {money(item.subtotal)}
      </div>

      <button type="button" onClick={remove} disabled={pending} className="text-sm underline disabled:opacity-50">
        刪除
      </button>

      {error && (
        <p role="alert" className="basis-full text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </li>
  );
}

/** 不能結帳時的提示（004 plan §3.5「停用並提示先處理」；規格沒有指定文字，畫面自己的） */
const CHECKOUT_BLOCKED_MESSAGE = '購物車裡有不能購買的商品，請先修改數量或刪除，才能結帳。';

/**
 * 會員的「前往結帳」（004 plan §3.5）：有不能買的行（下架、規格已刪除、庫存不足）時停用並提示先處理。
 * 就算繞過畫面直接打 API，createOrder 也會擋，所以這裡只是讓客人先知道。
 */
function CheckoutLink({ cart }: { cart: Cart }) {
  const blocked = cart.items.some((item) => cartItemIssue(item) !== null);
  const className = 'rounded bg-zinc-900 px-4 py-2 text-center font-medium text-white dark:bg-zinc-100 dark:text-zinc-900';
  return (
    <div className="ml-auto flex w-full max-w-xs flex-col gap-2">
      {blocked ? (
        <>
          <button type="button" disabled className={`${className} opacity-50`}>
            前往結帳
          </button>
          <p data-testid="checkout-blocked" className="text-sm text-amber-700 dark:text-amber-400">
            {CHECKOUT_BLOCKED_MESSAGE}
          </p>
        </>
      ) : (
        <Link href="/checkout" className={className}>
          前往結帳
        </Link>
      )}
    </div>
  );
}

function Totals({ cart }: { cart: Cart }) {
  return (
    <div data-testid="cart-totals" className="ml-auto flex w-full max-w-xs flex-col gap-1 text-sm">
      <dl className="grid grid-cols-2 gap-y-1">
        <dt>小計</dt>
        <dd data-testid="items-amount" className="text-right">
          {money(cart.itemsAmount)}
        </dd>
        <dt>運費</dt>
        <dd data-testid="shipping-fee" className="text-right">
          {money(cart.shippingFee)}
        </dd>
        <dt className="font-semibold">總額</dt>
        <dd data-testid="total-amount" className="text-right font-semibold">
          {money(cart.totalAmount)}
        </dd>
      </dl>
      {cart.freeShippingGap > 0 && (
        <p data-testid="free-shipping-gap" className="text-right text-amber-700 dark:text-amber-400">
          再買 {money(cart.freeShippingGap)} 就免運
        </p>
      )}
      {/* R12（v1.5）：有可購買的行才顯示（訪客的行都是 available），已經免運也照樣顯示 */}
      {cart.items.some((item) => item.available) && (
        <p data-testid="pickup-hint" className="text-right text-zinc-600 dark:text-zinc-400">
          {CART_MESSAGES.pickupNoShipping}
        </p>
      )}
    </div>
  );
}

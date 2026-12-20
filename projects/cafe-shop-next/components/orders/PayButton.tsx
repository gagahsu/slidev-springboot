'use client';
// 訂單明細頁、付款結果頁的「前往付款」（005 R10、R11、R12；AC-18、AC-22；plan §2、§3.3、§3.4）。
// 呼叫的頁面負責判斷要不要畫：訂單待付款、而且結帳開放（R15、plan §3.6）。
// 按下去 → startPayment：成功整頁離開到綠界，按鈕保持停用（避免轉頁前又按一次多建一筆付款）；
// 失敗會轉回明細頁並帶訊息（PaymentNotice 顯示）。
// 下方的 LINE 提示是 R12：不偵測 App，一律顯示。
import { useEffect, useState } from 'react';
import { PAYMENT_MESSAGES } from '@/lib/ecpay/messages';
import { paymentErrorKey, startPayment } from './start-payment';

export function PayButton({ orderNo }: { orderNo: string }) {
  const [pending, setPending] = useState(false);

  async function pay() {
    if (pending) return;
    setPending(true);
    await startPayment(orderNo);
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={pay}
        disabled={pending}
        className="self-start rounded bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
      >
        前往付款
      </button>
      <InAppBrowserHint />
    </div>
  );
}

/** R12、AC-22：「前往付款」下方的一行小字（結帳頁的 CheckoutForm 也用） */
export function InAppBrowserHint() {
  return <p className="text-xs text-zinc-500">{PAYMENT_MESSAGES.inAppBrowserHint}</p>;
}

/**
 * 顯示 startPayment 失敗時帶過來的訊息（例如 409 這張訂單已經付款），顯示一次就從 sessionStorage 刪掉。
 * 不管訂單現在是什麼狀態都要畫（逾時被取消的訂單沒有「前往付款」，但要讓客人知道為什麼）。
 */
export function PaymentNotice({ orderNo }: { orderNo: string }) {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const key = paymentErrorKey(orderNo);
      const saved = sessionStorage.getItem(key);
      if (saved) {
        sessionStorage.removeItem(key);
        // sessionStorage 只在瀏覽器讀得到，只能在 effect 裡讀，讀到再顯示
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMessage(saved);
      }
    } catch {
      // 存取不到 sessionStorage：不顯示
    }
  }, [orderNo]);

  if (!message) return null;
  return (
    <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
      {message}
    </p>
  );
}

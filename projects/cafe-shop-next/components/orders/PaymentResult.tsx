'use client';
// 付款結果頁的內容（005 R11、AC-18；plan §3.4 的表）。
// 一開始用 Server Component 讀好的訂單；「確認中」時每 3 秒 GET /api/orders/{orderNo} 重讀，最多 10 次（30 秒）。
// 綠界的通知（notify）和客人瀏覽器回來（result）誰先到不一定，所以「確認中」是常態，不是錯誤。
// 付款結果只看自己後端的訂單狀態和最新一筆付款狀態（lastPaymentStatus），不看綠界帶回來的任何欄位。
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PAYMENT_MESSAGES } from '@/lib/ecpay/messages';
import type { AppResponse, OrderDetail } from '@/lib/types';
import { PayButton } from './PayButton';
import { orderHref } from './start-payment';

export const POLL_INTERVAL_MS = 3_000;
export const POLL_MAX_TIMES = 10;

type OrderView = Pick<OrderDetail, 'orderNo' | 'status' | 'statusLabel' | 'lastPaymentStatus'>;
type Outcome = 'paid' | 'failed' | 'pending' | 'cancelled';

/** plan §3.4 的表 */
export function paymentOutcome(order: Pick<OrderView, 'status' | 'lastPaymentStatus'>): Outcome {
  switch (order.status) {
    case 'PAID':
    case 'SHIPPED':
    case 'COMPLETED':
      return 'paid';
    case 'CANCELLED':
      return 'cancelled';
    case 'PENDING_PAYMENT':
      return order.lastPaymentStatus === 'FAILED' ? 'failed' : 'pending';
  }
}

export function PaymentResult({ initial, canPay }: { initial: OrderView; canPay: boolean }) {
  const [order, setOrder] = useState<OrderView>(initial);
  const [polls, setPolls] = useState(0);
  const outcome = paymentOutcome(order);
  const polling = outcome === 'pending' && polls < POLL_MAX_TIMES;

  useEffect(() => {
    if (!polling) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      let next: OrderView | null = null;
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(order.orderNo)}`, {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        const json = (await res.json().catch(() => null)) as AppResponse<OrderDetail> | null;
        if (res.ok && json?.data) next = json.data;
      } catch {
        // 網路錯誤：這次不算數，照樣計次，下一次再讀
      }
      if (cancelled) return;
      if (next) setOrder(next);
      setPolls((n) => n + 1);
    }, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [polling, polls, order.orderNo]);

  return (
    <section className="flex flex-col gap-4" data-testid="payment-result" data-outcome={outcome}>
      {outcome === 'paid' && <p className="text-xl font-semibold text-green-700 dark:text-green-400">{PAYMENT_MESSAGES.resultPaid}</p>}
      {outcome === 'failed' && (
        <>
          <p className="text-xl font-semibold text-red-700 dark:text-red-400">{PAYMENT_MESSAGES.resultFailed}</p>
          {canPay && <PayButton orderNo={order.orderNo} />}
        </>
      )}
      {outcome === 'pending' && (
        <p role="status" className="text-lg font-medium text-amber-700 dark:text-amber-400">
          {polling ? PAYMENT_MESSAGES.resultPending : PAYMENT_MESSAGES.resultTimeout}
        </p>
      )}
      {outcome === 'cancelled' && <p className="text-xl font-semibold">{order.statusLabel}</p>}
      <Link href={orderHref(order.orderNo)} className="text-sm underline">
        查看訂單 {order.orderNo}
      </Link>
    </section>
  );
}

// 訂單明細頁 /orders/[orderNo]（004 R3、R7、R9、R13；AC-02、AC-07、AC-16、AC-18；plan §3.7）。
// Server Component 直接呼叫 getOrder(user.id, orderNo)（不打自己的 API、不直接用 Prisma，constitution §2）。
// cacheComponents：params 和 cookies() 都是請求時才知道的資料，在 <Suspense> 裡讀
// （docs: app/api-reference/file-conventions/dynamic-routes.md、app/guides/authentication-with-cache-components.md）。
// - 別人的、不存在的、格式不對的 → getOrder 丟 BizError(404) → notFound()（R9，不透露存在）。
// - 待付款：顯示 `請在 HH:MM 前付款`（createdAt + 30 分鐘，台北時間；跟伺服器同一個 paymentDeadline）、
//   「前往付款」（005 T12，PayButton，下方有 LINE 提示 005 R12、AC-22）和「取消訂單」。其他狀態都不顯示（R13）。
//   結帳關閉時（005 R15、plan §3.6）不顯示「前往付款」，用 checkoutOpenAtRequest()（lib/ecpay/checkout-gate.ts）判斷。
// - PaymentNotice：startPayment 失敗轉回這一頁時帶的訊息（409、503…），不管狀態都畫。
// - 沒登入：轉到登入頁，登入後回到這張訂單（001 R11 的 next）。
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { CancelOrderButton } from '@/components/orders/CancelOrderButton';
import { displayTime, money } from '@/components/orders/format';
import { PayButton, PaymentNotice } from '@/components/orders/PayButton';
import { orderHref } from '@/components/orders/start-payment';
import { getSession } from '@/lib/auth';
import { checkoutOpenAtRequest } from '@/lib/ecpay/checkout-gate';
import { BizError } from '@/lib/http';
import { paymentDeadline } from '@/lib/orders/status';
import { fromTaipeiLocalIso } from '@/lib/orders/time';
import { getOrder } from '@/lib/services/orders';
import { orderNoParam } from '@/lib/validation/orders';
import type { OrderDetail } from '@/lib/types';

export const metadata: Metadata = { title: '訂單明細' };

export default function OrderDetailPage({ params }: PageProps<'/orders/[orderNo]'>) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <Link href="/orders" className="text-sm text-zinc-500 hover:underline">
        ← 我的訂單
      </Link>
      <Suspense fallback={<p className="text-zinc-500">載入中…</p>}>
        <OrderContent params={params} />
      </Suspense>
    </main>
  );
}

async function OrderContent({ params }: Pick<PageProps<'/orders/[orderNo]'>, 'params'>) {
  const { orderNo } = await params;
  const user = await getSession();
  if (!user) redirect(`/login?next=${encodeURIComponent(orderHref(orderNo))}`);
  const order = await loadOrder(user.id, orderNo);
  const pending = order.status === 'PENDING_PAYMENT';
  const canPay = pending && (await checkoutOpenAtRequest());

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">訂單 {order.orderNo}</h1>
        <p className="text-sm text-zinc-500">下單時間 {displayTime(order.createdAt)}</p>
        <p>
          狀態：
          <span data-testid="order-status" className="font-semibold">
            {order.statusLabel}
          </span>
        </p>
        {pending && (
          <p data-testid="payment-deadline" className="font-medium text-amber-700 dark:text-amber-400">
            請在 {paymentDeadline(fromTaipeiLocalIso(order.createdAt))} 前付款
          </p>
        )}
        {order.status === 'CANCELLED' && order.cancelReason && (
          <p className="text-sm text-zinc-500">取消原因：{order.cancelReason}</p>
        )}
      </header>

      <PaymentNotice orderNo={order.orderNo} />
      {canPay && <PayButton orderNo={order.orderNo} />}

      <Items order={order} />
      <Receiver order={order} />

      {pending && <CancelOrderButton orderNo={order.orderNo} />}
    </article>
  );
}

/** 用 orderNo + 自己的 id 查；格式不對、找不到、不是自己的都 404（R9） */
async function loadOrder(userId: number, orderNo: string): Promise<OrderDetail> {
  if (!orderNoParam.safeParse(orderNo).success) notFound();
  try {
    return await getOrder(userId, orderNo);
  } catch (e) {
    if (e instanceof BizError && e.status === 404) notFound();
    throw e;
  }
}

function Items({ order }: { order: OrderDetail }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">購買明細</h2>
      <ul className="flex flex-col divide-y divide-black/10 text-sm dark:divide-white/15">
        {order.items.map((item) => (
          <li key={item.variantId} data-testid="order-line" className="flex flex-wrap justify-between gap-2 py-2">
            <span>
              {item.productName} {item.variantName}（{money(item.unitPrice)} × {item.quantity}）
            </span>
            <span>{money(item.subtotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="ml-auto grid w-full max-w-xs grid-cols-2 gap-y-1 text-sm">
        <dt>小計</dt>
        <dd data-testid="items-amount" className="text-right">
          {money(order.itemsAmount)}
        </dd>
        <dt>運費</dt>
        <dd data-testid="shipping-fee" className="text-right">
          {money(order.shippingFee)}
        </dd>
        <dt className="font-semibold">總額</dt>
        <dd data-testid="total-amount" className="text-right font-semibold">
          {money(order.totalAmount)}
        </dd>
      </dl>
    </section>
  );
}

function Receiver({ order }: { order: OrderDetail }) {
  return (
    <section className="flex flex-col gap-2 text-sm">
      <h2 className="text-lg font-semibold">收件資料</h2>
      <dl className="grid grid-cols-[6rem_1fr] gap-y-1">
        <dt className="text-zinc-500">收件人</dt>
        <dd>{order.receiverName}</dd>
        <dt className="text-zinc-500">手機</dt>
        <dd>{order.receiverPhone}</dd>
        <dt className="text-zinc-500">地址</dt>
        <dd>{order.receiverAddress}</dd>
        {order.note && (
          <>
            <dt className="text-zinc-500">備註</dt>
            <dd className="whitespace-pre-wrap">{order.note}</dd>
          </>
        )}
      </dl>
    </section>
  );
}

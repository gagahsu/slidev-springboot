// 我的訂單 /orders（004 R9、R11；AC-16；plan §3.7）。
// Server Component 呼叫 listOrders(user.id)：只有自己的、新的在前、一次全部列出（規格 §3 不分頁）。
// 件數 = 數量加總（R11）；狀態顯示中文（AC-16）。
// 誰在登入要讀 cookies()，放在 <Suspense> 裡（docs: app/guides/authentication-with-cache-components.md）。
// 沒登入：轉到登入頁，登入後回到這裡（001 R11 的 next）。
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { displayTime, money } from '@/components/orders/format';
import { orderHref } from '@/components/orders/start-payment';
import { getSession } from '@/lib/auth';
import { listOrders } from '@/lib/services/orders';

export const metadata: Metadata = { title: '我的訂單' };

export default function OrdersPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold">我的訂單</h1>
      <Suspense fallback={<p className="text-zinc-500">載入中…</p>}>
        <OrderList />
      </Suspense>
    </main>
  );
}

async function OrderList() {
  const user = await getSession();
  if (!user) redirect('/login?next=/orders');
  const orders = await listOrders(user.id);

  if (orders.length === 0) {
    return (
      <p className="text-zinc-500">
        還沒有訂單。
        <Link href="/products" className="underline">
          去逛逛商品
        </Link>
      </p>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-black/10 dark:divide-white/15">
      {orders.map((order) => (
        <li key={order.orderNo} data-testid="order-row" className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3 text-sm">
          <Link href={orderHref(order.orderNo)} className="font-medium underline">
            {order.orderNo}
          </Link>
          <span className="text-zinc-500">{displayTime(order.createdAt)}</span>
          <span>{order.itemCount} 件</span>
          <span>{money(order.totalAmount)}</span>
          <span data-testid="order-status" className="ml-auto font-semibold">
            {order.statusLabel}
          </span>
        </li>
      ))}
    </ul>
  );
}

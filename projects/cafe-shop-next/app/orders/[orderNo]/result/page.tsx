// 付款結果頁 /orders/[orderNo]/result（005 R11、AC-18；plan §3.4）。
// 綠界讓客人的瀏覽器 POST 到 /api/payments/ecpay/result → 驗過檢查碼後 302 到這裡（AC-17）。這一頁不改任何資料。
// Server Component 用 getOrder(user.id, orderNo) 讀（不是自己的、不存在、格式不對 → 404，004 R9），
// 交給 client 元件 PaymentResult 顯示，「確認中」時由它重讀。
// cacheComponents：params、cookies() 和 checkoutOpenAtRequest() 都是請求時才知道的，在 <Suspense> 裡讀
// （docs: app/api-reference/file-conventions/dynamic-routes.md、app/guides/authentication-with-cache-components.md）。
// 「前往付款」只在結帳開放時給（005 R15、plan §3.6）。
// 沒登入：轉到登入頁，登入後回到這一頁（001 R11 的 next）。
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { PaymentResult } from '@/components/orders/PaymentResult';
import { getSession } from '@/lib/auth';
import { checkoutOpenAtRequest } from '@/lib/ecpay/checkout-gate';
import { BizError } from '@/lib/http';
import { getOrder } from '@/lib/services/orders';
import { orderNoParam } from '@/lib/validation/orders';
import type { OrderDetail } from '@/lib/types';

export const metadata: Metadata = { title: '付款結果' };

export default function PaymentResultPage({ params }: PageProps<'/orders/[orderNo]/result'>) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <Link href="/orders" className="text-sm text-zinc-500 hover:underline">
        ← 我的訂單
      </Link>
      <h1 className="text-2xl font-semibold">付款結果</h1>
      <Suspense fallback={<p className="text-zinc-500">載入中…</p>}>
        <ResultContent params={params} />
      </Suspense>
    </main>
  );
}

async function ResultContent({ params }: Pick<PageProps<'/orders/[orderNo]/result'>, 'params'>) {
  const { orderNo } = await params;
  const user = await getSession();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/orders/${encodeURIComponent(orderNo)}/result`)}`);
  const order = await loadOrder(user.id, orderNo);
  const canPay = order.status === 'PENDING_PAYMENT' && (await checkoutOpenAtRequest());
  const { status, statusLabel, lastPaymentStatus } = order;
  return <PaymentResult initial={{ orderNo: order.orderNo, status, statusLabel, lastPaymentStatus }} canPay={canPay} />;
}

/** 用 orderNo + 自己的 id 查；格式不對、找不到、不是自己的都 404（004 R9） */
async function loadOrder(userId: number, orderNo: string): Promise<OrderDetail> {
  if (!orderNoParam.safeParse(orderNo).success) notFound();
  try {
    return await getOrder(userId, orderNo);
  } catch (e) {
    if (e instanceof BizError && e.status === 404) notFound();
    throw e;
  }
}

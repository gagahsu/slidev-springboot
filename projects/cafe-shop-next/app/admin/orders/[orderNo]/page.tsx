// 後台：訂單明細（規格 006 R4、R4a、R5、R6、R9；plan §3.4、§3.8.1）。狀態、R6 的警告、明細、收件人、付款紀錄、出貨／改物流單號／完成／取消的按鈕。
// 每一筆付款紀錄都有「向綠界查詢」（R9，006 T11）：查詢結果、「照查詢結果更新」、紅字在 components/admin/PaymentQuery.tsx。
// 第一行 requireAdminPage()：沒登入轉 /login?next=/admin、USER 看 403（AC-07）；不靠 layout。
// instant = false：權限要在回應開始前決定，整頁在請求時算完；params 直接 await，不另外包 <Suspense>（plan §3.8.1）。
// 訂單編號格式不對、找不到 → notFound()。
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OrderActions } from '@/components/admin/OrderActions';
import { PaymentQuery } from '@/components/admin/PaymentQuery';
import { displayTime, money } from '@/components/orders/format';
import { requireAdminPage } from '@/lib/auth';
import { BizError } from '@/lib/http';
import { getAdminOrder } from '@/lib/services/admin-orders';
import type { AdminOrderDetail } from '@/lib/types';

export const instant = false;

const ORDER_NO_PATTERN = /^CS\d{12}$/;

async function loadOrder(orderNo: string): Promise<AdminOrderDetail> {
  if (!ORDER_NO_PATTERN.test(orderNo)) notFound();
  try {
    return await getAdminOrder(orderNo);
  } catch (e) {
    if (e instanceof BizError && e.status === 404) notFound();
    throw e;
  }
}

const time = (t: string | null) => (t ? displayTime(t) : '—');

export default async function AdminOrderDetailPage({ params }: PageProps<'/admin/orders/[orderNo]'>) {
  await requireAdminPage();
  const { orderNo } = await params;
  const order = await loadOrder(orderNo);
  const pickup = order.fulfillmentMethod === 'PICKUP';
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <Link href="/admin/orders" className="text-sm text-zinc-500 hover:underline">
        ← 回訂單列表
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">訂單 {order.orderNo}</h1>
        <p>
          狀態：
          <span data-testid="admin-order-status" className="font-semibold">
            {order.statusLabel}
          </span>
        </p>
        {order.status === 'CANCELLED' && order.cancelReason && <p className="text-sm text-zinc-500">取消原因：{order.cancelReason}</p>}
      </header>

      {order.warnings.length > 0 && (
        <ul role="alert" data-testid="admin-order-warnings" className="flex flex-col gap-1 rounded border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          {order.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-zinc-500">下單時間</dt>
        <dd>{time(order.createdAt)}</dd>
        <dt className="text-zinc-500">付款時間</dt>
        <dd>{time(order.paidAt)}</dd>
        <dt className="text-zinc-500">取貨方式</dt>
        <dd data-testid="admin-order-fulfillment">{pickup ? '到店自取' : '宅配'}</dd>
        {pickup ? (
          <>
            {/* 自取：可取貨時間存在 shippedAt、取貨時間存在 completedAt；沒有物流單號（v3.0 R4a、AC-47） */}
            <dt className="text-zinc-500">可取貨時間</dt>
            <dd data-testid="admin-order-ready-at">{time(order.shippedAt)}</dd>
            <dt className="text-zinc-500">取貨時間</dt>
            <dd>{time(order.completedAt)}</dd>
          </>
        ) : (
          <>
            <dt className="text-zinc-500">出貨時間</dt>
            <dd>{time(order.shippedAt)}</dd>
            <dt className="text-zinc-500">物流單號</dt>
            <dd data-testid="admin-order-tracking">
              {order.trackingNo ?? '—'}
              {order.trackingNoUpdatedAt && <span className="ml-2 text-zinc-500">（最後修改 {displayTime(order.trackingNoUpdatedAt)}）</span>}
            </dd>
            <dt className="text-zinc-500">完成時間</dt>
            <dd>{time(order.completedAt)}</dd>
          </>
        )}
        <dt className="text-zinc-500">取消時間</dt>
        <dd>{time(order.cancelledAt)}</dd>
      </dl>

      <section>
        <h2 className="text-lg font-bold">明細</h2>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="border-b border-black/10 text-left text-zinc-500 dark:border-white/15">
              <th className="py-2 font-normal">商品</th>
              <th className="py-2 font-normal">規格</th>
              <th className="py-2 text-right font-normal">單價</th>
              <th className="py-2 text-right font-normal">數量</th>
              <th className="py-2 text-right font-normal">小計</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.variantId} className="border-b border-black/5 dark:border-white/10">
                <td className="py-2">{item.productName}</td>
                <td className="py-2">{item.variantName}</td>
                <td className="py-2 text-right">{money(item.unitPrice)}</td>
                <td className="py-2 text-right">{item.quantity}</td>
                <td className="py-2 text-right">{money(item.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-2 grid grid-cols-[1fr_8rem] gap-y-1 text-right text-sm">
          <dt className="text-zinc-500">商品金額</dt>
          <dd>{money(order.itemsAmount)}</dd>
          <dt className="text-zinc-500">運費</dt>
          <dd>{money(order.shippingFee)}</dd>
          <dt className="font-semibold">總計</dt>
          <dd className="font-semibold">{money(order.totalAmount)}</dd>
        </dl>
      </section>

      <section>
        <h2 className="text-lg font-bold">收件人</h2>
        <dl className="mt-2 grid grid-cols-[8rem_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-zinc-500">姓名</dt>
          <dd>{order.receiverName}</dd>
          <dt className="text-zinc-500">手機</dt>
          <dd>{order.receiverPhone}</dd>
          {/* 自取不顯示地址（訂單存的是空字串）；手機照常顯示，店員要核對末三碼（004-orders R19） */}
          {!pickup && (
            <>
              <dt className="text-zinc-500">地址</dt>
              <dd>{order.receiverAddress}</dd>
            </>
          )}
          <dt className="text-zinc-500">備註</dt>
          <dd>{order.note ?? '—'}</dd>
        </dl>
      </section>

      <section>
        <h2 className="text-lg font-bold">付款紀錄</h2>
        {order.payments.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">還沒有付款紀錄。</p>
        ) : (
          <table className="mt-2 w-full text-sm" data-testid="admin-order-payments">
            <thead>
              <tr className="border-b border-black/10 text-left text-zinc-500 dark:border-white/15">
                <th className="py-2 font-normal">付款編號</th>
                <th className="py-2 text-right font-normal">金額</th>
                <th className="py-2 font-normal">狀態</th>
                <th className="py-2 font-normal">綠界代碼</th>
                <th className="py-2 font-normal">綠界訊息</th>
                <th className="py-2 font-normal">模擬通知</th>
                <th className="py-2 font-normal">付款時間</th>
                <th className="py-2 font-normal">建立時間</th>
                <th className="py-2 font-normal">向綠界查詢</th>
              </tr>
            </thead>
            <tbody>
              {order.payments.map((p) => (
                <tr key={p.id} className="border-b border-black/5 dark:border-white/10">
                  <td className="py-2">{p.merchantTradeNo}</td>
                  <td className="py-2 text-right">{money(p.amount)}</td>
                  {/* 規格沒有付款狀態的中文，照規格的寫法顯示 PENDING／PAID／FAILED（模擬通知是 PENDING，005 R9） */}
                  <td className="py-2">{p.status}</td>
                  <td className="py-2">{p.rtnCode ?? '—'}</td>
                  <td className="py-2">{p.rtnMsg ?? '—'}</td>
                  <td className="py-2">{p.simulatePaid ? '是' : '否'}</td>
                  <td className="py-2">{time(p.paymentDate)}</td>
                  <td className="py-2">{displayTime(p.createdAt)}</td>
                  <td className="py-2 align-top">
                    {/* 付款狀態當 key：照查詢結果更新成功、refresh() 之後重設查詢結果 */}
                    <PaymentQuery key={`${p.id}-${p.status}`} paymentId={p.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h2 className="text-lg font-bold">操作</h2>
        <div className="mt-2">
          {/* 用狀態和單號當 key：操作成功、refresh() 之後換成新的表單 */}
          <OrderActions key={`${order.status}-${order.trackingNo ?? ''}`} order={order} />
        </div>
      </section>
    </main>
  );
}

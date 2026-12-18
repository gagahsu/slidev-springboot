// 後台：訂單列表（規格 006 R6、R10；AC-35；plan §3.4.4、§3.8.1）。
// 第一行 requireAdminPage()：沒登入轉 /login?next=/admin、USER 看 403（AC-07）；不靠 layout。
// instant = false：權限要在回應開始前決定，整頁在請求時算完；searchParams 直接 await，不另外包 <Suspense>（plan §3.8.1）。
// 網址參數給錯不報錯（parseAdminOrderListQuery）。篩選、搜尋用一般的 GET 表單。
import Link from 'next/link';
import { AdminPagination } from '@/components/admin/AdminPagination';
import { displayTime, money } from '@/components/orders/format';
import { ADMIN_MESSAGES } from '@/lib/admin/messages';
import { requireAdminPage } from '@/lib/auth';
import { STATUS_LABELS } from '@/lib/orders/status';
import { listAdminOrders } from '@/lib/services/admin-orders';
import { parseAdminOrderListQuery } from '@/lib/validation/admin';

export const instant = false;

const STATUS_OPTIONS = Object.entries(STATUS_LABELS) as [keyof typeof STATUS_LABELS, string][];

export default async function AdminOrdersPage({ searchParams }: PageProps<'/admin/orders'>) {
  await requireAdminPage();
  const query = parseAdminOrderListQuery(await searchParams);
  const result = await listAdminOrders(query);
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold">訂單</h1>

      <form method="get" action="/admin/orders" className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <label htmlFor="order-status">狀態</label>
        <select id="order-status" name="status" defaultValue={query.status ?? ''} className="rounded border border-black/20 px-2 py-1.5 dark:border-white/25 dark:bg-transparent">
          <option value="">全部</option>
          {STATUS_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label htmlFor="order-q">搜尋</label>
        <input
          id="order-q"
          name="q"
          defaultValue={query.q ?? ''}
          placeholder="訂單編號或收件人"
          className="rounded border border-black/20 px-3 py-1.5 dark:border-white/25 dark:bg-transparent"
        />
        <button type="submit" className="rounded border border-black/20 px-3 py-1.5 dark:border-white/25">
          查詢
        </button>
      </form>

      {result.content.length === 0 ? (
        <p className="mt-6 text-zinc-500">沒有符合的訂單。</p>
      ) : (
        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="border-b border-black/10 text-left text-zinc-500 dark:border-white/15">
              <th className="py-2 font-normal">訂單編號</th>
              <th className="py-2 font-normal">下單時間</th>
              <th className="py-2 font-normal">收件人</th>
              <th className="py-2 text-right font-normal">金額</th>
              <th className="py-2 font-normal">狀態</th>
              <th className="py-2 font-normal" />
            </tr>
          </thead>
          <tbody>
            {result.content.map((o) => (
              <tr key={o.orderNo} className="border-b border-black/5 dark:border-white/10" data-testid="admin-order-row">
                <td className="py-2">
                  <Link href={`/admin/orders/${o.orderNo}`} className="hover:underline">
                    {o.orderNo}
                  </Link>
                </td>
                <td className="py-2">{displayTime(o.createdAt)}</td>
                <td className="py-2">{o.receiverName}</td>
                <td className="py-2 text-right">{money(o.totalAmount)}</td>
                <td className="py-2">{o.statusLabel}</td>
                <td className="py-2">
                  {o.needsManualHandling && (
                    <span className="rounded bg-red-100 px-2 py-0.5 text-xs text-red-800 dark:bg-red-900/40 dark:text-red-200">
                      {ADMIN_MESSAGES.needsManualHandling}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <AdminPagination basePath="/admin/orders" params={{ status: query.status, q: query.q }} page={result.page} totalPages={result.totalPages} />
    </main>
  );
}

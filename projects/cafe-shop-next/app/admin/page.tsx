// 後台首頁：營運摘要（規格 006 R8；AC-25；plan §3.6）。
// 第一行 requireAdminPage()：沒登入轉 /login?next=/admin、USER 看 403（001 AC-06、AC-07、AC-11；006 AC-07）；不靠 layout。
// 權限要在回應開始前決定，HTTP 狀態才會是 403／307（串流開始後就固定是 200）。
// 所以不包 <Suspense>，讓這頁在每次請求時整頁算完再送出（node_modules/next/dist/docs/messages/blocking-prerender-runtime.md）。
// 「今天」是請求當下的台北日期（dashboard(now) 由這裡傳入 now）。摘要不快取（plan §3.6）。
import Link from 'next/link';
import { money } from '@/components/orders/format';
import { requireAdminPage } from '@/lib/auth';
import { dashboard } from '@/lib/services/admin-reports';

export const instant = false;

const cardClass = 'rounded border border-black/10 p-4 dark:border-white/15';

export default async function AdminPage() {
  const admin = await requireAdminPage();
  const summary = await dashboard(new Date());
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      {/* 001 的 e2e（auth-admin、auth-pages）用「後台」這個標題確認 ADMIN 看得到首頁，所以 h1 維持「後台」 */}
      <h1 className="text-2xl font-bold">後台</h1>
      <h2 className="mt-1 text-lg font-semibold">營運摘要</h2>
      <p className="mt-2 text-sm text-zinc-500">
        {admin.name}，你好。今天是 {summary.today}。
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className={cardClass}>
          <dt className="text-sm text-zinc-500">今日營業額</dt>
          <dd className="mt-1 text-2xl font-semibold" data-testid="dashboard-today-revenue">
            {money(summary.todayRevenue)}
          </dd>
        </div>
        <div className={cardClass}>
          <dt className="text-sm text-zinc-500">今日訂單數</dt>
          <dd className="mt-1 text-2xl font-semibold" data-testid="dashboard-today-orders">
            {summary.todayOrderCount}
          </dd>
        </div>
        <div className={cardClass}>
          <dt className="text-sm text-zinc-500">待出貨</dt>
          <dd className="mt-1 text-2xl font-semibold" data-testid="dashboard-pending-shipment">
            <Link href="/admin/orders?status=PAID" className="hover:underline">
              {summary.pendingShipment}
            </Link>
          </dd>
        </div>
        <div className={cardClass}>
          <dt className="text-sm text-zinc-500">近 7 天營業額</dt>
          <dd className="mt-1 text-2xl font-semibold">{money(summary.last7DaysRevenue)}</dd>
        </div>
      </dl>

      <h2 className="mt-8 text-lg font-semibold">近 30 天熱銷 Top 5</h2>
      {summary.top5.length === 0 ? (
        <p className="mt-3 text-zinc-500">近 30 天沒有銷售。</p>
      ) : (
        <ol className="mt-3 list-decimal space-y-1 pl-6 text-sm">
          {summary.top5.map((p) => (
            <li key={p.productId}>
              {p.productName}：{p.quantity} 件、{money(p.amount)}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-6 text-sm">
        <Link href="/admin/reports" className="underline">
          看銷售報表
        </Link>
      </p>
    </main>
  );
}

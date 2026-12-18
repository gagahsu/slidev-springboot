// 後台：銷售報表（規格 006 R7；AC-06、AC-23、AC-24、AC-37；plan §3.6）。
// 第一行 requireAdminPage()：沒登入轉 /login?next=/admin、USER 看 403（AC-07）；不靠 layout。
// instant = false：權限要在回應開始前決定，整頁在請求時算完；searchParams 直接 await，不另外包 <Suspense>（plan §3.8.1）。
// 區間用一般的 GET 表單（from、to 是台北的 yyyy-MM-dd）；經過 reportRange(now)：沒給 → 最近 30 天含今天；
// 日期不對、起日晚於迄日 → 日期區間不正確；超過 366 天 → 日期區間最多 366 天（顯示訊息，不查資料；
// 規格 v2.1：報表是頁面，網頁照常回 200，跟一般網站的表單驗證一樣）。
// 報表不快取（plan §3.6）。
import { money } from '@/components/orders/format';
import { requireAdminPage } from '@/lib/auth';
import { salesReport } from '@/lib/services/admin-reports';
import { reportRange } from '@/lib/validation/admin';

export const instant = false;

/** 規格 R7：報表上要寫明的那句話 */
const CATEGORY_NOTE = '分類銷售額不含運費，加起來跟營業額的差額是運費';

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const sectionTitle = 'mt-8 text-lg font-semibold';
const tableClass = 'mt-3 w-full text-sm';
const headRow = 'border-b border-black/10 text-left text-zinc-500 dark:border-white/15';
const bodyRow = 'border-b border-black/5 dark:border-white/10';
const inputClass = 'rounded border border-black/20 px-3 py-1.5 dark:border-white/25 dark:bg-transparent';

export default async function AdminReportsPage({ searchParams }: PageProps<'/admin/reports'>) {
  await requireAdminPage();
  const params = await searchParams;
  const raw = { from: first(params.from), to: first(params.to) };
  const parsed = reportRange(new Date()).safeParse(raw);
  const report = parsed.success ? await salesReport(parsed.data) : null;
  const formFrom = parsed.success ? parsed.data.from : (raw.from ?? '');
  const formTo = parsed.success ? parsed.data.to : (raw.to ?? '');

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold">銷售報表</h1>

      <form method="get" action="/admin/reports" className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <label htmlFor="report-from">起日</label>
        <input id="report-from" type="date" name="from" defaultValue={formFrom} className={inputClass} />
        <label htmlFor="report-to">迄日</label>
        <input id="report-to" type="date" name="to" defaultValue={formTo} className={inputClass} />
        <button type="submit" className="rounded border border-black/20 px-3 py-1.5 dark:border-white/25">
          查詢
        </button>
      </form>

      {!parsed.success ? (
        <p role="alert" className="mt-6 text-red-600 dark:text-red-400">
          {parsed.error.issues[0]?.message}
        </p>
      ) : (
        report && (
          <>
            <p className="mt-6 text-sm text-zinc-500">
              {report.from}～{report.to}（含頭含尾，依付款時間）
            </p>
            <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded border border-black/10 p-4 dark:border-white/15">
                <dt className="text-sm text-zinc-500">營業額（含運費）</dt>
                <dd className="mt-1 text-2xl font-semibold" data-testid="report-revenue">
                  {money(report.revenue)}
                </dd>
              </div>
              <div className="rounded border border-black/10 p-4 dark:border-white/15">
                <dt className="text-sm text-zinc-500">訂單數</dt>
                <dd className="mt-1 text-2xl font-semibold">{report.orderCount}</dd>
              </div>
              <div className="rounded border border-black/10 p-4 dark:border-white/15">
                <dt className="text-sm text-zinc-500">已付款後取消（不算進營業額）</dt>
                <dd className="mt-1 text-2xl font-semibold" data-testid="report-cancelled-after-paid">
                  {report.cancelledAfterPaid.count} 張、{money(report.cancelledAfterPaid.amount)}
                </dd>
              </div>
            </dl>

            <h2 className={sectionTitle}>每日營業額</h2>
            {report.daily.length === 0 ? (
              <p className="mt-3 text-zinc-500">這段期間沒有營業額。</p>
            ) : (
              <table className={tableClass}>
                <thead>
                  <tr className={headRow}>
                    <th className="py-2 font-normal">付款日</th>
                    <th className="py-2 text-right font-normal">營業額</th>
                  </tr>
                </thead>
                <tbody>
                  {report.daily.map((d) => (
                    <tr key={d.date} className={bodyRow}>
                      <td className="py-2">{d.date}</td>
                      <td className="py-2 text-right">{money(d.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <h2 className={sectionTitle}>分類銷售額</h2>
            <p className="mt-1 text-sm text-zinc-500">{CATEGORY_NOTE}</p>
            {report.categories.length === 0 ? (
              <p className="mt-3 text-zinc-500">這段期間沒有銷售。</p>
            ) : (
              <table className={tableClass}>
                <thead>
                  <tr className={headRow}>
                    <th className="py-2 font-normal">分類</th>
                    <th className="py-2 text-right font-normal">銷售額</th>
                  </tr>
                </thead>
                <tbody>
                  {report.categories.map((c) => (
                    <tr key={c.categoryId} className={bodyRow}>
                      <td className="py-2">{c.categoryName}</td>
                      <td className="py-2 text-right">{money(c.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <h2 className={sectionTitle}>商品排行（前 10 名）</h2>
            {report.topProducts.length === 0 ? (
              <p className="mt-3 text-zinc-500">這段期間沒有銷售。</p>
            ) : (
              <table className={tableClass}>
                <thead>
                  <tr className={headRow}>
                    <th className="py-2 font-normal">名次</th>
                    <th className="py-2 font-normal">商品</th>
                    <th className="py-2 text-right font-normal">件數</th>
                    <th className="py-2 text-right font-normal">金額</th>
                  </tr>
                </thead>
                <tbody>
                  {report.topProducts.map((p, i) => (
                    <tr key={p.productId} className={bodyRow}>
                      <td className="py-2">{i + 1}</td>
                      <td className="py-2">{p.productName}</td>
                      <td className="py-2 text-right">{p.quantity}</td>
                      <td className="py-2 text-right">{money(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )
      )}
    </main>
  );
}

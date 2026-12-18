// 後台的銷售報表與營運摘要（規格 006 R7、R8；AC-06、AC-23～AC-25、AC-37；plan §3.6）。頁面呼叫這裡（constitution §2）。
// - 「哪一天」一律台北時間。區間條件寫成 UTC 的半開區間 [起日 00:00 台北, 迄日+1 00:00 台北)，用得到 orders(paid_at) 索引；
//   每日分組用 (paid_at AT TIME ZONE 'Asia/Taipei')::date。
// - 營業額的「那一批訂單」：status IN (PAID, SHIPPED, COMPLETED) 而且付款時間在區間內（R7）。營業額加總 total_amount（含運費）；
//   分類、排行加總 order_items.subtotal（不含運費），分類、名稱用商品**目前**的資料。
// - 已付款後取消（R6 (1)）：status = CANCELLED 而且付款時間在區間內（paid_at 有值 = 取消前已付款，plan §3.4.4）；不算進營業額。
// - 查詢一律用 $queryRaw 標籤樣板（S8），參數由 Prisma 綁定；區間已經過 lib/validation/admin.ts 的 reportRange（有效日期、≤ 366 天）。
// - 加總的結果用 bigint 讀回來再轉成 number（店的營業額不會超過 Number.MAX_SAFE_INTEGER）。
// - 報表不快取：店長要看最新的數字（plan §3.6、§3.8）。
import { prisma } from '@/lib/db';
import { addDaysToDateKey, taipeiDateKey, taipeiDayRange } from '@/lib/orders/time';
import type { AdminDashboard, AdminProductRank, SalesReport } from '@/lib/types';
import type { ReportRange } from '@/lib/validation/admin';

/** 商品排行取幾名（R7） */
const REPORT_TOP_N = 10;
/** 營運摘要：熱銷取幾名、熱銷看幾天、近幾天營業額（R8） */
const DASHBOARD_TOP_N = 5;
const DASHBOARD_TOP_DAYS = 30;
const DASHBOARD_RECENT_DAYS = 7;

/** 台北的日期區間（含頭含尾）→ UTC 半開區間 */
function utcBounds(range: ReportRange): { start: Date; end: Date } {
  return { start: taipeiDayRange(range.from).start, end: taipeiDayRange(range.to).end };
}

const num = (v: bigint | number | null | undefined) => Number(v ?? 0);

/** 營業額與張數（R7、R8 共用同一個算法） */
async function revenueOf(start: Date, end: Date): Promise<{ revenue: number; orderCount: number }> {
  const [row] = await prisma.$queryRaw<{ revenue: bigint; order_count: bigint }[]>`
    SELECT COALESCE(SUM(total_amount), 0)::bigint AS revenue, COUNT(*)::bigint AS order_count
    FROM orders
    WHERE status IN ('PAID', 'SHIPPED', 'COMPLETED') AND paid_at >= ${start} AND paid_at < ${end}`;
  return { revenue: num(row?.revenue), orderCount: num(row?.order_count) };
}

/** 商品排行：件數多的在前、件數一樣比金額、再一樣依商品編號小的在前（R7）；名稱用商品目前的名稱 */
async function productRanking(start: Date, end: Date, limit: number): Promise<AdminProductRank[]> {
  const rows = await prisma.$queryRaw<{ product_id: number; product_name: string; quantity: bigint; amount: bigint }[]>`
    SELECT oi.product_id, p.name AS product_name, SUM(oi.quantity)::bigint AS quantity, SUM(oi.subtotal)::bigint AS amount
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p ON p.id = oi.product_id
    WHERE o.status IN ('PAID', 'SHIPPED', 'COMPLETED') AND o.paid_at >= ${start} AND o.paid_at < ${end}
    GROUP BY oi.product_id, p.name
    ORDER BY quantity DESC, amount DESC, oi.product_id ASC
    LIMIT ${limit}`;
  return rows.map((r) => ({ productId: r.product_id, productName: r.product_name, quantity: num(r.quantity), amount: num(r.amount) }));
}

/** 銷售報表（R7）。range 要先經過 reportRange(now)（沒給 → 最近 30 天含今天；日期不對、超過 366 天 → 400） */
export async function salesReport(range: ReportRange): Promise<SalesReport> {
  const { start, end } = utcBounds(range);

  const [{ revenue, orderCount }, dailyRows, categoryRows, topProducts, cancelledRows] = await Promise.all([
    revenueOf(start, end),
    prisma.$queryRaw<{ date: string; revenue: bigint }[]>`
      SELECT to_char((paid_at AT TIME ZONE 'Asia/Taipei')::date, 'YYYY-MM-DD') AS date, SUM(total_amount)::bigint AS revenue
      FROM orders
      WHERE status IN ('PAID', 'SHIPPED', 'COMPLETED') AND paid_at >= ${start} AND paid_at < ${end}
      GROUP BY 1
      ORDER BY 1`,
    // 分類的順序跟前台一樣（分類的排序、再依編號）
    prisma.$queryRaw<{ category_id: number; category_name: string; amount: bigint }[]>`
      SELECT c.id AS category_id, c.name AS category_name, SUM(oi.subtotal)::bigint AS amount
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      JOIN products p ON p.id = oi.product_id
      JOIN categories c ON c.id = p.category_id
      WHERE o.status IN ('PAID', 'SHIPPED', 'COMPLETED') AND o.paid_at >= ${start} AND o.paid_at < ${end}
      GROUP BY c.id, c.name, c.sort_order
      ORDER BY c.sort_order ASC, c.id ASC`,
    productRanking(start, end, REPORT_TOP_N),
    prisma.$queryRaw<{ count: bigint; amount: bigint }[]>`
      SELECT COUNT(*)::bigint AS count, COALESCE(SUM(total_amount), 0)::bigint AS amount
      FROM orders
      WHERE status = 'CANCELLED' AND paid_at >= ${start} AND paid_at < ${end}`,
  ]);

  return {
    from: range.from,
    to: range.to,
    revenue,
    orderCount,
    daily: dailyRows.map((r) => ({ date: r.date, revenue: num(r.revenue) })),
    categories: categoryRows.map((r) => ({ categoryId: r.category_id, categoryName: r.category_name, amount: num(r.amount) })),
    topProducts,
    cancelledAfterPaid: { count: num(cancelledRows[0]?.count), amount: num(cancelledRows[0]?.amount) },
  };
}

/**
 * 營運摘要（R8、AC-25）。now 由呼叫端傳入（測試才能固定時間）；「今天」是 now 的台北日期。
 * 今日營業額、今日訂單數跟報表同一個算法（區間 = 今天～今天）；待出貨 = 目前 PAID 的張數（不看日期）；
 * 近 7 天 = 今天和前 6 天；Top 5 = 今天和前 29 天，排法同 R7 商品排行。
 */
export async function dashboard(now: Date): Promise<AdminDashboard> {
  const today = taipeiDateKey(now);
  const todayBounds = utcBounds({ from: today, to: today });
  const recentBounds = utcBounds({ from: addDaysToDateKey(today, -(DASHBOARD_RECENT_DAYS - 1)), to: today });
  const topBounds = utcBounds({ from: addDaysToDateKey(today, -(DASHBOARD_TOP_DAYS - 1)), to: today });

  const [todayStats, pendingShipment, recent, top5] = await Promise.all([
    revenueOf(todayBounds.start, todayBounds.end),
    prisma.order.count({ where: { status: 'PAID' } }),
    revenueOf(recentBounds.start, recentBounds.end),
    productRanking(topBounds.start, topBounds.end, DASHBOARD_TOP_N),
  ]);

  return {
    today,
    todayRevenue: todayStats.revenue,
    todayOrderCount: todayStats.orderCount,
    pendingShipment,
    last7DaysRevenue: recent.revenue,
    top5,
  };
}

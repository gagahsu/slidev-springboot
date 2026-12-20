// 訂單狀態規則（004 規格 §4、R7、R8、R13；plan §2、§3.4.2、§3.7）。
// 純函式：伺服器（lib/services/orders.ts、005 付款前檢查）和畫面（明細頁的付款期限）共用，算法只有一份。
// 只 import 型別和純函式（lib/orders/time.ts），不碰資料庫。
import type { FulfillmentMethod, OrderStatus } from '@/lib/generated/prisma/enums';
import { addDaysToDateKey, taipeiDateKey } from '@/lib/orders/time';

/** 狀態圖的 5 個箭頭（規格 §4）；其他組合（含原地不動、倒退、跳級）都不允許 */
const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_PAYMENT: ['PAID', 'CANCELLED'],
  PAID: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

/** 到店自取的狀態圖（規格 §4 v2.0、AC-27）：宅配的 5 個箭頭 + `SHIPPED → CANCELLED`（只有管理員，R18） */
const PICKUP_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  ...TRANSITIONS,
  SHIPPED: ['COMPLETED', 'CANCELLED'],
};

/** 沒傳取貨方式就是宅配（plan §8.6）：既有的呼叫不改，結果跟 v1.x 一樣（AC-10） */
export function canChangeTo(
  from: OrderStatus,
  to: OrderStatus,
  method: FulfillmentMethod = 'DELIVERY',
): boolean {
  const graph = method === 'PICKUP' ? PICKUP_TRANSITIONS : TRANSITIONS;
  return graph[from].includes(to);
}

/** 畫面上顯示的中文（規格 §4、AC-16；契約 statusLabel enum） */
export const STATUS_LABELS = {
  PENDING_PAYMENT: '待付款',
  PAID: '已付款',
  SHIPPED: '已出貨',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
} as const satisfies Record<OrderStatus, string>;

/** 到店自取跟宅配不一樣的中文（規格 §4 v2.0、AC-26；ADR-003 重用 SHIPPED／COMPLETED） */
const PICKUP_LABELS = {
  SHIPPED: '可取貨',
  COMPLETED: '已取貨',
} as const satisfies Partial<Record<OrderStatus, string>>;

export type StatusLabel =
  | (typeof STATUS_LABELS)[OrderStatus]
  | (typeof PICKUP_LABELS)[keyof typeof PICKUP_LABELS];

/** 狀態中文一律從這裡來（plan §8.8）；沒傳取貨方式就是宅配，結果跟 `STATUS_LABELS` 一樣 */
export function statusLabel(status: OrderStatus, method: FulfillmentMethod = 'DELIVERY'): StatusLabel {
  if (method === 'PICKUP' && (status === 'SHIPPED' || status === 'COMPLETED')) {
    return PICKUP_LABELS[status];
  }
  return STATUS_LABELS[status];
}

export const CANCEL_REASONS = {
  customer: '客人取消',
  timeout: '付款逾時，系統自動取消',
} as const;

export const PAYMENT_TIMEOUT_MINUTES = 30;
const TIMEOUT_MS = PAYMENT_TIMEOUT_MINUTES * 60_000;

const TAIPEI_HHMM = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Taipei',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** 付款期限，台北時間 `HH:MM`（下單時間 + 30 分鐘；R13、AC-18） */
export function paymentDeadline(createdAt: Date): string {
  return TAIPEI_HHMM.format(new Date(createdAt.getTime() + TIMEOUT_MS));
}

/** 保留 7 天、按「可以取貨了」那天算第 1 天 → 保留到那天 + 6 天（R18 v2.2；台北日曆日，週一公休也算） */
const PICKUP_HOLD_EXTRA_DAYS = 6;
const WEEKDAYS = '日一二三四五六';

/**
 * 自取「可取貨」的保留期限：`保留到 M/D（星期）`（R18 v2.2、AC-33；plan §8.6）。
 * 只看 shippedAt 的台北日期（幾點按不影響）；月、日不補 0，星期用台北日期算。
 * 不拿現在時間比較：過了保留日期照樣回同一句。
 */
export function pickupHoldUntil(shippedAt: Date): string {
  const key = addDaysToDateKey(taipeiDateKey(shippedAt), PICKUP_HOLD_EXTRA_DAYS);
  const [, month, day] = key.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(`${key}T00:00:00Z`).getUTCDay()];
  return `保留到 ${month}/${day}（${weekday}）`;
}

/** 是否「超過」30 分鐘：剛好 30:00 不算，30:00.001 才算（R8、plan §3.4.2；005 R7 也用） */
export function isOverdue(createdAt: Date, now: Date): boolean {
  return now.getTime() - createdAt.getTime() > TIMEOUT_MS;
}

// 訂單狀態規則（004 規格 §4、R7、R8、R13；plan §2、§3.4.2、§3.7）。
// 純函式：伺服器（lib/services/orders.ts、005 付款前檢查）和畫面（明細頁的付款期限）共用，算法只有一份。
// 只 import 型別，不碰資料庫。
import type { OrderStatus } from '@/lib/generated/prisma/enums';

/** 狀態圖的 5 個箭頭（規格 §4）；其他組合（含原地不動、倒退、跳級）都不允許 */
const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_PAYMENT: ['PAID', 'CANCELLED'],
  PAID: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function canChangeTo(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** 畫面上顯示的中文（規格 §4、AC-16；契約 statusLabel enum） */
export const STATUS_LABELS = {
  PENDING_PAYMENT: '待付款',
  PAID: '已付款',
  SHIPPED: '已出貨',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
} as const satisfies Record<OrderStatus, string>;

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

/** 是否「超過」30 分鐘：剛好 30:00 不算，30:00.001 才算（R8、plan §3.4.2；005 R7 也用） */
export function isOverdue(createdAt: Date, now: Date): boolean {
  return now.getTime() - createdAt.getTime() > TIMEOUT_MS;
}

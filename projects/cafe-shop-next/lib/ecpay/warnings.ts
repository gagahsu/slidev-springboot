// 後台付款警告（006-admin R6 v2.0、plan §3.4.4；005 T5 做的，006 T2 照規格 v2.0 改）。
// 不另外存欄位，看資料算出來。純函式：006 的訂單明細呼叫。
// v1 沒有「已退款」狀態：人工退款之後警告會一直顯示（006 R6）。
//
// (1)／(2) 用訂單的 paidAt 分辨：paidAt 只在「待付款 → 已付款」時寫入，取消不清掉（plan §3.4.4）。
import type { OrderStatus, PaymentStatus } from '@/lib/generated/prisma/enums';

export const PAYMENT_WARNINGS = {
  /** (1) 管理員取消了已付款的訂單（006 R5） */
  cancelledAfterPaid: '已付款後取消，請到綠界後台退款',
  /** (2) 還沒付款時取消（客人、逾時、管理員取消待付款），之後卻收到付款 */
  cancelledButPaid: '訂單已取消但收到付款，請人工處理（退款）',
  /** (3) 同一張訂單兩筆以上 PAID（客人重複付款） */
  duplicatePaid: (n: number) => `這張訂單收到 ${n} 筆付款，請人工處理（退款重複的付款）`,
} as const;

/** (1)、(2) 互斥；(3) 可以跟 (1) 或 (2) 同時，順序 (1)／(2) 在前。沒有問題 → []。 */
export function paymentWarnings(
  order: { status: OrderStatus; paidAt: Date | null },
  payments: readonly { status: PaymentStatus }[],
): string[] {
  const paidCount = payments.filter((p) => p.status === 'PAID').length;
  const warnings: string[] = [];
  if (order.status === 'CANCELLED') {
    if (order.paidAt !== null) warnings.push(PAYMENT_WARNINGS.cancelledAfterPaid);
    else if (paidCount > 0) warnings.push(PAYMENT_WARNINGS.cancelledButPaid);
  }
  if (paidCount >= 2) warnings.push(PAYMENT_WARNINGS.duplicatePaid(paidCount));
  return warnings;
}

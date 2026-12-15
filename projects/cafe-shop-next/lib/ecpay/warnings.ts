// 005 T5 後台付款警告（006-admin R6、006 AC-08；005 R5；plan §4.5）。
// 不另外存欄位，看資料算出來。純函式：006 的訂單明細呼叫。
// v1 沒有「已退款」狀態：人工退款之後警告會一直顯示（006 R6）。
import type { OrderStatus, PaymentStatus } from '@/lib/generated/prisma/enums';

export const PAYMENT_WARNINGS = {
  /** 訂單已取消卻有 PAID 的付款（R5：例如逾時取消後才收到付款） */
  cancelledButPaid: '訂單已取消但收到付款，請人工處理（退款）',
  /** 同一張訂單兩筆以上 PAID（客人重複付款） */
  duplicatePaid: (n: number) => `這張訂單收到 ${n} 筆付款，請人工處理（退款重複的付款）`,
} as const;

/** 兩種都成立時兩句都回，順序照 006 R6 的 (1)、(2)。沒有問題 → []。 */
export function paymentWarnings(
  order: { status: OrderStatus },
  payments: readonly { status: PaymentStatus }[],
): string[] {
  const paidCount = payments.filter((p) => p.status === 'PAID').length;
  const warnings: string[] = [];
  if (order.status === 'CANCELLED' && paidCount > 0) warnings.push(PAYMENT_WARNINGS.cancelledButPaid);
  if (paidCount >= 2) warnings.push(PAYMENT_WARNINGS.duplicatePaid(paidCount));
  return warnings;
}

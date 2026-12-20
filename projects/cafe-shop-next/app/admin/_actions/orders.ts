'use server';
// 訂單的 Server Actions（規格 006 R4、R4a、R5；plan §3.1、§3.4、§3.7.2）。
// 'use server' 檔：每一個 export 都是公開的端點，所以只 export 後台 action，每個第一行都是 return runAdminAction(...)
// （權限 → zod → service；tests/unit/admin-actions-guard.test.ts 檢查每一個 export）。
// 表單只帶訂單編號和管理員填的欄位（物流單號、取消原因）；狀態、時間、金額都不從表單收（plan §3.1 S3）。
// 訂單沒有 'use cache'，runAdminAction 成功後 refresh() 後台自己的畫面就好（plan §3.8.2）。
import { runAdminAction, type AdminState } from '@/lib/admin/action';
import { cancelByAdmin, completeOrder, markPickedUp, markReadyForPickup, shipOrder, updateTrackingNo } from '@/lib/services/admin-orders';
import type { AdminOrderDetail } from '@/lib/types';
import {
  cancelOrderInput,
  completeOrderInput,
  markPickedUpInput,
  markReadyForPickupInput,
  shipOrderInput,
  updateTrackingNoInput,
} from '@/lib/validation/admin';

/** 出貨（R4）：PAID → SHIPPED，記物流單號與出貨時間 */
export async function shipOrderAction(_prev: AdminState<AdminOrderDetail>, formData: FormData): Promise<AdminState<AdminOrderDetail>> {
  return runAdminAction(formData, shipOrderInput, (input) => shipOrder(input));
}

/** 修改物流單號（R4）：只有 SHIPPED；記最後修改時間 */
export async function updateTrackingNoAction(_prev: AdminState<AdminOrderDetail>, formData: FormData): Promise<AdminState<AdminOrderDetail>> {
  return runAdminAction(formData, updateTrackingNoInput, (input) => updateTrackingNo(input));
}

/** 完成（R4）：SHIPPED → COMPLETED，記完成時間 */
export async function completeOrderAction(_prev: AdminState<AdminOrderDetail>, formData: FormData): Promise<AdminState<AdminOrderDetail>> {
  return runAdminAction(formData, completeOrderInput, (input) => completeOrder(input));
}

/** 管理員取消（R5）：PENDING_PAYMENT／PAID → CANCELLED，庫存加回；已付款的原因加後綴 */
export async function cancelOrderAction(_prev: AdminState<AdminOrderDetail>, formData: FormData): Promise<AdminState<AdminOrderDetail>> {
  return runAdminAction(formData, cancelOrderInput, (input) => cancelByAdmin(input));
}

/** 可以取貨了（R4a）：到店自取 PAID → SHIPPED（可取貨），只收訂單編號 */
export async function markReadyForPickupAction(_prev: AdminState<AdminOrderDetail>, formData: FormData): Promise<AdminState<AdminOrderDetail>> {
  return runAdminAction(formData, markReadyForPickupInput, (input) => markReadyForPickup(input));
}

/** 已取貨（R4a）：到店自取 SHIPPED → COMPLETED（已取貨），只收訂單編號 */
export async function markPickedUpAction(_prev: AdminState<AdminOrderDetail>, formData: FormData): Promise<AdminState<AdminOrderDetail>> {
  return runAdminAction(formData, markPickedUpInput, (input) => markPickedUp(input));
}

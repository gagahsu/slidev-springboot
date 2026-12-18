'use server';
// 向綠界查詢、照查詢結果更新的 Server Actions（規格 006 R9；plan §3.1、§3.4.5、§3.7.2）。
// 'use server' 檔：每一個 export 都是公開的端點，所以只 export 後台 action，每個第一行都是 return runAdminAction(...)
// （權限 → zod → service；tests/unit/admin-actions-guard.test.ts 檢查每一個 export）。不是 ADMIN 就不會呼叫綠界。
// 兩個 action 都**只收 paymentId**：「照查詢結果更新」不相信畫面上的查詢結果，由伺服器重新查一次（plan §3.7.2）。
// queryTrade、applyQueryResult（005）本身不檢查權限（005 tasks T15-Q1），權限在這裡的 runAdminAction。
import { runAdminAction, type AdminState } from '@/lib/admin/action';
import { applyPaymentQuery, queryPayment } from '@/lib/services/admin-orders';
import type { AdminPaymentApply, AdminPaymentQuery } from '@/lib/types';
import { paymentQueryInput } from '@/lib/validation/admin';

/** 向綠界查詢（R9）：只讀，不改任何資料 */
export async function queryPaymentAction(_prev: AdminState<AdminPaymentQuery>, formData: FormData): Promise<AdminState<AdminPaymentQuery>> {
  return runAdminAction(formData, paymentQueryInput, (input) => queryPayment(input));
}

/** 照查詢結果更新（R9）：重新查一次，已付款、金額相同才改；只處理一次 */
export async function applyPaymentQueryAction(_prev: AdminState<AdminPaymentApply>, formData: FormData): Promise<AdminState<AdminPaymentApply>> {
  return runAdminAction(formData, paymentQueryInput, (input) => applyPaymentQuery(input));
}

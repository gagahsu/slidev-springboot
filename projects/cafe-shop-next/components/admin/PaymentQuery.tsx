'use client';
// 訂單明細上每一筆付款紀錄的「向綠界查詢」與「照查詢結果更新」（規格 006 R9；plan §3.4.5、§3.7.4）。
// - 兩個表單都只送付款編號（隱藏欄位 paymentId）：查詢結果不送回去，「照查詢結果更新」由伺服器重新查一次。
// - 查詢只讀：顯示綠界的付款狀態、金額、綠界交易編號、付款時間；查詢失敗只顯示訊息，不顯示狀態和金額（AC-26、AC-29）。
// - 綠界說已付款、我們是 PENDING／FAILED → 顯示「照查詢結果更新」（R9）；我們是 PAID、綠界說沒付款 → 紅字（AC-30）。
// - 更新成功後伺服器 refresh()，頁面的付款紀錄、訂單狀態、R6 的警告換成新的；頁面用付款狀態當 key，這裡會重設。
// - 409（已經是已付款、金額不符）、403、404 照 ActionMessage 顯示伺服器的訊息。
import { useActionState } from 'react';
import { applyPaymentQueryAction, queryPaymentAction } from '@/app/admin/_actions/payments';
import { displayTime, money } from '@/components/orders/format';
import type { AdminPaymentQuery } from '@/lib/types';
import { ActionMessage, buttonClass } from './ProductForm';

export function PaymentQuery({ paymentId }: { paymentId: number }) {
  const [state, formAction, pending] = useActionState(queryPaymentAction, null);
  const result = state?.code === 200 ? state.data : null;
  return (
    <div className="flex flex-col gap-1" data-testid={`admin-payment-query-${paymentId}`}>
      <form action={formAction}>
        <input type="hidden" name="paymentId" value={paymentId} />
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? '查詢中…' : '向綠界查詢'}
        </button>
      </form>
      {state && state.code !== 200 && <ActionMessage state={state} />}
      {result && <QueryResult result={result} />}
    </div>
  );
}

function QueryResult({ result }: { result: AdminPaymentQuery }) {
  if (result.kind === 'error') {
    return (
      <p role="alert" className="text-sm text-red-700 dark:text-red-300">
        {result.message}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1 text-sm">
      <dl className="grid grid-cols-[6rem_1fr] gap-x-2">
        <dt className="text-zinc-500">綠界狀態</dt>
        <dd data-testid="admin-payment-query-status">{result.tradeStatusLabel}</dd>
        <dt className="text-zinc-500">金額</dt>
        <dd>{result.amount === null ? '—' : money(result.amount)}</dd>
        <dt className="text-zinc-500">綠界交易編號</dt>
        <dd>{result.tradeNo || '—'}</dd>
        <dt className="text-zinc-500">付款時間</dt>
        <dd>{result.paymentDate ? displayTime(result.paymentDate) : '—'}</dd>
      </dl>
      {result.mismatch && (
        <p role="alert" className="font-semibold text-red-700 dark:text-red-300">
          {result.mismatch}
        </p>
      )}
      {result.canApply && <ApplyForm paymentId={result.paymentId} />}
    </div>
  );
}

function ApplyForm({ paymentId }: { paymentId: number }) {
  const [state, formAction, pending] = useActionState(applyPaymentQueryAction, null);
  const data = state?.code === 200 ? state.data : null;
  return (
    <form action={formAction} className="flex flex-col gap-1">
      <input type="hidden" name="paymentId" value={paymentId} />
      <div>
        <button type="submit" disabled={pending} className={buttonClass}>
          照查詢結果更新
        </button>
      </div>
      {state && state.code !== 200 && <ActionMessage state={state} />}
      {data?.kind === 'applied' && (
        <p role="status" className="text-green-700 dark:text-green-300">
          已更新
        </p>
      )}
      {data?.kind === 'not_paid' && <p role="status">重新查詢的結果是「{data.tradeStatusLabel}」，沒有更新</p>}
      {data?.kind === 'error' && (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {data.message}
        </p>
      )}
    </form>
  );
}

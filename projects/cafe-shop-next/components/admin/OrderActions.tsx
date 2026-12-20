'use client';
// 後台訂單明細上的操作（規格 006 R4、R5；plan §3.4.1～§3.4.3、§3.7.4）。
// 依取貨方式和目前的狀態顯示可以按的按鈕（v3.0 R4a：自取是「可以取貨了」「已取貨」，沒有出貨和物流單號）；按了之後伺服器還是用條件式更新再檢查一次（兩個分頁、兩個管理員同時按時，晚到的收到 409 的訊息）。
// 表單只送訂單編號和管理員填的欄位（物流單號、取消原因）。成功後伺服器 refresh()，頁面拿到新的狀態，這些表單跟著換掉。
import { useActionState, useId } from 'react';
import {
  cancelOrderAction,
  completeOrderAction,
  markPickedUpAction,
  markReadyForPickupAction,
  shipOrderAction,
  updateTrackingNoAction,
} from '@/app/admin/_actions/orders';
import type { AdminOrderDetail } from '@/lib/types';
import { ActionMessage, buttonClass, inputClass } from './ProductForm';

type Props = { order: Pick<AdminOrderDetail, 'orderNo' | 'status' | 'trackingNo' | 'fulfillmentMethod'> };

export function OrderActions({ order }: Props) {
  const { status } = order;
  if (order.fulfillmentMethod === 'PICKUP') {
    return (
      <div className="flex flex-col gap-4" data-testid="admin-order-actions">
        {status === 'PAID' && <PickupStepForm orderNo={order.orderNo} step="ready" />}
        {status === 'SHIPPED' && <PickupStepForm orderNo={order.orderNo} step="pickedUp" />}
        {(status === 'PENDING_PAYMENT' || status === 'PAID' || status === 'SHIPPED') && (
          <CancelForm orderNo={order.orderNo} paid={status === 'PAID' || status === 'SHIPPED'} />
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4" data-testid="admin-order-actions">
      {status === 'PAID' && <TrackingForm orderNo={order.orderNo} mode="ship" />}
      {status === 'SHIPPED' && (
        <>
          <TrackingForm orderNo={order.orderNo} mode="update" current={order.trackingNo} />
          <CompleteForm orderNo={order.orderNo} />
        </>
      )}
      {(status === 'PENDING_PAYMENT' || status === 'PAID') && <CancelForm orderNo={order.orderNo} paid={status === 'PAID'} />}
    </div>
  );
}

/** 出貨（PAID）或修改物流單號（SHIPPED） */
function TrackingForm({ orderNo, mode, current }: { orderNo: string; mode: 'ship' | 'update'; current?: string | null }) {
  const [state, formAction, pending] = useActionState(mode === 'ship' ? shipOrderAction : updateTrackingNoAction, null);
  const inputId = useId();
  return (
    <form action={formAction} noValidate className="flex flex-col gap-1">
      <input type="hidden" name="orderNo" value={orderNo} />
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={inputId} className="text-sm">
          物流單號
        </label>
        <input id={inputId} name="trackingNo" maxLength={30} defaultValue={current ?? ''} className={`${inputClass} w-60`} />
        <button type="submit" disabled={pending} className={buttonClass}>
          {mode === 'ship' ? '出貨' : '修改物流單號'}
        </button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}

function CompleteForm({ orderNo }: { orderNo: string }) {
  const [state, formAction, pending] = useActionState(completeOrderAction, null);
  return (
    <form action={formAction} className="flex flex-col gap-1">
      <input type="hidden" name="orderNo" value={orderNo} />
      <div>
        <button type="submit" disabled={pending} className={buttonClass}>
          完成訂單
        </button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}

/** 到店自取：「可以取貨了」（PAID）、「已取貨」（SHIPPED）；只送訂單編號（R4a） */
function PickupStepForm({ orderNo, step }: { orderNo: string; step: 'ready' | 'pickedUp' }) {
  const [state, formAction, pending] = useActionState(step === 'ready' ? markReadyForPickupAction : markPickedUpAction, null);
  return (
    <form action={formAction} className="flex flex-col gap-1">
      <input type="hidden" name="orderNo" value={orderNo} />
      <div>
        <button type="submit" disabled={pending} className={buttonClass}>
          {step === 'ready' ? '可以取貨了' : '已取貨'}
        </button>
      </div>
      {step === 'pickedUp' && <p className="text-sm text-zinc-500">交貨前先對照客人說的訂單編號和收件人手機末三碼（004-orders R19）。</p>}
      <ActionMessage state={state} />
    </form>
  );
}

/** 取消（宅配：PENDING_PAYMENT、PAID；自取多 SHIPPED 可取貨）：原因必填；已付款的會自動加上後綴（R5，由伺服器加） */
function CancelForm({ orderNo, paid }: { orderNo: string; paid: boolean }) {
  const [state, formAction, pending] = useActionState(cancelOrderAction, null);
  const inputId = useId();
  return (
    <form action={formAction} noValidate className="flex flex-col gap-1">
      <input type="hidden" name="orderNo" value={orderNo} />
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={inputId} className="text-sm">
          取消原因
        </label>
        <input id={inputId} name="reason" className={`${inputClass} w-72`} />
        <button type="submit" disabled={pending} className={buttonClass}>
          取消訂單
        </button>
      </div>
      {paid && <p className="text-sm text-zinc-500">這張訂單已付款，取消後原因會加上「（已付款，我們會盡快退款給您）」，客人看得到；退款請到綠界後台處理。</p>}
      <ActionMessage state={state} />
    </form>
  );
}

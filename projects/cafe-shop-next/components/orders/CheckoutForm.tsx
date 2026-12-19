'use client';
// 結帳的收件資料表單（004 R12、AC-12、AC-15、AC-17；plan §3.6、§3.8）。
// - 姓名、手機的預設值由結帳頁帶入會員資料（沒填手機就空白），地址、備註空白；改了不回寫會員資料（R12）。
// - 按「前往付款」→ POST /api/orders（只送收件資料，不送商品、金額；R1）。
//   失敗：直接顯示 API 的 message（格式檢查只在伺服器做一次，訊息跟規格一致），按鈕恢復可以再送。
//   成功：startPayment(orderNo) 直接送到綠界（AC-19）；按鈕保持停用，避免在轉頁前又按一次（再按會得到「購物車是空的」）。
// - 按鈕下方的 LINE 提示（005 R12、AC-22）。
// - 不用瀏覽器內建的 required／maxLength：maxLength 以 UTF-16 計算，emoji 會算成 2 字，跟規格不一致。
import { useId, useState, type FormEvent } from 'react';
import type { AppResponse, CheckoutRequest, OrderDetail } from '@/lib/types';
import { InAppBrowserHint } from './PayButton';
import { startPayment } from './start-payment';

/** 網路斷掉、回應不是 JSON 時顯示的訊息（規格沒有寫，畫面自己的；跟購物車頁同一句） */
const NETWORK_ERROR_MESSAGE = '連線失敗，請稍後再試';

type Props = { defaultName: string; defaultPhone: string };

export function CheckoutForm({ defaultName, defaultPhone }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const data = new FormData(e.currentTarget);
    const body: CheckoutRequest = {
      receiverName: String(data.get('receiverName') ?? ''),
      receiverPhone: String(data.get('receiverPhone') ?? ''),
      receiverAddress: String(data.get('receiverAddress') ?? ''),
      note: String(data.get('note') ?? ''),
    };

    setPending(true);
    setError(null);
    let orderNo: string | null = null;
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => null)) as AppResponse<OrderDetail> | null;
      if (res.ok && json?.data) orderNo = json.data.orderNo;
      else setError(json?.message || NETWORK_ERROR_MESSAGE);
    } catch {
      setError(NETWORK_ERROR_MESSAGE);
    }

    if (orderNo === null) {
      setPending(false);
      return;
    }
    await startPayment(orderNo);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Field label="收件人姓名" name="receiverName" defaultValue={defaultName} autoComplete="name" />
      <Field label="手機" name="receiverPhone" defaultValue={defaultPhone} type="tel" autoComplete="tel" hint="09 開頭 10 碼" />
      <Field label="收件地址" name="receiverAddress" autoComplete="street-address" />
      <Field label="備註（選填）" name="note" multiline />

      {error && (
        <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-1">
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
        >
          前往付款
        </button>
        <InAppBrowserHint />
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  defaultValue = '',
  type = 'text',
  autoComplete,
  hint,
  multiline = false,
}: {
  label: string;
  name: keyof CheckoutRequest;
  defaultValue?: string;
  type?: 'text' | 'tel';
  autoComplete?: string;
  hint?: string;
  multiline?: boolean;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const className = 'rounded border border-black/20 px-3 py-2 dark:border-white/25 dark:bg-transparent';
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {multiline ? (
        <textarea id={id} name={name} defaultValue={defaultValue} rows={3} className={className} />
      ) : (
        <input
          id={id}
          name={name}
          type={type}
          defaultValue={defaultValue}
          autoComplete={autoComplete}
          aria-describedby={hint ? hintId : undefined}
          className={className}
        />
      )}
      {hint && (
        <p id={hintId} className="text-xs text-zinc-500">
          {hint}
        </p>
      )}
    </div>
  );
}

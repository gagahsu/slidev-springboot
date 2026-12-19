'use client';
// 訂單明細頁的「取消訂單」（004 R7；AC-07、AC-08；plan §3.7）。只在待付款時由明細頁畫出來。
// POST /api/orders/{orderNo}/cancel（cookie 登入、同源 fetch 會帶 Origin，過得了 ADR-002 的 CSRF 檢查）。
// 成功 → router.refresh()，明細頁重新讀訂單：狀態變「已取消」、付款期限和這個按鈕都不見。
// 失敗（例如剛好被排程取消、已經付款 → 409）→ 顯示 API 的 message，也 refresh 讓畫面跟資料庫一致。
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { AppResponse } from '@/lib/types';

const NETWORK_ERROR_MESSAGE = '連線失敗，請稍後再試';

export function CancelOrderButton({ orderNo }: { orderNo: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function cancel() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderNo)}/cancel`, {
        method: 'POST',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as AppResponse | null;
        setError(json?.message || NETWORK_ERROR_MESSAGE);
      }
      router.refresh();
    } catch {
      setError(NETWORK_ERROR_MESSAGE);
    }
    setPending(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={cancel}
        disabled={pending}
        className="self-start rounded border border-red-600 px-4 py-2 text-sm text-red-700 disabled:opacity-50 dark:text-red-400"
      >
        取消訂單
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

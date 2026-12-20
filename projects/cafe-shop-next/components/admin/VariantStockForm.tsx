'use client';
// 後台：改庫存（規格 006 R2b；plan §3.2）。直接填「現在有幾包」。
// 隱藏欄位 seenStock 帶著畫面上看到的數字：送出時目前的數字已經不是它（這段時間有客人下單、取消，或另一位管理員改過）
// → 伺服器回 409 `庫存已經變動（目前 N 包），請重新整理後再改`，原樣顯示，不會蓋掉別人的結果。
// 成功後伺服器 refresh()，頁面拿到新的數字；頁面用規格的 id 和庫存當 key，這個表單會換成新的（seenStock 跟著更新）。
import { useActionState, useId } from 'react';
import { setVariantStockAction } from '@/app/admin/_actions/products';
import type { AdminVariant } from '@/lib/types';
import { ActionMessage, buttonClass, inputClass } from './ProductForm';

export function VariantStockForm({ productId, variant }: { productId: number; variant: AdminVariant }) {
  const [state, formAction, pending] = useActionState(setVariantStockAction, null);
  const inputId = useId();
  return (
    <form action={formAction} noValidate className="flex flex-col gap-1 py-2" data-testid="variant-stock">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="variantId" value={variant.id} />
      <input type="hidden" name="seenStock" value={variant.stock} />
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={inputId} className="w-48 text-sm">
          {variant.name}（{variant.sku}）
        </label>
        <span className="text-sm text-zinc-500">目前 {variant.stock} 包，改成</span>
        <input id={inputId} name="newStock" inputMode="numeric" defaultValue={variant.stock} className={`${inputClass} w-24`} />
        <span className="text-sm">包</span>
        <button type="submit" disabled={pending} className={buttonClass}>
          更新庫存
        </button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}

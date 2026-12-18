'use client';
// 後台：上架、下架（規格 006 R1：商品不真的刪除，只能下架）。只送商品 id，狀態由 action 決定（plan §3.1 S3）。
import { useActionState } from 'react';
import { putOnShelfAction, takeOffShelfAction } from '@/app/admin/_actions/products';
import type { ProductStatus } from '@/lib/types';
import { ActionMessage, buttonClass } from './ProductForm';

export function ProductStatusButton({ productId, status }: { productId: number; status: ProductStatus }) {
  const onSale = status === 'ON_SALE';
  const [state, formAction, pending] = useActionState(onSale ? takeOffShelfAction : putOnShelfAction, null);
  return (
    <form action={formAction} className="flex items-center gap-3">
      <input type="hidden" name="id" value={productId} />
      <span className="text-sm">目前：{onSale ? '上架中' : '已下架'}</span>
      <button type="submit" disabled={pending} className={buttonClass}>
        {onSale ? '下架' : '上架'}
      </button>
      <ActionMessage state={state} />
    </form>
  );
}

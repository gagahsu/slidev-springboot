'use client';
// 後台的商品表單（規格 006 R2、R2a、R2b；plan §3.3）：新增與修改共用。
// - 欄位順序：商品名稱 → 分類 → 描述 → 規格清單（名稱 → 貨號 → 價格 → 庫存）；伺服器「一次只回第一個錯誤」也照這個順序。
// - 規格清單放在隱藏欄位 variants（JSON 陣列）：有 id 的是已有的規格，沒有 id 的是新的。
// - 已有規格的貨號唯讀（建立後不能改，R2a）；已有規格的庫存不在這裡改（R2b：另外的「改庫存」，006 T5），
//   這個表單也不送已有規格的 stock。新規格要填初始庫存。
// - noValidate：格式一律交給伺服器檢查，訊息才會跟規格的錯誤訊息表一致；錯誤原樣顯示（role="alert"）。
// - 修改成功後伺服器 refresh()，頁面拿到新的商品資料；頁面用商品內容當 key，這個表單會換成新的（新規格有了 id）。
import { useActionState, useId, useState } from 'react';
import { createProductAction, updateProductAction } from '@/app/admin/_actions/products';
import type { AdminState } from '@/lib/admin/action';
import type { AdminProduct, Category } from '@/lib/types';

export const inputClass = 'rounded border border-black/20 px-3 py-1.5 dark:border-white/25 dark:bg-transparent';
export const buttonClass = 'rounded border border-black/20 px-3 py-1.5 text-sm disabled:opacity-50 dark:border-white/25';

export function ActionMessage({ state, okText }: { state: AdminState; okText?: string }) {
  if (!state) return null;
  if (state.code === 200) {
    return okText ? (
      <p role="status" className="text-sm text-green-700 dark:text-green-300">
        {okText}
      </p>
    ) : null;
  }
  return (
    <p role="alert" className="text-sm text-red-700 dark:text-red-300">
      {state.message}
    </p>
  );
}

/** 畫面上的一列規格；key 只給 React 用，不送出 */
type Row = { key: number; id?: number; name: string; sku: string; price: string; stock: string };

let nextKey = 0;
const newRow = (): Row => ({ key: ++nextKey, name: '', sku: '', price: '', stock: '' });

/** 送出用的規格清單：已有的規格不帶 stock（R2b） */
function toPayload(rows: Row[]): string {
  return JSON.stringify(
    rows.map((r) =>
      r.id !== undefined
        ? { id: r.id, name: r.name, sku: r.sku, price: r.price }
        : { name: r.name, sku: r.sku, price: r.price, stock: r.stock },
    ),
  );
}

type Props = { categories: Category[]; product?: AdminProduct };

export function ProductForm({ categories, product }: Props) {
  const [state, formAction, pending] = useActionState(product ? updateProductAction : createProductAction, null);
  const [rows, setRows] = useState<Row[]>(() =>
    product
      ? product.variants.map((v) => ({ key: ++nextKey, id: v.id, name: v.name, sku: v.sku, price: String(v.price), stock: String(v.stock) }))
      : [newRow()],
  );
  const ids = { name: useId(), category: useId(), description: useId() };

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <form action={formAction} noValidate className="mt-6 flex flex-col gap-4">
      {product && <input type="hidden" name="id" value={product.id} />}
      <input type="hidden" name="variants" value={toPayload(rows)} />

      <div className="flex flex-col gap-1">
        <label htmlFor={ids.name} className="text-sm font-medium">
          商品名稱
        </label>
        <input id={ids.name} name="name" defaultValue={product?.name ?? ''} className={inputClass} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={ids.category} className="text-sm font-medium">
          分類
        </label>
        <select id={ids.category} name="categoryId" defaultValue={product?.categoryId ?? ''} className={inputClass}>
          <option value="">請選擇</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={ids.description} className="text-sm font-medium">
          商品描述（選填）
        </label>
        <textarea id={ids.description} name="description" rows={4} defaultValue={product?.description ?? ''} className={inputClass} />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">規格</legend>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-zinc-500">
              <th className="py-1 font-normal">規格名稱</th>
              <th className="py-1 font-normal">貨號</th>
              <th className="py-1 font-normal">價格（元）</th>
              <th className="py-1 font-normal">庫存（包）</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} data-testid="variant-row">
                <td className="py-1 pr-2">
                  <input aria-label="規格名稱" value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} className={inputClass} />
                </td>
                <td className="py-1 pr-2">
                  <input
                    aria-label="貨號"
                    value={r.sku}
                    readOnly={r.id !== undefined}
                    onChange={(e) => update(r.key, { sku: e.target.value })}
                    className={`${inputClass} ${r.id !== undefined ? 'bg-zinc-100 dark:bg-zinc-800' : ''}`}
                  />
                </td>
                <td className="py-1 pr-2">
                  <input
                    aria-label="價格"
                    inputMode="numeric"
                    value={r.price}
                    onChange={(e) => update(r.key, { price: e.target.value })}
                    className={`${inputClass} w-28`}
                  />
                </td>
                <td className="py-1 pr-2">
                  {r.id !== undefined ? (
                    <span className="text-zinc-500">{r.stock}（在下面的「庫存」改）</span>
                  ) : (
                    <input
                      aria-label="初始庫存"
                      inputMode="numeric"
                      value={r.stock}
                      onChange={(e) => update(r.key, { stock: e.target.value })}
                      className={`${inputClass} w-24`}
                    />
                  )}
                </td>
                <td className="py-1">
                  <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className={buttonClass}>
                    刪除規格
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div>
          <button type="button" onClick={() => setRows((rs) => [...rs, newRow()])} className={buttonClass}>
            新增規格
          </button>
        </div>
      </fieldset>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={buttonClass}>
          {product ? '儲存' : '新增商品'}
        </button>
        <ActionMessage state={state} okText="已儲存" />
      </div>
    </form>
  );
}

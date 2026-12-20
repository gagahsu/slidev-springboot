'use client';
// 後台的分類管理畫面（規格 006 R2c）：新增、改名、刪除、上下移動。
// 每個表單用 useActionState 呼叫 app/admin/_actions/categories.ts 的 action；錯誤訊息由伺服器決定，原樣顯示（role="alert"）。
// noValidate：格式一律交給伺服器檢查，訊息才會跟規格的錯誤訊息表一致。
// action 成功後伺服器會 refresh()，這頁重新拿到新的分類清單；每一列用 id + 名稱當 key，改名後輸入框換成新的值。
import { useActionState, useId } from 'react';
import {
  createCategoryAction,
  deleteCategoryAction,
  renameCategoryAction,
  reorderCategoriesAction,
} from '@/app/admin/_actions/categories';
import type { AdminState } from '@/lib/admin/action';
import type { Category } from '@/lib/types';

const inputClass = 'rounded border border-black/20 px-3 py-1.5 dark:border-white/25 dark:bg-transparent';
const buttonClass = 'rounded border border-black/20 px-3 py-1.5 text-sm disabled:opacity-50 dark:border-white/25';

function ActionError({ state }: { state: AdminState }) {
  if (!state || state.code === 200) return null;
  return (
    <p role="alert" className="text-sm text-red-700 dark:text-red-300">
      {state.message}
    </p>
  );
}

export function CategoryManager({ categories }: { categories: Category[] }) {
  return (
    <div className="mt-6 flex flex-col gap-6">
      <CreateCategoryForm />
      {categories.length === 0 ? (
        <p className="text-zinc-500">還沒有分類。</p>
      ) : (
        <ul className="flex flex-col divide-y divide-black/10 dark:divide-white/15">
          {categories.map((c, i) => (
            <CategoryRow key={`${c.id}-${c.name}`} category={c} index={i} ids={categories.map((x) => x.id)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function CreateCategoryForm() {
  const [state, formAction, pending] = useActionState(createCategoryAction, null);
  const id = useId();
  return (
    <form action={formAction} noValidate className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        新增分類
      </label>
      <div className="flex gap-2">
        <input id={id} name="name" className={inputClass} />
        <button type="submit" disabled={pending} className={buttonClass}>
          新增
        </button>
      </div>
      <ActionError state={state} />
    </form>
  );
}

/** 跟上一個（delta = -1）或下一個（+1）交換之後的完整順序 */
function swapped(ids: number[], index: number, delta: -1 | 1): string {
  const next = [...ids];
  [next[index], next[index + delta]] = [next[index + delta], next[index]];
  return next.join(',');
}

function CategoryRow({ category, index, ids }: { category: Category; index: number; ids: number[] }) {
  const [renameState, renameAction, renaming] = useActionState(renameCategoryAction, null);
  const [deleteState, deleteAction, deleting] = useActionState(deleteCategoryAction, null);
  const [reorderState, reorderAction, reordering] = useActionState(reorderCategoriesAction, null);
  const inputId = useId();
  const busy = renaming || deleting || reordering;

  return (
    <li className="flex flex-col gap-1 py-3" data-testid="category-row">
      <div className="flex flex-wrap items-center gap-2">
        <form action={renameAction} noValidate className="flex items-center gap-2">
          <input type="hidden" name="id" value={category.id} />
          <label htmlFor={inputId} className="sr-only">
            分類名稱
          </label>
          <input id={inputId} name="name" defaultValue={category.name} className={inputClass} />
          <button type="submit" disabled={busy} className={buttonClass}>
            改名
          </button>
        </form>
        <form action={reorderAction}>
          <input type="hidden" name="ids" value={index > 0 ? swapped(ids, index, -1) : ''} />
          <button type="submit" disabled={busy || index === 0} className={buttonClass} aria-label={`${category.name} 上移`}>
            ↑
          </button>
        </form>
        <form action={reorderAction}>
          <input type="hidden" name="ids" value={index < ids.length - 1 ? swapped(ids, index, 1) : ''} />
          <button
            type="submit"
            disabled={busy || index === ids.length - 1}
            className={buttonClass}
            aria-label={`${category.name} 下移`}
          >
            ↓
          </button>
        </form>
        <form action={deleteAction}>
          <input type="hidden" name="id" value={category.id} />
          <button type="submit" disabled={busy} className={`${buttonClass} text-red-700 dark:text-red-400`}>
            刪除
          </button>
        </form>
      </div>
      <ActionError state={renameState} />
      <ActionError state={deleteState} />
      <ActionError state={reorderState} />
    </li>
  );
}

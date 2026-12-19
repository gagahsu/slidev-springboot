// 登入、註冊表單共用的欄位、錯誤訊息、送出按鈕（由 client component 引用）。
import { useId, type ReactNode } from 'react';
import type { AuthFormState } from '@/app/actions/auth';

export function TextField({
  label,
  name,
  type = 'text',
  autoComplete,
  hint,
}: {
  label: string;
  name: string;
  type?: 'text' | 'email' | 'password' | 'tel';
  autoComplete?: string;
  hint?: string;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        aria-describedby={hint ? hintId : undefined}
        className="rounded border border-black/20 px-3 py-2 dark:border-white/25 dark:bg-transparent"
      />
      {hint && (
        <p id={hintId} className="text-xs text-zinc-500">
          {hint}
        </p>
      )}
    </div>
  );
}

export function FormError({ state }: { state: AuthFormState }) {
  if (!state) return null;
  return (
    <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
      {state.message}
    </p>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded bg-foreground px-4 py-2 text-background disabled:opacity-60"
    >
      {children}
    </button>
  );
}

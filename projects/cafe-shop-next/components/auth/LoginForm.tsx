'use client';
// 登入表單（001 R4、R5、R11；plan §3.6）。錯誤訊息由伺服器決定，顯示在表單上（role="alert"）。
// noValidate：格式一律交給伺服器檢查，訊息才會跟規格 R8a 一致。
import Link from 'next/link';
import { useActionState } from 'react';
import { loginAction, type AuthFormState } from '@/app/actions/auth';
import { FormError, TextField, SubmitButton } from './fields';

export function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(loginAction, null);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <TextField label="Email" name="email" type="email" autoComplete="email" />
      <TextField label="密碼" name="password" type="password" autoComplete="current-password" />
      <FormError state={state} />
      <SubmitButton pending={pending}>登入</SubmitButton>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        還沒有帳號？
        <Link href={next === '/' ? '/register' : `/register?next=${encodeURIComponent(next)}`} className="underline">
          註冊
        </Link>
      </p>
    </form>
  );
}

'use client';
// 註冊表單（001 R1、R4、R8a、R11；plan §3.6）。錯誤訊息由伺服器決定，顯示在表單上（role="alert"）。
// noValidate：格式一律交給伺服器檢查，訊息才會跟規格 R8a 一致。
import Link from 'next/link';
import { useActionState } from 'react';
import { registerAction, type AuthFormState } from '@/app/actions/auth';
import { FormError, TextField, SubmitButton } from './fields';

export function RegisterForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(registerAction, null);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <TextField label="姓名" name="name" autoComplete="name" />
      <TextField label="Email" name="email" type="email" autoComplete="email" />
      <TextField label="密碼" name="password" type="password" autoComplete="new-password" hint="8～50 個字元" />
      <TextField label="手機（選填）" name="phone" type="tel" autoComplete="tel" hint="09 開頭的 10 碼數字" />
      <FormError state={state} />
      <SubmitButton pending={pending}>註冊</SubmitButton>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        已經有帳號？
        <Link href={next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`} className="underline">
          登入
        </Link>
      </p>
    </form>
  );
}

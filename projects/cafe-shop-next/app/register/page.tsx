// 註冊頁 /register（001 R1、R4、R11、AC-28；plan §3.6）。
// 也接受 next（從登入頁的「註冊」連結帶過來），規則跟登入一樣。
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { getSession } from '@/lib/auth';
import { safeNext } from '@/lib/safe-next';

export const metadata: Metadata = { title: '註冊' };

// 同 /login：不做 instant-navigation 檢查；已登入的轉址是串流送出的，HTTP 狀態仍是 200（見 app/login/page.tsx）。
export const instant = false;

export default async function RegisterPage({ searchParams }: PageProps<'/register'>) {
  // 已經登入的人直接回首頁（R11、AC-28）
  if (await getSession()) redirect('/');
  const { next } = await searchParams;

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold">註冊</h1>
      <RegisterForm next={safeNext(next)} />
    </main>
  );
}

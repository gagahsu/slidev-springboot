// 登入頁 /login（001 R4、R11、AC-26～AC-28；plan §3.6）。
// Server Component 外框 + client 表單；next 用 hidden input 帶進 Server Action，在 action 裡再經 safeNext() 檢查。
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/auth/LoginForm';
import { getSession } from '@/lib/auth';
import { safeNext } from '@/lib/safe-next';

export const metadata: Metadata = { title: '登入' };

// 這頁要讀 cookie 才知道是不是已登入，沒有可用的靜態外殼：instant = false 讓這頁不做 instant-navigation 檢查
// （node_modules/next/dist/docs/messages/blocking-prerender-runtime.md「Allow blocking route」）。
// 注意：這不會讓轉址變成 HTTP 307。Cache Components 底下外殼先送出、回應已經以 200 開始，
// 頁面裡請求時才做的 redirect() 是串流送出的轉址，HTTP 狀態仍是 200
// （node_modules/next/dist/docs/app/api-reference/file-conventions/loading.md「Status codes」）。
// AC-28 只要求轉到首頁，瀏覽器照樣會到 /。
export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  // 已經登入的人直接回首頁（R11、AC-28）
  if (await getSession()) redirect('/');
  const { next } = await searchParams;

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold">登入</h1>
      <LoginForm next={safeNext(next)} />
    </main>
  );
}

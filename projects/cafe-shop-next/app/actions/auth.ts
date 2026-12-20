'use server';
// 登入、註冊頁的 Server Action（001 R4、R9、R11；plan §3.6）。
// 只做：讀表單、zod 整理、呼叫 service、設／清 cookie、包成 AppResponse（constitution §2）。
// 註冊、登入的規則跟 API 共用 lib/services/auth.ts 與 lib/validation/auth.ts。
// redirect() 會丟錯，一定要放在 try/catch 外面。
import { redirect } from 'next/navigation';
import { clearSessionCookie, setSessionCookie } from '@/lib/auth/session';
import { toErrorBody } from '@/lib/http';
import { safeNext } from '@/lib/safe-next';
import { login, register } from '@/lib/services/auth';
import type { AppResponse } from '@/lib/types';
import { loginInput, registerInput } from '@/lib/validation/auth';

/** useActionState 的狀態：還沒送出是 null；失敗是 { code, message, data: null }（成功會直接轉址） */
export type AuthFormState = AppResponse<null> | null;

/** 表單欄位：沒有這個欄位 → undefined（當作沒填）；File 等非字串照原樣交給 zod，會變成「資料格式不正確」 */
function field(formData: FormData, name: string): unknown {
  return formData.get(name) ?? undefined;
}

export async function registerAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  try {
    const input = registerInput.parse({
      name: field(formData, 'name'),
      email: field(formData, 'email'),
      password: field(formData, 'password'),
      phone: field(formData, 'phone'),
    });
    // 註冊成功等於登入（R4）：只設 cookie，不把 token 交給瀏覽器的 JS
    const result = await register(input);
    await setSessionCookie(result.token);
  } catch (e) {
    return toErrorBody(e);
  }
  redirect(safeNext(formData.get('next')));
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  try {
    const input = loginInput.parse({
      email: field(formData, 'email'),
      password: field(formData, 'password'),
    });
    const result = await login(input);
    await setSessionCookie(result.token);
  } catch (e) {
    return toErrorBody(e);
  }
  // next 一定經過 safeNext()：只回到本站的頁面（R11、AC-27）
  redirect(safeNext(formData.get('next')));
}

/** 登出（R9）：只清這個瀏覽器的 cookie；token 本身不作廢（R10） */
export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect('/');
}

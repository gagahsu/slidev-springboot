// 後台 Server Action 的共用流程（plan §3.1、§3.7；constitution §2、§4）。
// 這個檔案**不是** 'use server' 檔：放在 'use server' 檔裡的話，runAdminAction 自己也會變成公開的端點。
//
// 每個後台 action（app/admin/_actions/*.ts）都寫成：
//   export async function xxxAction(_prev: AdminState<T>, formData: FormData): Promise<AdminState<T>> {
//     return runAdminAction(formData, schema, (input, admin) => service(input, admin.id));
//   }
//
// 依序：
// 1. requireAdminAction()：沒登入、不是 ADMIN → 403 沒有權限。**在讀 formData 之前**，也不碰資料庫以外的任何東西（AC-07）。
// 2. formData → 物件（同一個欄位名稱有好幾個值時取第一個；沒有這個欄位 → undefined，當作沒填）→ zod。
// 3. 呼叫 service；成功 → { code: 200, message: 'OK', data }，再 refresh() 讓目前的頁面拿到新資料（plan §3.7.4）。
// 4. 錯誤經 toErrorBody()：zod → 400 第一個錯誤；BizError → 它的 code；其他 → 500（只記 log）；
//    redirect()、notFound() 等 Next 的控制流程錯誤再丟出去，交給 Next。
import { refresh } from 'next/cache';
import type { z } from 'zod';
import { requireAdminAction } from '@/lib/auth';
import { OK_MESSAGE, toErrorBody } from '@/lib/http';
import type { AppResponse, SessionUser } from '@/lib/types';

/** useActionState 的狀態：還沒送出是 null */
export type AdminState<T = unknown> = AppResponse<T> | null;

/** FormData → 一般物件給 zod 檢查。同名欄位只取第一個（需要清單的表單在自己的 schema 處理） */
function formToObject(formData: FormData): Record<string, FormDataEntryValue> {
  // Object.create(null)：欄位名稱跟 Object.prototype 的屬性同名（constructor、toString）也收得到（006 T15）
  const out: Record<string, FormDataEntryValue> = Object.create(null);
  for (const [key, value] of formData.entries()) {
    if (!Object.hasOwn(out, key)) out[key] = value;
  }
  return out;
}

export async function runAdminAction<S extends z.ZodType, T>(
  formData: FormData,
  schema: S,
  fn: (input: z.output<S>, admin: SessionUser) => Promise<T>,
): Promise<AppResponse<T>> {
  const auth = await requireAdminAction();
  if (!auth.ok) return auth.response;

  let data: T;
  try {
    const input = schema.parse(formToObject(formData));
    data = await fn(input, auth.user);
  } catch (e) {
    return toErrorBody(e);
  }
  refresh();
  return { code: 200, message: OK_MESSAGE, data };
}

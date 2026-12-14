// API 回應一律 { code, message, data }（openapi.yaml 的 AppResponse；constitution §2）。
// service 丟 BizError(status, 訊息)；route.ts 用 handle() 包起來，錯誤在這裡統一轉成回應。
import { unstable_rethrow } from 'next/navigation';
import { ZodError } from 'zod';
import type { AppResponse } from './types';

export class BizError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'BizError';
  }
}

const OK_MESSAGE = 'OK';
const INTERNAL_ERROR_MESSAGE = '系統發生錯誤，請稍後再試';

function respond<T>(status: number, message: string, data: T): Response {
  const body: AppResponse<T> = { code: status, message, data };
  return Response.json(body, { status });
}

export function ok<T>(data: T): Response {
  return respond(200, OK_MESSAGE, data);
}

export function fail(status: number, message: string): Response {
  return respond(status, message, null);
}

export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    // notFound()、redirect()、forbidden()、prerender 中斷等 Next 內部錯誤要交還給 Next（plan 001 §3.7）。
    unstable_rethrow(e);
    if (e instanceof BizError) return fail(e.status, e.message);
    if (e instanceof ZodError) return fail(400, e.issues[0]?.message ?? '資料格式不正確');
    console.error(e);
    return fail(500, INTERNAL_ERROR_MESSAGE);
  }
}

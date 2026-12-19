// API 回應一律 { code, message, data }（openapi.yaml 的 AppResponse；constitution §2）。
// service 丟 BizError(status, 訊息)；route.ts 用 handle() 包起來，錯誤在這裡統一轉成回應。
import { unstable_rethrow } from 'next/navigation';
import { ZodError } from 'zod';
import type { AppResponse } from './types';
import { COMMON_MESSAGES } from './messages';

export class BizError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'BizError';
  }
}

/** 成功的 message（route.ts 的 ok() 與後台 Server Action 的 runAdminAction 共用） */
export const OK_MESSAGE = 'OK';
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

/**
 * 未預期錯誤寫進 log 的內容（plan 001 §3.7，security-checklist S12）：
 * Prisma 的錯誤（PrismaClientKnownRequestError、PrismaClientValidationError…）的訊息和 meta 可能帶著查詢內容（Email 等），
 * 只印 name 和 code；其他錯誤照舊印整個物件。用 name 判斷，http.ts 不必 import Prisma client。
 */
export function loggable(e: unknown): unknown {
  if (e instanceof Error && e.name.startsWith('PrismaClient')) {
    return { name: e.name, code: (e as { code?: unknown }).code };
  }
  return e;
}

/**
 * 錯誤 → { code, message, data: null }。route.ts（經 handle()）與 Server Action 共用同一套轉換。
 * notFound()、redirect()、forbidden()、prerender 中斷等 Next 內部錯誤要交還給 Next，直接再丟出去（plan 001 §3.7）。
 */
export function toErrorBody(e: unknown): AppResponse<null> {
  unstable_rethrow(e);
  if (e instanceof BizError) return { code: e.status, message: e.message, data: null };
  if (e instanceof ZodError) return { code: 400, message: e.issues[0]?.message ?? COMMON_MESSAGES.badRequest, data: null };
  console.error(loggable(e));
  return { code: 500, message: INTERNAL_ERROR_MESSAGE, data: null };
}

export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    const body = toErrorBody(e);
    return fail(body.code, body.message);
  }
}

// 排程 API 的密鑰檢查（004 R8；plan §3.4.4；契約 1.5.0 的 cronSecret）。
// Vercel Cron 會帶 `Authorization: Bearer <CRON_SECRET>`。這跟會員登入是兩套：不看 cookie、不靠 Origin。
// - CRON_SECRET 沒設定或少於 32 字元 → 丟一般 Error（handle() 記 log、回 500），不執行：不能因為忘了設定就變成誰都能打。
// - 沒帶或不符 → 401 沒有權限（不用「請先登入」，這不是會員登入）。
// 用 timingSafeEqual 比；長度不同直接當不符（timingSafeEqual 長度不同會丟錯）。
import { timingSafeEqual } from 'node:crypto';
import { FORBIDDEN_MESSAGE } from '@/lib/auth';
import { BizError } from '@/lib/http';

/** CRON_SECRET 至少幾個字元（plan §2：跟 JWT_SECRET 一樣 32 以上） */
export const MIN_CRON_SECRET_LENGTH = 32;

export function verifyCronSecret(authorization: string | null): void {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < MIN_CRON_SECRET_LENGTH) {
    throw new Error('CRON_SECRET 未設定');
  }
  const expected = Buffer.from(`Bearer ${secret}`, 'utf8');
  const actual = Buffer.from(authorization ?? '', 'utf8');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new BizError(401, FORBIDDEN_MESSAGE);
  }
}

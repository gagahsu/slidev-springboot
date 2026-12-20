// 005 T4 付款編號 MerchantTradeNo（規格 R1；plan §2、§3.3）。
// CS + 台北時間 yyMMddHHmmss + 4 碼數字亂數 = 18 碼（綠界上限 20 碼、只能英數字）。
// 用台北時區算，不用伺服器時區（Vercel 是 UTC；做法同 lib/orders/time.ts）。
// 撞號（merchant_trade_no unique）由 createPayment 在交易外重試。
import { randomInt } from 'node:crypto';

const TAIPEI = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** rand：回傳 0～9999 的整數（測試注入用）。 */
export function newMerchantTradeNo(now: Date, rand: () => number = () => randomInt(0, 10_000)): string {
  // sv-SE → 2026-12-14 23:59:59 → 20261214235959
  const digits = TAIPEI.format(now).replace(/\D/g, '');
  return `CS${digits.slice(2)}${String(rand()).padStart(4, '0')}`;
}

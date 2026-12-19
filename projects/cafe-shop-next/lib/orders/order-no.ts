// 訂單編號：CS + 台北日期 yyMMdd + 6 碼亂數，例如 CS261214004217（004 R10；plan §3.2）。
// 日期用台北時區算，不用伺服器時區（Vercel 是 UTC，台北 00:00～08:00 的單日期會錯）。
// 撞號（order_no unique）由 createOrder 在交易外重試。
import { randomInt } from 'node:crypto';

const TAIPEI_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function newOrderNo(now: Date): string {
  // en-CA → 2026-12-14
  const [yyyy, mm, dd] = TAIPEI_DATE.format(now).split('-');
  const rand = String(randomInt(0, 1_000_000)).padStart(6, '0');
  return `CS${yyyy.slice(2)}${mm}${dd}${rand}`;
}

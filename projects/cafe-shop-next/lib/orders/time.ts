// 訂單 API 的時間格式：契約寫「ISO 本地時間」，轉成台北時間 `2026-12-14T15:30:00`（不帶時區；plan §3.7）。
// 不用伺服器的時區（Vercel 是 UTC）。

const TAIPEI_LOCAL = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** Date → 台北本地時間 `yyyy-MM-ddTHH:mm:ss` */
export function toTaipeiLocalIso(d: Date): string {
  // sv-SE → 2026-12-14 15:30:00
  return TAIPEI_LOCAL.format(d).replace(' ', 'T');
}

/**
 * toTaipeiLocalIso 的反向：台北本地時間 `yyyy-MM-ddTHH:mm:ss` → Date。
 * 畫面拿到的是契約的 createdAt（不帶時區），算付款期限（R13）前要先轉回來；台灣沒有日光節約，固定 +08:00。
 */
export function fromTaipeiLocalIso(s: string): Date {
  return new Date(`${s}+08:00`);
}

export function toTaipeiLocalIsoOrNull(d: Date | null): string | null {
  return d === null ? null : toTaipeiLocalIso(d);
}

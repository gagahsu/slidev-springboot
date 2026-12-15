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

// ── 006 報表、營運摘要的「哪一天」（規格 006 開頭、R7、R8；plan §3.6） ──
// 日期用 `yyyy-MM-dd` 字串（台北的日曆日）表示；台灣沒有日光節約，一天固定是 UTC 前一天 16:00 到當天 16:00。

const DAY_MS = 24 * 60 * 60 * 1000;

/** Date → 台北的日期 `yyyy-MM-dd` */
export function taipeiDateKey(d: Date): string {
  return toTaipeiLocalIso(d).slice(0, 10);
}

/** 台北的一天 `yyyy-MM-dd` → UTC 的半開區間 [start, end)（end 是隔天 00:00 台北，不含） */
export function taipeiDayRange(key: string): { start: Date; end: Date } {
  const start = new Date(`${key}T00:00:00+08:00`);
  if (Number.isNaN(start.getTime())) throw new RangeError(`不是有效的日期：${key}`);
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

/** `yyyy-MM-dd` 加減 n 天（日曆日，跟時區無關） */
export function addDaysToDateKey(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  return new Date(d.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

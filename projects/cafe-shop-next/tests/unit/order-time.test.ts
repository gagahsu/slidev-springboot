// 004 T9 lib/orders/time.ts：契約的台北本地時間轉回 Date，給明細頁算付款期限（R13；plan §3.7）。
import { describe, expect, it } from 'vitest';
import { paymentDeadline } from '@/lib/orders/status';
import { fromTaipeiLocalIso, toTaipeiLocalIso } from '@/lib/orders/time';

describe('fromTaipeiLocalIso', () => {
  it('台北 2026-12-14T14:05:00 → UTC 06:05', () => {
    expect(fromTaipeiLocalIso('2026-12-14T14:05:00').toISOString()).toBe('2026-12-14T06:05:00.000Z');
  });

  it('跟 toTaipeiLocalIso 互為反向（跨日）', () => {
    const d = new Date('2026-12-14T16:30:00.000Z'); // 台北 12-15 00:30
    expect(toTaipeiLocalIso(d)).toBe('2026-12-15T00:30:00');
    expect(fromTaipeiLocalIso(toTaipeiLocalIso(d)).getTime()).toBe(d.getTime());
  });

  it('AC-18 明細頁的算法：createdAt 2026-12-14T14:05:00 → 請在 14:35 前付款', () => {
    expect(paymentDeadline(fromTaipeiLocalIso('2026-12-14T14:05:00'))).toBe('14:35');
  });
});

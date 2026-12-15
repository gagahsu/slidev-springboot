// 006 T1 lib/orders/time.ts：報表、營運摘要的「哪一天」一律台北時間（規格開頭、R7、R8；plan §3.6）。
import { describe, expect, it } from 'vitest';
import { taipeiDateKey, taipeiDayRange } from '@/lib/orders/time';

describe('taipeiDayRange', () => {
  it('R7 台北 12-01 的範圍是 UTC 11-30 16:00:00 ～ 12-01 16:00:00（不含尾）', () => {
    const { start, end } = taipeiDayRange('2026-12-01');
    expect(start.toISOString()).toBe('2026-11-30T16:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-01T16:00:00.000Z');
  });

  it('R7 跨月、跨年：台北 2027-01-01', () => {
    const { start, end } = taipeiDayRange('2027-01-01');
    expect(start.toISOString()).toBe('2026-12-31T16:00:00.000Z');
    expect(end.toISOString()).toBe('2027-01-01T16:00:00.000Z');
  });
});

describe('taipeiDateKey', () => {
  it('R7 UTC 11-30 16:00:00 是台北 12-01；前一毫秒還是 11-30', () => {
    expect(taipeiDateKey(new Date('2026-11-30T16:00:00.000Z'))).toBe('2026-12-01');
    expect(taipeiDateKey(new Date('2026-11-30T15:59:59.999Z'))).toBe('2026-11-30');
  });

  it('R7 AC-23 的兩個付款時間：台北 12-01 23:59:59 是 12-01、12-02 00:00:00 是 12-02', () => {
    expect(taipeiDateKey(new Date('2026-12-01T23:59:59+08:00'))).toBe('2026-12-01');
    expect(taipeiDateKey(new Date('2026-12-02T00:00:00+08:00'))).toBe('2026-12-02');
  });

  it('R7 跟 taipeiDayRange 一致：範圍的開頭是同一天、結尾（不含）是隔天', () => {
    const { start, end } = taipeiDayRange('2026-12-15');
    expect(taipeiDateKey(start)).toBe('2026-12-15');
    expect(taipeiDateKey(new Date(end.getTime() - 1))).toBe('2026-12-15');
    expect(taipeiDateKey(end)).toBe('2026-12-16');
  });
});

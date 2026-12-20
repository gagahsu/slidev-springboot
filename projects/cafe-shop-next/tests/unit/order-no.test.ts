// 004 T1 lib/orders/order-no.ts：CS + 台北日期 yyMMdd + 6 碼亂數（規格 R10；plan §3.2）。
import { afterEach, describe, expect, it, vi } from 'vitest';

const { randomInt } = vi.hoisted(() => ({ randomInt: vi.fn() }));
vi.mock('node:crypto', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:crypto')>()),
  randomInt,
}));

import { newOrderNo } from '@/lib/orders/order-no';

afterEach(() => randomInt.mockReset());

describe('newOrderNo', () => {
  it('R10 UTC 2026-12-14 15:59（台北 23:59）→ CS261214…', () => {
    randomInt.mockReturnValue(4217);
    expect(newOrderNo(new Date('2026-12-14T15:59:00Z'))).toBe('CS261214004217');
  });

  it('R10 UTC 2026-12-14 16:00（台北 12-15 00:00）→ CS261215…', () => {
    randomInt.mockReturnValue(4217);
    expect(newOrderNo(new Date('2026-12-14T16:00:00Z'))).toBe('CS261215004217');
  });

  it('R10 亂數補零到 6 碼，範圍 0～999999', () => {
    randomInt.mockReturnValue(0);
    expect(newOrderNo(new Date('2026-12-14T06:00:00Z'))).toBe('CS261214000000');
    randomInt.mockReturnValue(999999);
    expect(newOrderNo(new Date('2026-12-14T06:00:00Z'))).toBe('CS261214999999');
    expect(randomInt).toHaveBeenCalledWith(0, 1_000_000);
  });

  it('R10 格式 ^CS\\d{12}$（真的亂數）', async () => {
    const real = await vi.importActual<typeof import('node:crypto')>('node:crypto');
    randomInt.mockImplementation(real.randomInt as never);
    for (let i = 0; i < 50; i++) {
      expect(newOrderNo(new Date())).toMatch(/^CS\d{12}$/);
    }
  });
});

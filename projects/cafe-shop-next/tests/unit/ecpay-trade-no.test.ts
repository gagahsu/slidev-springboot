// 005 T4 lib/ecpay/trade-no.ts：付款編號 MerchantTradeNo（規格 R1；plan §3.3）。
import { describe, expect, it } from 'vitest';
import { newMerchantTradeNo } from '@/lib/ecpay/trade-no';

describe('newMerchantTradeNo', () => {
  it('R1 格式是 CS + 16 碼數字（18 碼，只有英數字）', () => {
    const no = newMerchantTradeNo(new Date('2026-12-15T06:30:00Z'));
    expect(no).toMatch(/^CS\d{16}$/);
    expect(no).toHaveLength(18);
  });

  it('R1 用台北時間：UTC 2026-12-14 15:59:59 → 台北 2026-12-14 23:59:59', () => {
    expect(newMerchantTradeNo(new Date('2026-12-14T15:59:59Z'), () => 1234)).toBe('CS2612142359591234');
  });

  it('R1 用台北時間：UTC 2026-12-14 16:00:00 → 台北 2026-12-15 00:00:00（跨日）', () => {
    expect(newMerchantTradeNo(new Date('2026-12-14T16:00:00Z'), () => 1234)).toBe('CS2612150000001234');
  });

  it('R1 亂數補零到 4 碼', () => {
    const now = new Date('2026-12-15T06:30:05Z'); // 台北 14:30:05
    expect(newMerchantTradeNo(now, () => 7)).toBe('CS2612151430050007');
    expect(newMerchantTradeNo(now, () => 0)).toBe('CS2612151430050000');
    expect(newMerchantTradeNo(now, () => 9999)).toBe('CS2612151430059999');
  });

  it('R1 每次付款產生新的編號：同一秒呼叫多次，亂數不同就不同', () => {
    const now = new Date('2026-12-15T06:30:05Z');
    const seen = new Set(Array.from({ length: 50 }, () => newMerchantTradeNo(now)));
    expect(seen.size).toBeGreaterThan(1);
    for (const no of seen) expect(no).toMatch(/^CS261215143005\d{4}$/);
  });
});

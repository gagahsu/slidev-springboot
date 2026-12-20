// 004 T1 lib/orders/status.ts：狀態圖、狀態中文、付款期限（規格 §4、R8、R13；plan §2、§3.4.2、§3.7）。
import { describe, expect, it } from 'vitest';
import {
  CANCEL_REASONS,
  PAYMENT_TIMEOUT_MINUTES,
  STATUS_LABELS,
  canChangeTo,
  isOverdue,
  paymentDeadline,
  pickupHoldUntil,
  statusLabel,
} from '@/lib/orders/status';

const STATUSES = ['PENDING_PAYMENT', 'PAID', 'SHIPPED', 'COMPLETED', 'CANCELLED'] as const;

describe('canChangeTo', () => {
  it('AC-10 25 種狀態組合只有圖上的 5 個箭頭允許', () => {
    const allowed: string[] = [];
    for (const from of STATUSES) {
      for (const to of STATUSES) {
        if (canChangeTo(from, to)) allowed.push(`${from}->${to}`);
      }
    }
    expect(allowed.sort()).toEqual(
      [
        'PENDING_PAYMENT->PAID',
        'PENDING_PAYMENT->CANCELLED',
        'PAID->SHIPPED',
        'PAID->CANCELLED',
        'SHIPPED->COMPLETED',
      ].sort(),
    );
  });
});

describe('STATUS_LABELS', () => {
  it('AC-16 五個狀態的中文', () => {
    expect(STATUS_LABELS).toEqual({
      PENDING_PAYMENT: '待付款',
      PAID: '已付款',
      SHIPPED: '已出貨',
      COMPLETED: '已完成',
      CANCELLED: '已取消',
    });
  });
});

describe('取消原因與逾時', () => {
  it('AC-07、AC-11 取消原因、逾時 30 分鐘', () => {
    expect(CANCEL_REASONS).toEqual({ customer: '客人取消', timeout: '付款逾時，系統自動取消' });
    expect(PAYMENT_TIMEOUT_MINUTES).toBe(30);
  });
});

describe('paymentDeadline', () => {
  it('AC-18 台北 14:05 下單 → 14:35', () => {
    // 台北 2026-12-14 14:05 = UTC 06:05
    expect(paymentDeadline(new Date('2026-12-14T06:05:00Z'))).toBe('14:35');
  });

  it('AC-18 台北 23:50 下單 → 00:20（跨日）', () => {
    // 台北 2026-12-14 23:50 = UTC 15:50
    expect(paymentDeadline(new Date('2026-12-14T15:50:00Z'))).toBe('00:20');
  });
});

describe('isOverdue', () => {
  const created = new Date('2026-12-14T06:05:00Z');

  it('AC-11 剛好 30:00 不算逾時', () => {
    expect(isOverdue(created, new Date(created.getTime() + 30 * 60_000))).toBe(false);
  });

  it('AC-11 30:00.001 算逾時', () => {
    expect(isOverdue(created, new Date(created.getTime() + 30 * 60_000 + 1))).toBe(true);
  });

  it('AC-11 29 分鐘不算逾時', () => {
    expect(isOverdue(created, new Date(created.getTime() + 29 * 60_000))).toBe(false);
  });
});

// 004 T13（v2.0 到店自取）：取貨方式影響狀態圖與中文（規格 §4；plan §8.5、§8.6）。上面 AC-10、AC-16 的測試不動。
describe('canChangeTo（取貨方式）', () => {
  const allowedFor = (method?: 'DELIVERY' | 'PICKUP') => {
    const allowed: string[] = [];
    for (const from of STATUSES) {
      for (const to of STATUSES) {
        const ok = method === undefined ? canChangeTo(from, to) : canChangeTo(from, to, method);
        if (ok) allowed.push(`${from}->${to}`);
      }
    }
    return allowed.sort();
  };
  const DELIVERY_ARROWS = [
    'PENDING_PAYMENT->PAID',
    'PENDING_PAYMENT->CANCELLED',
    'PAID->SHIPPED',
    'PAID->CANCELLED',
    'SHIPPED->COMPLETED',
  ];

  it('AC-27 自取 25 種狀態組合只有自取那張圖的 6 個箭頭允許（含 SHIPPED → CANCELLED）', () => {
    expect(allowedFor('PICKUP')).toEqual([...DELIVERY_ARROWS, 'SHIPPED->CANCELLED'].sort());
  });

  it('AC-27 宅配傳 DELIVERY 跟 AC-10 一樣，SHIPPED → CANCELLED 不允許', () => {
    expect(allowedFor('DELIVERY')).toEqual([...DELIVERY_ARROWS].sort());
    expect(canChangeTo('SHIPPED', 'CANCELLED', 'DELIVERY')).toBe(false);
  });

  it('AC-27 不傳取貨方式時跟 AC-10 一樣（當作宅配），SHIPPED → CANCELLED 不允許', () => {
    expect(allowedFor()).toEqual([...DELIVERY_ARROWS].sort());
    expect(canChangeTo('SHIPPED', 'CANCELLED')).toBe(false);
  });
});

describe('statusLabel（取貨方式）', () => {
  it('AC-26 自取的 SHIPPED／COMPLETED 是 可取貨／已取貨', () => {
    expect(statusLabel('SHIPPED', 'PICKUP')).toBe('可取貨');
    expect(statusLabel('COMPLETED', 'PICKUP')).toBe('已取貨');
  });

  it('AC-26 宅配的 SHIPPED／COMPLETED 是 已出貨／已完成（傳 DELIVERY 和不傳都一樣）', () => {
    expect(statusLabel('SHIPPED', 'DELIVERY')).toBe('已出貨');
    expect(statusLabel('COMPLETED', 'DELIVERY')).toBe('已完成');
    expect(statusLabel('SHIPPED')).toBe('已出貨');
    expect(statusLabel('COMPLETED')).toBe('已完成');
  });

  it('AC-26 其他三個狀態兩種取貨方式都一樣', () => {
    const expected = { PENDING_PAYMENT: '待付款', PAID: '已付款', CANCELLED: '已取消' } as const;
    for (const [status, label] of Object.entries(expected) as [keyof typeof expected, string][]) {
      expect(statusLabel(status, 'DELIVERY')).toBe(label);
      expect(statusLabel(status, 'PICKUP')).toBe(label);
      expect(statusLabel(status)).toBe(label);
    }
  });
});

// T21：自取保留期限（R18 v2.2、AC-33）。輸入是 UTC 的 Date（台北 = UTC+8）；說明裡的括號是按「可以取貨了」那天的星期。
describe('pickupHoldUntil', () => {
  const cases: [string, string, string][] = [
    // 邊界：看台北日期，幾點按不影響
    ['台北 2026-12-20（日）10:00', '2026-12-20T02:00:00Z', '保留到 12/26（六）'],
    ['台北 2026-12-20（日）23:59:59', '2026-12-20T15:59:59Z', '保留到 12/26（六）'],
    ['台北 2026-12-21（一）00:00:00', '2026-12-20T16:00:00Z', '保留到 12/27（日）'],
    // 跨年
    ['台北 2026-12-27（日）10:00', '2026-12-27T02:00:00Z', '保留到 1/2（六）'],
    ['台北 2026-12-28（一）10:00', '2026-12-28T02:00:00Z', '保留到 1/3（日）'],
    ['台北 2026-12-28（一）00:00:00', '2026-12-27T16:00:00Z', '保留到 1/3（日）'],
    // 跨月（月底）、2 月底
    ['台北 2026-11-30（一）', '2026-11-30T02:00:00Z', '保留到 12/6（日）'],
    ['台北 2027-01-26（二）', '2027-01-26T02:00:00Z', '保留到 2/1（一）'],
    ['台北 2027-02-25（四，平年）', '2027-02-25T02:00:00Z', '保留到 3/3（三）'],
    ['台北 2028-02-24（四，閏年）', '2028-02-24T02:00:00Z', '保留到 3/1（三）'],
    // 個位數月日不補 0
    ['台北 2027-01-01（五）', '2027-01-01T02:00:00Z', '保留到 1/7（四）'],
    ['台北 2027-01-05（二）', '2027-01-05T02:00:00Z', '保留到 1/11（一）'],
    // 補齊星期（加上前面的例子，日～六都出現過）
    ['台北 2027-01-06（三）', '2027-01-06T02:00:00Z', '保留到 1/12（二）'],
    ['台北 2027-01-09（六）', '2027-01-09T02:00:00Z', '保留到 1/15（五）'],
  ];

  it.each(cases)('AC-33 %s（UTC %s）→ %s', (_label, utc, expected) => {
    expect(pickupHoldUntil(new Date(utc))).toBe(expected);
  });

  it('AC-33 過了保留日期照樣是同一句（只看可取貨時間，不看現在時間）', () => {
    // 台北 2026-12-01（二）10:00；今天已經過了 12/7
    expect(pickupHoldUntil(new Date('2026-12-01T02:00:00Z'))).toBe('保留到 12/7（一）');
  });
});

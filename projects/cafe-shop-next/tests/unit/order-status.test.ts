// 004 T1 lib/orders/status.ts：狀態圖、狀態中文、付款期限（規格 §4、R8、R13；plan §2、§3.4.2、§3.7）。
import { describe, expect, it } from 'vitest';
import {
  CANCEL_REASONS,
  PAYMENT_TIMEOUT_MINUTES,
  STATUS_LABELS,
  canChangeTo,
  isOverdue,
  paymentDeadline,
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

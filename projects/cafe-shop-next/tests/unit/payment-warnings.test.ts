// 005 T5 lib/ecpay/warnings.ts：後台付款警告（006-admin R6、006 AC-08；005 R5；plan §4.5）。
// 畫面在 006 做；這裡只測判斷函式。
import { describe, expect, it } from 'vitest';
import { paymentWarnings } from '@/lib/ecpay/warnings';

const CANCELLED_PAID = '訂單已取消但收到付款，請人工處理（退款）';
const duplicatePaid = (n: number) => `這張訂單收到 ${n} 筆付款，請人工處理（退款重複的付款）`;

describe('paymentWarnings', () => {
  it('006 AC-08 兩筆 PAID → 這張訂單收到 2 筆付款', () => {
    expect(paymentWarnings({ status: 'PAID' }, [{ status: 'PAID' }, { status: 'PAID' }])).toEqual([
      duplicatePaid(2),
    ]);
  });

  it('006 R6 三筆 PAID（夾著 FAILED、PENDING）→ 收到 3 筆付款', () => {
    expect(
      paymentWarnings({ status: 'SHIPPED' }, [
        { status: 'PAID' },
        { status: 'FAILED' },
        { status: 'PAID' },
        { status: 'PENDING' },
        { status: 'PAID' },
      ]),
    ).toEqual([duplicatePaid(3)]);
  });

  it('006 R6、R5 已取消 + 一筆 PAID → 訂單已取消但收到付款', () => {
    expect(paymentWarnings({ status: 'CANCELLED' }, [{ status: 'FAILED' }, { status: 'PAID' }])).toEqual([
      CANCELLED_PAID,
    ]);
  });

  it('006 R6 兩種都成立（已取消 + 兩筆 PAID）→ 兩句', () => {
    expect(paymentWarnings({ status: 'CANCELLED' }, [{ status: 'PAID' }, { status: 'PAID' }])).toEqual([
      CANCELLED_PAID,
      duplicatePaid(2),
    ]);
  });

  it('006 R6 一筆 PAID 的正常訂單 → 沒有警告', () => {
    expect(paymentWarnings({ status: 'PAID' }, [{ status: 'FAILED' }, { status: 'PAID' }])).toEqual([]);
    expect(paymentWarnings({ status: 'COMPLETED' }, [{ status: 'PAID' }])).toEqual([]);
  });

  it('006 R6 已取消但沒有 PAID 的付款 → 沒有警告', () => {
    expect(paymentWarnings({ status: 'CANCELLED' }, [])).toEqual([]);
    expect(paymentWarnings({ status: 'CANCELLED' }, [{ status: 'PENDING' }, { status: 'FAILED' }])).toEqual([]);
  });

  it('006 R6 待付款、沒有付款 → 沒有警告', () => {
    expect(paymentWarnings({ status: 'PENDING_PAYMENT' }, [])).toEqual([]);
  });
});

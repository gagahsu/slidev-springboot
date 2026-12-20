// lib/ecpay/warnings.ts：後台付款警告（006-admin R6 v2.0、plan §3.4.4；005 T5 做的函式，006 T2 改）。
// 畫面在 006 做；這裡只測判斷函式。預期值來自規格 006 v2.0 R6。
import { describe, expect, it } from 'vitest';
import { paymentWarnings } from '@/lib/ecpay/warnings';

const CANCELLED_AFTER_PAID = '已付款後取消，請到綠界後台退款';
const CANCELLED_PAID = '訂單已取消但收到付款，請人工處理（退款）';
const duplicatePaid = (n: number) => `這張訂單收到 ${n} 筆付款，請人工處理（退款重複的付款）`;

const PAID_AT = new Date('2026-12-15T02:00:00Z');

describe('paymentWarnings', () => {
  it('AC-22 已取消 + paidAt 有值 + 一筆 PAID → 只有「已付款後取消」', () => {
    expect(paymentWarnings({ status: 'CANCELLED', paidAt: PAID_AT }, [{ status: 'PAID' }])).toEqual([
      CANCELLED_AFTER_PAID,
    ]);
  });

  it('AC-21 AC-28 已取消 + paidAt 是 null + 一筆 PAID → 只有「訂單已取消但收到付款」', () => {
    expect(
      paymentWarnings({ status: 'CANCELLED', paidAt: null }, [{ status: 'FAILED' }, { status: 'PAID' }]),
    ).toEqual([CANCELLED_PAID]);
  });

  it('AC-08 PAID 訂單、兩筆 PAID → 這張訂單收到 2 筆付款', () => {
    expect(
      paymentWarnings({ status: 'PAID', paidAt: PAID_AT }, [{ status: 'PAID' }, { status: 'PAID' }]),
    ).toEqual([duplicatePaid(2)]);
  });

  it('AC-08 三筆 PAID（夾著 FAILED、PENDING）→ 收到 3 筆付款', () => {
    expect(
      paymentWarnings({ status: 'SHIPPED', paidAt: PAID_AT }, [
        { status: 'PAID' },
        { status: 'FAILED' },
        { status: 'PAID' },
        { status: 'PENDING' },
        { status: 'PAID' },
      ]),
    ).toEqual([duplicatePaid(3)]);
  });

  it('AC-22 AC-08 (1)+(3)：已付款後取消 + 兩筆 PAID → 兩句、(1) 在前', () => {
    expect(
      paymentWarnings({ status: 'CANCELLED', paidAt: PAID_AT }, [{ status: 'PAID' }, { status: 'PAID' }]),
    ).toEqual([CANCELLED_AFTER_PAID, duplicatePaid(2)]);
  });

  it('AC-21 AC-08 (2)+(3)：未付款時取消 + 兩筆 PAID → 兩句、(2) 在前', () => {
    expect(
      paymentWarnings({ status: 'CANCELLED', paidAt: null }, [{ status: 'PAID' }, { status: 'PAID' }]),
    ).toEqual([CANCELLED_PAID, duplicatePaid(2)]);
  });

  it('R6 一筆 PAID 的正常訂單 → 沒有警告', () => {
    expect(paymentWarnings({ status: 'PAID', paidAt: PAID_AT }, [{ status: 'FAILED' }, { status: 'PAID' }])).toEqual(
      [],
    );
    expect(paymentWarnings({ status: 'COMPLETED', paidAt: PAID_AT }, [{ status: 'PAID' }])).toEqual([]);
  });

  it('R6 已取消、沒有付款（paidAt null）→ 沒有警告', () => {
    expect(paymentWarnings({ status: 'CANCELLED', paidAt: null }, [])).toEqual([]);
    expect(
      paymentWarnings({ status: 'CANCELLED', paidAt: null }, [{ status: 'PENDING' }, { status: 'FAILED' }]),
    ).toEqual([]);
  });

  it('R6 待付款、沒有付款 → 沒有警告', () => {
    expect(paymentWarnings({ status: 'PENDING_PAYMENT', paidAt: null }, [])).toEqual([]);
  });
});

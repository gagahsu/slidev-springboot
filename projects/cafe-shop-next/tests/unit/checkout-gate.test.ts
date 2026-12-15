// 005 T5 lib/ecpay/checkout-gate.ts：接綠界測試環境的正式網站不開放結帳（規格 R15、AC-20；004 R14；plan §3.6）。
// 這裡只測判斷函式；接到 POST /api/orders 和產生付款表單在 T6、T11。
import { describe, expect, it } from 'vitest';
import { assertCheckoutOpen, isCheckoutOpen } from '@/lib/ecpay/checkout-gate';
import { BizError } from '@/lib/http';

const STAGE_URL = 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5';
const PROD_URL = 'https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5';

describe('isCheckoutOpen', () => {
  it('AC-20 production + 綠界測試網址 → 關', () => {
    expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl: STAGE_URL })).toBe(false);
  });

  it('R15 production + 綠界正式網址 → 開', () => {
    expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl: PROD_URL })).toBe(true);
  });

  it('R15 preview + 測試網址 → 開', () => {
    expect(isCheckoutOpen({ vercelEnv: 'preview', cashierUrl: STAGE_URL })).toBe(true);
  });

  it('R15 development + 測試網址 → 開', () => {
    expect(isCheckoutOpen({ vercelEnv: 'development', cashierUrl: STAGE_URL })).toBe(true);
  });

  it('R15 沒有 VERCEL_ENV（本機）+ 測試網址 → 開', () => {
    expect(isCheckoutOpen({ vercelEnv: undefined, cashierUrl: STAGE_URL })).toBe(true);
    expect(isCheckoutOpen({ cashierUrl: STAGE_URL })).toBe(true);
  });
});

describe('assertCheckoutOpen', () => {
  it('AC-20 關閉時丟 503 線上購物即將開放', () => {
    let err: unknown;
    try {
      assertCheckoutOpen({ VERCEL_ENV: 'production', ECPAY_CASHIER_URL: STAGE_URL });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(BizError);
    expect((err as BizError).status).toBe(503);
    expect((err as BizError).message).toBe('線上購物即將開放');
  });

  it('R15 開的時候不丟錯', () => {
    expect(() => assertCheckoutOpen({ VERCEL_ENV: 'production', ECPAY_CASHIER_URL: PROD_URL })).not.toThrow();
    expect(() => assertCheckoutOpen({ VERCEL_ENV: 'preview', ECPAY_CASHIER_URL: STAGE_URL })).not.toThrow();
    expect(() => assertCheckoutOpen({ ECPAY_CASHIER_URL: STAGE_URL })).not.toThrow();
  });

  it('R15 沒傳參數時讀 process.env', () => {
    const saved = { VERCEL_ENV: process.env.VERCEL_ENV, ECPAY_CASHIER_URL: process.env.ECPAY_CASHIER_URL };
    try {
      process.env.VERCEL_ENV = 'production';
      process.env.ECPAY_CASHIER_URL = STAGE_URL;
      expect(() => assertCheckoutOpen()).toThrow('線上購物即將開放');
      process.env.ECPAY_CASHIER_URL = PROD_URL;
      expect(() => assertCheckoutOpen()).not.toThrow();
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});

// 005 T5 lib/ecpay/checkout-gate.ts：正式網站在確定接上綠界正式環境之前不開放結帳（規格 R15、AC-20；004 R14；plan §3.6）。
// 這裡只測判斷函式；接到 POST /api/orders 和產生付款表單在 T6、T11。
// T19（規格 v1.4）：production 只有付款網址是 https、沒有埠號、主機去掉結尾的點後剛好是 payment.ecpay.com.tw，
// 而且商店代號有設、不是 3002607 才開，其他一律關。原本「production + 正式網址 → 開」的測試補了一個
// 不是 3002607 的商店代號：這是規格條件變了（v1.4 R15），不是為了讓測試過去改預期值。
import { describe, expect, it } from 'vitest';
import { assertCheckoutOpen, isCheckoutOpen } from '@/lib/ecpay/checkout-gate';
import { BizError } from '@/lib/http';

const STAGE_URL = 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5';
const PROD_URL = 'https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5';
/** 正式商店代號的替身：只要不是測試商店 3002607 就好（不是真的商店代號） */
const PROD_MERCHANT = '3999999';
const TEST_MERCHANT = '3002607';

describe('isCheckoutOpen', () => {
  it('AC-20 production + 綠界測試網址 → 關', () => {
    expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl: STAGE_URL })).toBe(false);
  });

  it('R15 production + 綠界正式網址 + 不是 3002607 的商店代號 → 開', () => {
    expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl: PROD_URL, merchantId: PROD_MERCHANT })).toBe(true);
  });

  it('R15 production + 正式網址主機結尾多一個點（payment.ecpay.com.tw.）+ 正式商店代號 → 開', () => {
    expect(
      isCheckoutOpen({ vercelEnv: 'production', cashierUrl: 'https://payment.ecpay.com.tw./Cashier/AioCheckOut/V5', merchantId: PROD_MERCHANT }),
    ).toBe(true);
  });

  it('AC-20 production + 付款網址沒設（undefined、空字串）→ 關', () => {
    expect(isCheckoutOpen({ vercelEnv: 'production', merchantId: PROD_MERCHANT })).toBe(false);
    expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl: '', merchantId: PROD_MERCHANT })).toBe(false);
  });

  it('AC-20 production + 付款網址不是網址 → 關', () => {
    expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl: 'not a url', merchantId: PROD_MERCHANT })).toBe(false);
    expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl: 'payment.ecpay.com.tw/Cashier/AioCheckOut/V5', merchantId: PROD_MERCHANT })).toBe(false);
  });

  it('AC-20 production + 測試網址結尾多一個點（payment-stage.ecpay.com.tw.）→ 關', () => {
    expect(
      isCheckoutOpen({ vercelEnv: 'production', cashierUrl: 'https://payment-stage.ecpay.com.tw./Cashier/AioCheckOut/V5', merchantId: PROD_MERCHANT }),
    ).toBe(false);
  });

  it('AC-20 production + 別的主機（含只是開頭或結尾像正式網址的）→ 關', () => {
    for (const cashierUrl of [
      'https://example.com/Cashier/AioCheckOut/V5',
      'https://payment.ecpay.com.tw.evil.example/Cashier/AioCheckOut/V5',
      'https://evil-payment.ecpay.com.tw/Cashier/AioCheckOut/V5',
      'https://ecpay.com.tw/Cashier/AioCheckOut/V5',
      'https://payment.ecpay.com.tw../Cashier/AioCheckOut/V5',
    ]) {
      expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl, merchantId: PROD_MERCHANT }), cashierUrl).toBe(false);
    }
  });

  it('AC-20 production + 正式網址但不是 https → 關', () => {
    expect(
      isCheckoutOpen({ vercelEnv: 'production', cashierUrl: 'http://payment.ecpay.com.tw/Cashier/AioCheckOut/V5', merchantId: PROD_MERCHANT }),
    ).toBe(false);
  });

  it('AC-20 production + 正式網址帶埠號（含 :443）→ 關', () => {
    for (const cashierUrl of [
      'https://payment.ecpay.com.tw:443/Cashier/AioCheckOut/V5',
      'https://payment.ecpay.com.tw:8443/Cashier/AioCheckOut/V5',
      'https://payment.ecpay.com.tw.:443/Cashier/AioCheckOut/V5',
      'https://payment.ecpay.com.tw:/Cashier/AioCheckOut/V5',
    ]) {
      expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl, merchantId: PROD_MERCHANT }), cashierUrl).toBe(false);
    }
  });

  it('AC-20 production + 正式網址 + 商店代號是測試商店 3002607 → 關', () => {
    expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl: PROD_URL, merchantId: TEST_MERCHANT })).toBe(false);
  });

  it('AC-20 production + 正式網址 + 商店代號沒設（undefined、空字串）→ 關', () => {
    expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl: PROD_URL })).toBe(false);
    expect(isCheckoutOpen({ vercelEnv: 'production', cashierUrl: PROD_URL, merchantId: '' })).toBe(false);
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

  it('AC-20 production + 正式網址 + 測試商店 3002607 → 丟 503', () => {
    expect(() =>
      assertCheckoutOpen({ VERCEL_ENV: 'production', ECPAY_CASHIER_URL: PROD_URL, ECPAY_MERCHANT_ID: TEST_MERCHANT }),
    ).toThrow('線上購物即將開放');
  });

  it('R15 開的時候不丟錯', () => {
    expect(() =>
      assertCheckoutOpen({ VERCEL_ENV: 'production', ECPAY_CASHIER_URL: PROD_URL, ECPAY_MERCHANT_ID: PROD_MERCHANT }),
    ).not.toThrow();
    expect(() => assertCheckoutOpen({ VERCEL_ENV: 'preview', ECPAY_CASHIER_URL: STAGE_URL })).not.toThrow();
    expect(() => assertCheckoutOpen({ ECPAY_CASHIER_URL: STAGE_URL })).not.toThrow();
  });

  it('R15 沒傳參數時讀 process.env', () => {
    const saved = {
      VERCEL_ENV: process.env.VERCEL_ENV,
      ECPAY_CASHIER_URL: process.env.ECPAY_CASHIER_URL,
      ECPAY_MERCHANT_ID: process.env.ECPAY_MERCHANT_ID,
    };
    try {
      process.env.VERCEL_ENV = 'production';
      process.env.ECPAY_CASHIER_URL = STAGE_URL;
      process.env.ECPAY_MERCHANT_ID = PROD_MERCHANT;
      expect(() => assertCheckoutOpen()).toThrow('線上購物即將開放');
      process.env.ECPAY_CASHIER_URL = PROD_URL;
      expect(() => assertCheckoutOpen()).not.toThrow();
      process.env.ECPAY_MERCHANT_ID = TEST_MERCHANT;
      expect(() => assertCheckoutOpen()).toThrow('線上購物即將開放');
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});

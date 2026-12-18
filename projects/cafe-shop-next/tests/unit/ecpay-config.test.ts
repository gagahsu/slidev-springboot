// 005 T3 lib/ecpay/config.ts：綠界設定（規格 R8；plan §2）。
import { describe, expect, it } from 'vitest';
import { getEcpayConfig, isEcpayProduction } from '@/lib/ecpay/config';

// 每個值都不一樣、而且容易在錯誤訊息裡認出來（確認錯誤訊息不會印出值）
const FULL_ENV = {
  ECPAY_MERCHANT_ID: 'val-merchant-111',
  ECPAY_HASH_KEY: 'val-hashkey-222',
  ECPAY_HASH_IV: 'val-hashiv-333',
  ECPAY_CASHIER_URL: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
  ECPAY_QUERY_URL: 'https://payment-stage.ecpay.com.tw/Cashier/QueryTradeInfo/V5',
  PUBLIC_BASE_URL: 'https://val-base-444.example',
} as const;

const NAMES = Object.keys(FULL_ENV) as (keyof typeof FULL_ENV)[];

function errorOf(fn: () => unknown): Error {
  try {
    fn();
  } catch (e) {
    return e as Error;
  }
  throw new Error('預期要丟錯，結果沒有');
}

describe('getEcpayConfig', () => {
  it('R8 環境變數都有 → 回傳設定', () => {
    expect(getEcpayConfig({ ...FULL_ENV })).toEqual({
      merchantId: FULL_ENV.ECPAY_MERCHANT_ID,
      hashKey: FULL_ENV.ECPAY_HASH_KEY,
      hashIV: FULL_ENV.ECPAY_HASH_IV,
      cashierUrl: FULL_ENV.ECPAY_CASHIER_URL,
      queryUrl: FULL_ENV.ECPAY_QUERY_URL,
      publicBaseUrl: FULL_ENV.PUBLIC_BASE_URL,
    });
  });

  it.each(NAMES)('R8 缺 %s → 丟錯，訊息有變數名稱、沒有任何值', (name) => {
    const env: Record<string, string> = { ...FULL_ENV };
    delete env[name];
    const err = errorOf(() => getEcpayConfig(env));
    expect(err.message).toContain(name);
    for (const value of Object.values(FULL_ENV)) expect(err.message).not.toContain(value);
  });

  it.each(NAMES)('R8 %s 是空字串 → 當作沒設', (name) => {
    const err = errorOf(() => getEcpayConfig({ ...FULL_ENV, [name]: '' }));
    expect(err.message).toContain(name);
  });

  it('R8 缺兩個 → 兩個名稱都列出來', () => {
    const env: Record<string, string> = { ...FULL_ENV };
    delete env.ECPAY_HASH_KEY;
    delete env.ECPAY_QUERY_URL;
    const err = errorOf(() => getEcpayConfig(env));
    expect(err.message).toContain('ECPAY_HASH_KEY');
    expect(err.message).toContain('ECPAY_QUERY_URL');
  });

  it('R8 PUBLIC_BASE_URL 結尾的 / 拿掉（組 ReturnURL 時不會變成 //api）', () => {
    expect(getEcpayConfig({ ...FULL_ENV, PUBLIC_BASE_URL: 'https://x.example/' }).publicBaseUrl).toBe(
      'https://x.example',
    );
  });
});

// T19（規格 v1.4 R15）：取代 v1.3 的 isEcpayStage（「確定是測試網址才關」改成「確定是正式環境才開」）。
describe('isEcpayProduction', () => {
  const PROD_URL = 'https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5';
  const PROD_MERCHANT = '3999999'; // 不是 3002607 就好，不是真的商店代號

  it('R15 https + payment.ecpay.com.tw + 不是 3002607 的商店代號 → true', () => {
    expect(isEcpayProduction({ cashierUrl: PROD_URL, merchantId: PROD_MERCHANT })).toBe(true);
    expect(isEcpayProduction({ cashierUrl: 'https://PAYMENT.ecpay.com.tw/Cashier/AioCheckOut/V5', merchantId: PROD_MERCHANT })).toBe(true);
  });

  it('R15 主機結尾多一個點，去掉後比對 → true', () => {
    expect(isEcpayProduction({ cashierUrl: 'https://payment.ecpay.com.tw./Cashier/AioCheckOut/V5', merchantId: PROD_MERCHANT })).toBe(true);
  });

  it('R15 測試環境（含結尾多一個點）→ false', () => {
    expect(isEcpayProduction({ cashierUrl: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5', merchantId: PROD_MERCHANT })).toBe(false);
    expect(isEcpayProduction({ cashierUrl: 'https://payment-stage.ecpay.com.tw./Cashier/AioCheckOut/V5', merchantId: PROD_MERCHANT })).toBe(false);
  });

  it('R15 主機名稱只是包含正式主機的字樣 → false（比對整個主機名稱）', () => {
    expect(isEcpayProduction({ cashierUrl: 'https://payment.ecpay.com.tw.evil.example/x', merchantId: PROD_MERCHANT })).toBe(false);
  });

  it('R15 不是網址、空字串 → false', () => {
    expect(isEcpayProduction({ cashierUrl: 'not a url', merchantId: PROD_MERCHANT })).toBe(false);
    expect(isEcpayProduction({ cashierUrl: '', merchantId: PROD_MERCHANT })).toBe(false);
  });

  it('R15 不是 https、帶埠號（含 :443）→ false', () => {
    expect(isEcpayProduction({ cashierUrl: 'http://payment.ecpay.com.tw/Cashier/AioCheckOut/V5', merchantId: PROD_MERCHANT })).toBe(false);
    expect(isEcpayProduction({ cashierUrl: 'https://payment.ecpay.com.tw:443/Cashier/AioCheckOut/V5', merchantId: PROD_MERCHANT })).toBe(false);
    expect(isEcpayProduction({ cashierUrl: 'https://payment.ecpay.com.tw:8443/Cashier/AioCheckOut/V5', merchantId: PROD_MERCHANT })).toBe(false);
  });

  it('R15 商店代號是 3002607、沒設 → false', () => {
    expect(isEcpayProduction({ cashierUrl: PROD_URL, merchantId: '3002607' })).toBe(false);
    expect(isEcpayProduction({ cashierUrl: PROD_URL, merchantId: '' })).toBe(false);
    expect(isEcpayProduction({ cashierUrl: PROD_URL, merchantId: undefined })).toBe(false);
  });
});

// 005 T3 tests/helpers/ecpay.ts：確認測試工具本身沒錯（plan §5.3）。
// 注意：這個檔案用到的 HashKey/HashIV 是綠界文件公開的測試商店資料（TEST_ECPAY），不是本專案的密鑰（T-Q8）。
import { describe, expect, it } from 'vitest';
import { verifyCheckMacValue } from '@/lib/ecpay/checkmac';
import { signedBody, signedNotify, TEST_ECPAY, toFormBody } from '../helpers/ecpay';

const verify = (p: Record<string, string>) => verifyCheckMacValue(p, TEST_ECPAY.hashKey, TEST_ECPAY.hashIV);

describe('signedNotify', () => {
  it('R10 預設的通知用測試金鑰驗得過', () => {
    expect(verify(signedNotify())).toBe(true);
  });

  it('R10 預設是測試商店的一筆真實成功通知（/2878/ 的欄位）', () => {
    const n = signedNotify();
    expect(n.MerchantID).toBe(TEST_ECPAY.merchantId);
    expect(n.MerchantTradeNo).toMatch(/^CS\d{16}$/);
    expect(n.RtnCode).toBe('1');
    expect(n.SimulatePaid).toBe('0');
    expect(n.TradeAmt).toMatch(/^\d+$/);
    expect(n.PaymentDate).toMatch(/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/);
    for (const k of ['RtnMsg', 'TradeNo', 'PaymentType', 'TradeDate', 'CustomField1']) expect(n).toHaveProperty(k);
  });

  it('R10 覆寫欄位之後重新簽，一樣驗得過', () => {
    const n = signedNotify({ TradeAmt: '999', RtnCode: '10100248', MerchantTradeNo: 'CS2612151430001234' });
    expect(n.TradeAmt).toBe('999');
    expect(n.RtnCode).toBe('10100248');
    expect(verify(n)).toBe(true);
  });

  it('R10 簽好之後改一個欄位就驗不過（確認真的有簽）', () => {
    const n = signedNotify();
    expect(verify({ ...n, TradeAmt: `${n.TradeAmt}0` })).toBe(false);
  });

  it('R10 覆寫成 undefined 的欄位會被拿掉（測「沒有 SimulatePaid」用）', () => {
    const n = signedNotify({ SimulatePaid: undefined });
    expect(n).not.toHaveProperty('SimulatePaid');
    expect(verify(n)).toBe(true);
  });
});

describe('toFormBody / signedBody', () => {
  it('R10 toFormBody 用 URLSearchParams 解回來跟原本一樣（含空白、中文、符號）', () => {
    const params = { A: 'a b', B: '付款成功', C: "~'()*&=+#", D: '' };
    const parsed = Object.fromEntries(new URLSearchParams(toFormBody(params)));
    expect(parsed).toEqual(params);
  });

  it('R10 duplicate 的欄位名稱會出現兩次', () => {
    const body = toFormBody({ TradeAmt: '100', X: '1' }, { duplicate: { TradeAmt: '999' } });
    expect(new URLSearchParams(body).getAll('TradeAmt')).toEqual(['100', '999']);
  });

  it('R10 signedBody 加上檢查碼並轉成表單，解回來驗得過', () => {
    const body = signedBody({ MerchantID: TEST_ECPAY.merchantId, MerchantTradeNo: 'CS2612151430001234', X: 'a b' });
    const parsed = Object.fromEntries(new URLSearchParams(body));
    expect(parsed.CheckMacValue).toMatch(/^[0-9A-F]{64}$/);
    expect(verify(parsed)).toBe(true);
  });
});

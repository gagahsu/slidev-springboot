// 005 T4 lib/ecpay/form.ts：送綠界的表單欄位（規格 R1、R6、R13；plan §3.3）。
// 注意：TEST_ECPAY 的 HashKey/HashIV 是綠界文件公開的測試商店資料，不是本專案的密鑰（T-Q8）。
import { describe, expect, it } from 'vitest';
import { verifyCheckMacValue } from '@/lib/ecpay/checkmac';
import { buildCheckoutFields } from '@/lib/ecpay/form';
import { buildItemName } from '@/lib/ecpay/item-name';
import { TEST_ECPAY } from '../helpers/ecpay';

const items = [
  { productName: '耶加雪菲', variantName: '半磅', quantity: 2 },
  { productName: '濾掛包綜合', variantName: '10 入', quantity: 1 },
];

const input = {
  merchantTradeNo: 'CS2612150005091234',
  totalAmount: 1360,
  tradeDate: new Date('2026-12-14T16:05:09Z'), // 台北 2026-12-15 00:05:09
  items,
};

describe('buildCheckoutFields', () => {
  it('R13 欄位齊全，沒有多的欄位', () => {
    const fields = buildCheckoutFields(TEST_ECPAY, input);
    expect(Object.keys(fields).sort()).toEqual(
      [
        'MerchantID',
        'MerchantTradeNo',
        'MerchantTradeDate',
        'PaymentType',
        'TotalAmount',
        'TradeDesc',
        'ItemName',
        'ReturnURL',
        'OrderResultURL',
        'ChoosePayment',
        'EncryptType',
        'UnionPay',
        'CheckMacValue',
      ].sort(),
    );
  });

  it('R13 固定值：PaymentType=aio、ChoosePayment=Credit、UnionPay=2、EncryptType=1', () => {
    const fields = buildCheckoutFields(TEST_ECPAY, input);
    expect(fields.PaymentType).toBe('aio');
    expect(fields.ChoosePayment).toBe('Credit');
    expect(fields.UnionPay).toBe('2');
    expect(fields.EncryptType).toBe('1');
    expect(fields.TradeDesc).toBe('轉角咖啡線上商店');
  });

  it('R1 商店代號、付款編號、金額、ItemName 來自傳入的資料', () => {
    const fields = buildCheckoutFields(TEST_ECPAY, input);
    expect(fields.MerchantID).toBe('3002607');
    expect(fields.MerchantTradeNo).toBe('CS2612150005091234');
    expect(fields.TotalAmount).toBe('1360');
    expect(fields.ItemName).toBe(buildItemName(items));
  });

  it('R1 MerchantTradeDate 是台北時間 yyyy/MM/dd HH:mm:ss', () => {
    const fields = buildCheckoutFields(TEST_ECPAY, input);
    expect(fields.MerchantTradeDate).toBe('2026/12/15 00:05:09');
  });

  it('ReturnURL 和 OrderResultURL 用 PUBLIC_BASE_URL，而且不同', () => {
    const fields = buildCheckoutFields(TEST_ECPAY, input);
    expect(fields.ReturnURL).toBe('http://localhost:3000/api/payments/ecpay/notify');
    expect(fields.OrderResultURL).toBe('http://localhost:3000/api/payments/ecpay/result');
    expect(fields.ReturnURL).not.toBe(fields.OrderResultURL);
  });

  it('沒有 NeedExtraPaidInfo、ClientBackURL', () => {
    const fields = buildCheckoutFields(TEST_ECPAY, input);
    expect(fields).not.toHaveProperty('NeedExtraPaidInfo');
    expect(fields).not.toHaveProperty('ClientBackURL');
  });

  it('R2 CheckMacValue 用 verifyCheckMacValue 驗得過', () => {
    const fields = buildCheckoutFields(TEST_ECPAY, input);
    expect(fields.CheckMacValue).toMatch(/^[0-9A-F]{64}$/);
    expect(verifyCheckMacValue(fields, TEST_ECPAY.hashKey, TEST_ECPAY.hashIV)).toBe(true);
    // 換一把金鑰就驗不過（確認真的有用傳入的金鑰簽）
    expect(verifyCheckMacValue(fields, 'otherHashKey0000', TEST_ECPAY.hashIV)).toBe(false);
  });
});

// 005 T1 lib/ecpay/checkmac.ts：綠界檢查碼（規格 R2、AC-01；plan §3.1、§3.2）。
// 注意：這個檔案裡的 HashKey/HashIV（pwFHCqoQZGmho4w6 / EkRm7iFT261dpevs）是綠界文件
// （https://developers.ecpay.com.tw/2902/）的公開範例，不是本專案的密鑰（T-Q8、security-checklist S5 例外）。
import { describe, expect, it } from 'vitest';
import {
  computeCheckMacValue,
  ecpayUrlEncode,
  macSourceString,
  sortedParamString,
  verifyCheckMacValue,
} from '@/lib/ecpay/checkmac';

const HASH_KEY = 'pwFHCqoQZGmho4w6';
const HASH_IV = 'EkRm7iFT261dpevs';

// /2902/ 範例參數（順序照頁面上「排序前」的那一串）
const EXAMPLE = {
  TradeDesc: '促銷方案',
  PaymentType: 'aio',
  MerchantTradeDate: '2023/03/12 15:30:23',
  MerchantTradeNo: 'ecpay20230312153023',
  MerchantID: '3002607',
  ReturnURL: 'https://www.ecpay.com.tw/receive.php',
  ItemName: 'Apple iphone 15',
  TotalAmount: '30000',
  ChoosePayment: 'ALL',
  EncryptType: '1',
};

const AC01_EXPECTED = '6C51C9E6888DE861FD62FB1DD17029FC742634498FD813DC43D4243B5685B840';

// 以下四個字串從 https://developers.ecpay.com.tw/2902/「檢核碼計算順序」逐字複製（2026-12-15）
const STEP1_SORTED =
  'ChoosePayment=ALL&EncryptType=1&ItemName=Apple iphone 15&MerchantID=3002607&MerchantTradeDate=2023/03/12 15:30:23&MerchantTradeNo=ecpay20230312153023&PaymentType=aio&ReturnURL=https://www.ecpay.com.tw/receive.php&TotalAmount=30000&TradeDesc=促銷方案';
const STEP2_WITH_KEY_IV =
  'HashKey=pwFHCqoQZGmho4w6&ChoosePayment=ALL&EncryptType=1&ItemName=Apple iphone 15&MerchantID=3002607&MerchantTradeDate=2023/03/12 15:30:23&MerchantTradeNo=ecpay20230312153023&PaymentType=aio&ReturnURL=https://www.ecpay.com.tw/receive.php&TotalAmount=30000&TradeDesc=促銷方案&HashIV=EkRm7iFT261dpevs';
const STEP3_URL_ENCODED =
  'HashKey%3dpwFHCqoQZGmho4w6%26ChoosePayment%3dALL%26EncryptType%3d1%26ItemName%3dApple+iphone+15%26MerchantID%3d3002607%26MerchantTradeDate%3d2023%2f03%2f12+15%3a30%3a23%26MerchantTradeNo%3decpay20230312153023%26PaymentType%3daio%26ReturnURL%3dhttps%3a%2f%2fwww.ecpay.com.tw%2freceive.php%26TotalAmount%3d30000%26TradeDesc%3d%e4%bf%83%e9%8a%b7%e6%96%b9%e6%a1%88%26HashIV%3dEkRm7iFT261dpevs';
const STEP4_LOWERCASED =
  'hashkey%3dpwfhcqoqzgmho4w6%26choosepayment%3dall%26encrypttype%3d1%26itemname%3dapple+iphone+15%26merchantid%3d3002607%26merchanttradedate%3d2023%2f03%2f12+15%3a30%3a23%26merchanttradeno%3decpay20230312153023%26paymenttype%3daio%26returnurl%3dhttps%3a%2f%2fwww.ecpay.com.tw%2freceive.php%26totalamount%3d30000%26tradedesc%3d%e4%bf%83%e9%8a%b7%e6%96%b9%e6%a1%88%26hashiv%3dekrm7ift261dpevs';

describe('AC-01 官方檢查碼範例（/2902/）', () => {
  it('AC-01 官方檢查碼範例', () => {
    expect(computeCheckMacValue(EXAMPLE, HASH_KEY, HASH_IV)).toBe(AC01_EXPECTED);
  });

  it('AC-01 第 1 步：排序後', () => {
    expect(sortedParamString(EXAMPLE)).toBe(STEP1_SORTED);
  });

  it('AC-01 第 2 步：加上 HashKey/HashIV', () => {
    expect(macSourceString(EXAMPLE, HASH_KEY, HASH_IV)).toBe(STEP2_WITH_KEY_IV);
  });

  it('AC-01 第 3 步：URL encode 後', () => {
    expect(ecpayUrlEncode(STEP2_WITH_KEY_IV)).toBe(STEP3_URL_ENCODED);
  });

  it('AC-01 第 4 步：轉小寫後', () => {
    expect(ecpayUrlEncode(STEP2_WITH_KEY_IV).toLowerCase()).toBe(STEP4_LOWERCASED);
  });

  it('AC-01 官方範例驗得過', () => {
    expect(verifyCheckMacValue({ ...EXAMPLE, CheckMacValue: AC01_EXPECTED }, HASH_KEY, HASH_IV)).toBe(true);
  });
});

// https://developers.ecpay.com.tw/2904/ URLEncode 轉換表，預期值是「.NET URLEncode 結果」那一欄（2026-12-15）。
// 頁面排版把幾個字元換掉了，這裡用原本的字元：第一列顯示成「–」（%2d → `-`）、
// `<` 那格是空的（%3c → `<`）、引號顯示成彎引號（%27 → `'`、%22 → `"`）。`%` 在表上出現兩次，只列一次。
const NET_URLENCODE_TABLE: Array<[string, string]> = [
  ['-', '-'],
  ['_', '_'],
  ['.', '.'],
  ['!', '!'],
  ['~', '%7e'],
  ['*', '*'],
  ['(', '('],
  [')', ')'],
  [' ', '+'],
  ['@', '%40'],
  ['#', '%23'],
  ['$', '%24'],
  ['%', '%25'],
  ['^', '%5e'],
  ['&', '%26'],
  ['=', '%3d'],
  ['+', '%2b'],
  [';', '%3b'],
  ['?', '%3f'],
  ['/', '%2f'],
  ['\\', '%5c'],
  ['>', '%3e'],
  ['<', '%3c'],
  ['`', '%60'],
  ['[', '%5b'],
  [']', '%5d'],
  ['{', '%7b'],
  ['}', '%7d'],
  [':', '%3a'],
  ["'", '%27'],
  ['"', '%22'],
  [',', '%2c'],
  ['|', '%7c'],
];

describe('R2 URLEncode 轉換表（/2904/ .NET 欄）', () => {
  it.each(NET_URLENCODE_TABLE)('R2 URLEncode 轉換表 %j → %j', (ch, expected) => {
    expect(ecpayUrlEncode(ch)).toBe(expected);
  });
});

describe('R2 檢查碼性質', () => {
  it('R2 欄位順序打亂結果相同', () => {
    const reversed = Object.fromEntries(Object.entries(EXAMPLE).reverse());
    const shuffled = {
      EncryptType: EXAMPLE.EncryptType,
      MerchantID: EXAMPLE.MerchantID,
      ItemName: EXAMPLE.ItemName,
      TradeDesc: EXAMPLE.TradeDesc,
      ChoosePayment: EXAMPLE.ChoosePayment,
      ReturnURL: EXAMPLE.ReturnURL,
      TotalAmount: EXAMPLE.TotalAmount,
      MerchantTradeNo: EXAMPLE.MerchantTradeNo,
      PaymentType: EXAMPLE.PaymentType,
      MerchantTradeDate: EXAMPLE.MerchantTradeDate,
    };
    expect(computeCheckMacValue(reversed, HASH_KEY, HASH_IV)).toBe(AC01_EXPECTED);
    expect(computeCheckMacValue(shuffled, HASH_KEY, HASH_IV)).toBe(AC01_EXPECTED);
  });

  it('R2 改一個字元結果不同', () => {
    expect(computeCheckMacValue({ ...EXAMPLE, TotalAmount: '30001' }, HASH_KEY, HASH_IV)).not.toBe(AC01_EXPECTED);
    expect(computeCheckMacValue(EXAMPLE, HASH_KEY.replace('p', 'q'), HASH_IV)).not.toBe(AC01_EXPECTED);
  });

  it('R2 少一個欄位結果不同', () => {
    const { EncryptType: _omit, ...rest } = EXAMPLE;
    void _omit;
    expect(computeCheckMacValue(rest, HASH_KEY, HASH_IV)).not.toBe(AC01_EXPECTED);
  });

  it('R2 CheckMacValue 本身不參與計算', () => {
    expect(computeCheckMacValue({ ...EXAMPLE, CheckMacValue: 'ANYTHING' }, HASH_KEY, HASH_IV)).toBe(AC01_EXPECTED);
    expect(sortedParamString({ ...EXAMPLE, CheckMacValue: 'ANYTHING' })).toBe(STEP1_SORTED);
  });

  it('R2 空字串欄位有參與計算', () => {
    const withEmpty = { ...EXAMPLE, CustomField1: '' };
    expect(sortedParamString(withEmpty)).toContain('&CustomField1=&');
    expect(computeCheckMacValue(withEmpty, HASH_KEY, HASH_IV)).not.toBe(AC01_EXPECTED);
  });

  it('R2 產生訂單、付款通知、查詢訂單的欄位名稱：分大小寫和不分大小寫排序結果相同', () => {
    // plan §3.3（產生訂單）、§4（付款通知，/2878/）、§3.5（查詢訂單，/2890/ 請求與回應）
    const names = [
      // 產生訂單
      'MerchantID', 'MerchantTradeNo', 'MerchantTradeDate', 'PaymentType', 'TotalAmount', 'TradeDesc',
      'ItemName', 'ReturnURL', 'OrderResultURL', 'ChoosePayment', 'EncryptType', 'UnionPay',
      // 付款通知
      'StoreID', 'RtnCode', 'RtnMsg', 'TradeNo', 'TradeAmt', 'PaymentDate', 'PaymentTypeChargeFee',
      'TradeDate', 'PlatformID', 'SimulatePaid', 'CustomField1', 'CustomField2', 'CustomField3', 'CustomField4',
      // 查詢訂單
      'TimeStamp', 'TradeStatus', 'HandlingCharge',
    ];
    const caseSensitive = [...names].sort();
    const caseInsensitive = [...names].sort((a, b) => {
      const x = a.toLowerCase();
      const y = b.toLowerCase();
      return x < y ? -1 : x > y ? 1 : 0;
    });
    expect(caseInsensitive).toEqual(caseSensitive);

    const params = Object.fromEntries(names.map((n) => [n, 'v']));
    const order = sortedParamString(params)
      .split('&')
      .map((kv) => kv.split('=')[0]);
    expect(order).toEqual(caseSensitive);
  });
});

describe('R2 verifyCheckMacValue', () => {
  it('R2 小寫的值也驗得過', () => {
    expect(
      verifyCheckMacValue({ ...EXAMPLE, CheckMacValue: AC01_EXPECTED.toLowerCase() }, HASH_KEY, HASH_IV),
    ).toBe(true);
  });

  it('R2 欄位被改過（檢查碼沒重算）→ false', () => {
    expect(
      verifyCheckMacValue({ ...EXAMPLE, TotalAmount: '1', CheckMacValue: AC01_EXPECTED }, HASH_KEY, HASH_IV),
    ).toBe(false);
  });

  it('R2 不是 64 個十六進位字元 → false', () => {
    const nonHex = 'G' + AC01_EXPECTED.slice(1);
    expect(nonHex).toHaveLength(64);
    expect(verifyCheckMacValue({ ...EXAMPLE, CheckMacValue: nonHex }, HASH_KEY, HASH_IV)).toBe(false);
  });

  it('R2 長度不同 → false', () => {
    expect(verifyCheckMacValue({ ...EXAMPLE, CheckMacValue: AC01_EXPECTED.slice(0, 63) }, HASH_KEY, HASH_IV)).toBe(false);
    expect(verifyCheckMacValue({ ...EXAMPLE, CheckMacValue: AC01_EXPECTED + '0' }, HASH_KEY, HASH_IV)).toBe(false);
  });

  it('R2 沒有 CheckMacValue → false', () => {
    expect(verifyCheckMacValue(EXAMPLE, HASH_KEY, HASH_IV)).toBe(false);
  });
});

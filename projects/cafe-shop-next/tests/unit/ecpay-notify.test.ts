// 005 T5 lib/ecpay/notify.ts：付款通知的解析（規格 R3、R4、「通知的回應」表；plan §4.1、§4.3）。
// 這裡只測純函式；接到 route、碰資料庫的部分在 T7、T8 的 tests/integration/payment-notify.test.ts。
import { describe, expect, it } from 'vitest';
import {
  NOTIFY_AMOUNT_ERROR,
  NOTIFY_FORMAT_ERROR,
  NOTIFY_MAC_ERROR,
  NOTIFY_NOT_FOUND,
  NOTIFY_OK,
  NOTIFY_SYSTEM_ERROR,
  notifyFields,
  parseFormBody,
  parsePaymentDate,
} from '@/lib/ecpay/notify';
import { signedNotify, toFormBody } from '../helpers/ecpay';

describe('parseFormBody', () => {
  it('R3 ① 一般的表單 → 每個欄位一個值', () => {
    expect(parseFormBody('MerchantID=3002607&RtnCode=1&StoreID=')).toEqual({
      MerchantID: '3002607',
      RtnCode: '1',
      StoreID: '',
    });
  });

  it('R3 ① 簽好的通知轉成表單再解析回來，內容一樣', () => {
    const params = signedNotify();
    expect(parseFormBody(toFormBody(params))).toEqual(params);
  });

  it('R3 ① 同一個欄位名稱出現兩次 → 拒絕（null）', () => {
    expect(parseFormBody('TradeAmt=1&TradeAmt=999')).toBeNull();
    const body = toFormBody(signedNotify(), { duplicate: { TradeAmt: '999' } });
    expect(parseFormBody(body)).toBeNull();
  });

  it('R3 ① 同一個欄位名稱出現兩次、值也一樣 → 一樣拒絕', () => {
    expect(parseFormBody('RtnCode=1&RtnCode=1')).toBeNull();
  });

  // T20（T15-F4）：用 {} 收欄位時，`__proto__` 會被當成設定原型而不是欄位，出現兩次也擋不到
  it('R3 ① `__proto__` 出現兩次 → 拒絕（null），跟其他重複欄位一樣', () => {
    expect(parseFormBody('a=1&__proto__=x&__proto__=y')).toBeNull();
    expect(parseFormBody('__proto__=x&MerchantID=3002607&__proto__=x')).toBeNull();
  });

  it('R3 ① `__proto__` 出現一次 → 當成一般欄位解析出來', () => {
    const params = parseFormBody('a=1&__proto__=x');
    expect(params).not.toBeNull();
    expect(Object.hasOwn(params!, '__proto__')).toBe(true);
    expect(params!['__proto__']).toBe('x');
    expect(params!.a).toBe('1');
    expect(Object.keys(params!)).toEqual(['a', '__proto__']);
  });

  it('R3 ① 解析結果沒有原型：`constructor`、`toString` 這類名稱也只是一般欄位', () => {
    const params = parseFormBody('constructor=c&toString=t&hasOwnProperty=h');
    expect(params).not.toBeNull();
    expect(Object.getPrototypeOf(params)).toBeNull();
    expect(Object.keys(params!)).toEqual(['constructor', 'toString', 'hasOwnProperty']);
    expect(parseFormBody('constructor=a&constructor=b')).toBeNull();
  });

  it('R3 ① `+` 和 `%20` 都解成空白', () => {
    expect(parseFormBody('RtnMsg=a+b%20c')).toEqual({ RtnMsg: 'a b c' });
  });

  it('R3 ① 中文用 UTF-8 percent-encoding 解回來', () => {
    expect(parseFormBody('RtnMsg=%E4%BA%A4%E6%98%93%E6%88%90%E5%8A%9F')).toEqual({ RtnMsg: '交易成功' });
  });
});

describe('notifyFields', () => {
  it('R3 ④ 正確的通知 → 轉成數字、SimulatePaid 是 0', () => {
    const r = notifyFields.safeParse(signedNotify());
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({
      MerchantID: '3002607',
      MerchantTradeNo: 'CS2612151430001234',
      RtnCode: 1,
      RtnMsg: '交易成功',
      TradeNo: '2412151430123456',
      TradeAmt: 500,
      PaymentDate: '2026/12/15 14:31:05',
      PaymentType: 'Credit_CreditCard',
      SimulatePaid: 0,
    });
  });

  it('R3 ④ SimulatePaid=1 → 1', () => {
    const r = notifyFields.safeParse(signedNotify({ SimulatePaid: '1' }));
    expect(r.success).toBe(true);
    expect(r.data?.SimulatePaid).toBe(1);
  });

  it('R3 ④ 沒有 SimulatePaid → 當 0', () => {
    const r = notifyFields.safeParse(signedNotify({ SimulatePaid: undefined }));
    expect(r.success).toBe(true);
    expect(r.data?.SimulatePaid).toBe(0);
  });

  it('R3 ④ RtnCode = 10300066 → 數字 10300066', () => {
    const r = notifyFields.safeParse(signedNotify({ RtnCode: '10300066' }));
    expect(r.success).toBe(true);
    expect(r.data?.RtnCode).toBe(10300066);
  });

  it.each([
    ['TradeAmt', 'abc'],
    ['TradeAmt', ''],
    ['TradeAmt', '1.5'],
    ['TradeAmt', '-500'],
    ['TradeAmt', '1e3'],
    ['TradeAmt', '99999999999999999999'],
    ['RtnCode', 'abc'],
    ['RtnCode', ''],
    ['SimulatePaid', '2'],
    ['SimulatePaid', ''],
    ['MerchantTradeNo', 'CS261215143000123'],
    ['MerchantTradeNo', 'CS26121514300012345'],
    ['MerchantTradeNo', 'cs2612151430001234'],
    ['MerchantTradeNo', 'XX2612151430001234'],
    ['MerchantTradeNo', 'CS261215143000123A'],
    ['MerchantTradeNo', ''],
  ])('R3 ④ %s=%j → 格式錯', (field, value) => {
    expect(notifyFields.safeParse(signedNotify({ [field]: value })).success).toBe(false);
  });

  it.each(['MerchantTradeNo', 'RtnCode', 'TradeAmt', 'MerchantID'])('R3 ④ 沒有 %s → 格式錯', (field) => {
    expect(notifyFields.safeParse(signedNotify({ [field]: undefined })).success).toBe(false);
  });
});

describe('parsePaymentDate', () => {
  it('R4 `2026/12/15 00:30:00`（台灣時間）→ UTC 2026-12-14T16:30:00Z', () => {
    expect(parsePaymentDate('2026/12/15 00:30:00')?.toISOString()).toBe('2026-12-14T16:30:00.000Z');
  });

  it('R4 `2026/12/15 14:31:05` → UTC 2026-12-15T06:31:05Z', () => {
    expect(parsePaymentDate('2026/12/15 14:31:05')?.toISOString()).toBe('2026-12-15T06:31:05.000Z');
  });

  it.each([
    '',
    '2026-12-15 00:30:00',
    '2026/12/15T00:30:00',
    '2026/12/15',
    '2026/12/15 0:30:00',
    '2026/13/01 00:00:00',
    '2026/02/30 00:00:00',
    '2026/12/15 24:00:00',
    '2026/12/15 23:60:00',
    ' 2026/12/15 00:30:00',
    '2026/12/15 00:30:00 ',
    'abc',
  ])('R4 格式不對 %j → null', (s) => {
    expect(parsePaymentDate(s)).toBeNull();
  });
});

describe('通知的回應字串（規格「通知的回應」表）', () => {
  it('R3 回應字串跟規格的表一字不差', () => {
    expect(NOTIFY_OK).toBe('1|OK');
    expect(NOTIFY_MAC_ERROR).toBe('0|CheckMacValue Error');
    expect(NOTIFY_FORMAT_ERROR).toBe('0|Format Error');
    expect(NOTIFY_NOT_FOUND).toBe('0|Payment Not Found');
    expect(NOTIFY_AMOUNT_ERROR).toBe('0|Amount Error');
    expect(NOTIFY_SYSTEM_ERROR).toBe('0|Error');
  });
});

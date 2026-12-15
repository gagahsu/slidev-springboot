// 005 T3 綠界測試工具（plan §2、§5.3）。
// 注意：這個檔案裡的 HashKey/HashIV（pwFHCqoQZGmho4w6 / EkRm7iFT261dpevs）和商店代號 3002607 是綠界文件
// （https://developers.ecpay.com.tw/2856/）公開的測試商店資料，不是本專案的密鑰（T-Q8、security-checklist S5 例外）。
import { computeCheckMacValue, type EcpayParams } from '@/lib/ecpay/checkmac';

export const TEST_ECPAY = {
  merchantId: '3002607',
  hashKey: 'pwFHCqoQZGmho4w6',
  hashIV: 'EkRm7iFT261dpevs',
  cashierUrl: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
  queryUrl: 'https://payment-stage.ecpay.com.tw/Cashier/QueryTradeInfo/V5',
  publicBaseUrl: 'http://localhost:3000',
} as const;

/** 環境變數名稱 → 測試商店的值（tests/integration/setup.ts 用） */
export const TEST_ECPAY_ENV = {
  ECPAY_MERCHANT_ID: TEST_ECPAY.merchantId,
  ECPAY_HASH_KEY: TEST_ECPAY.hashKey,
  ECPAY_HASH_IV: TEST_ECPAY.hashIV,
  ECPAY_CASHIER_URL: TEST_ECPAY.cashierUrl,
  ECPAY_QUERY_URL: TEST_ECPAY.queryUrl,
  PUBLIC_BASE_URL: TEST_ECPAY.publicBaseUrl,
} as const;

/** 用測試金鑰加上 CheckMacValue（原本的 CheckMacValue 不參與計算，會被換掉）。 */
export function sign(params: EcpayParams): EcpayParams {
  const { CheckMacValue: _ignored, ...rest } = params;
  return { ...rest, CheckMacValue: computeCheckMacValue(rest, TEST_ECPAY.hashKey, TEST_ECPAY.hashIV) };
}

/**
 * 一筆簽好的付款通知（/2878/ 付款結果通知的欄位）；預設是測試商店的真實成功通知。
 * overrides 的值是 undefined → 拿掉那個欄位（例如測「沒有 SimulatePaid」）。覆寫之後才簽。
 */
export function signedNotify(overrides: Partial<Record<string, string | undefined>> = {}): EcpayParams {
  const base: Record<string, string | undefined> = {
    MerchantID: TEST_ECPAY.merchantId,
    MerchantTradeNo: 'CS2612151430001234',
    StoreID: '',
    RtnCode: '1',
    RtnMsg: '交易成功',
    TradeNo: '2412151430123456',
    TradeAmt: '500',
    PaymentDate: '2026/12/15 14:31:05',
    PaymentType: 'Credit_CreditCard',
    PaymentTypeChargeFee: '12',
    TradeDate: '2026/12/15 14:30:00',
    PlatformID: '',
    SimulatePaid: '0',
    CustomField1: '',
    CustomField2: '',
    CustomField3: '',
    CustomField4: '',
    ...overrides,
  };
  const params: EcpayParams = {};
  for (const [k, v] of Object.entries(base)) if (v !== undefined) params[k] = v;
  return sign(params);
}

/**
 * 一筆簽好的「查詢訂單」回應（/2890/ 的回傳欄位）；預設是已付款（TradeStatus=1）。
 * 回應格式還沒確認（plan §3.5），T17 依 T16 收集的原文改。overrides 的值是 undefined → 拿掉那個欄位。
 */
export function signedQueryResponse(overrides: Partial<Record<string, string | undefined>> = {}): EcpayParams {
  const base: Record<string, string | undefined> = {
    MerchantID: TEST_ECPAY.merchantId,
    MerchantTradeNo: 'CS2612151430001234',
    StoreID: '',
    TradeNo: '2412151430123456',
    TradeAmt: '500',
    PaymentDate: '2026/12/15 14:31:05',
    PaymentType: 'Credit_CreditCard',
    HandlingCharge: '0',
    PaymentTypeChargeFee: '12',
    TradeDate: '2026/12/15 14:30:00',
    TradeStatus: '1',
    ItemName: '耶加雪菲 半磅 x 1',
    CustomField1: '',
    CustomField2: '',
    CustomField3: '',
    CustomField4: '',
    ...overrides,
  };
  const params: EcpayParams = {};
  for (const [k, v] of Object.entries(base)) if (v !== undefined) params[k] = v;
  return sign(params);
}

/** 轉成 application/x-www-form-urlencoded；duplicate 的欄位接在最後面（同一個欄位名稱出現兩次）。 */
export function toFormBody(params: EcpayParams, opts: { duplicate?: EcpayParams } = {}): string {
  const sp = new URLSearchParams(params);
  for (const [k, v] of Object.entries(opts.duplicate ?? {})) sp.append(k, v);
  return sp.toString();
}

/** 簽好再轉成表單 body。 */
export function signedBody(params: EcpayParams): string {
  return toFormBody(sign(params));
}

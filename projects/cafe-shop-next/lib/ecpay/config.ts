// 005 T3 綠界設定（規格 R8；plan §2）。
// 只在伺服器用：不用 NEXT_PUBLIC_ 開頭（constitution §4）。缺設定時丟一般 Error（→ 500），
// 訊息只寫哪幾個變數沒設，**不印任何值**（security-checklist S5、S12）。
export type EcpayConfig = {
  merchantId: string;
  hashKey: string;
  hashIV: string;
  cashierUrl: string;
  queryUrl: string;
  publicBaseUrl: string;
};

const ENV_NAMES = {
  merchantId: 'ECPAY_MERCHANT_ID',
  hashKey: 'ECPAY_HASH_KEY',
  hashIV: 'ECPAY_HASH_IV',
  cashierUrl: 'ECPAY_CASHIER_URL',
  queryUrl: 'ECPAY_QUERY_URL',
  publicBaseUrl: 'PUBLIC_BASE_URL',
} as const satisfies Record<keyof EcpayConfig, string>;

/** 綠界測試環境付款網址的主機（/2856/）。 */
const STAGE_HOST = 'payment-stage.ecpay.com.tw';

/** 讀綠界設定；空字串當作沒設。env 給測試注入用。 */
export function getEcpayConfig(env: Record<string, string | undefined> = process.env): EcpayConfig {
  const missing = Object.values(ENV_NAMES).filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`綠界設定缺少環境變數：${missing.join(', ')}`);
  }
  const read = (key: keyof EcpayConfig) => env[ENV_NAMES[key]] as string;
  return {
    merchantId: read('merchantId'),
    hashKey: read('hashKey'),
    hashIV: read('hashIV'),
    cashierUrl: read('cashierUrl'),
    queryUrl: read('queryUrl'),
    // 組 ReturnURL 時用 `${publicBaseUrl}/api/...`，結尾的 / 拿掉
    publicBaseUrl: read('publicBaseUrl').replace(/\/+$/, ''),
  };
}

/** 付款網址是不是綠界測試環境（R15）：比對整個主機名稱；不是網址 → false。 */
export function isEcpayStage(config: Pick<EcpayConfig, 'cashierUrl'>): boolean {
  try {
    return new URL(config.cashierUrl).hostname === STAGE_HOST;
  } catch {
    return false;
  }
}

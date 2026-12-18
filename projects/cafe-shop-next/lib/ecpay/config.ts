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

/** 綠界正式環境付款網址的主機（plan §5.5）。 */
const PRODUCTION_HOST = 'payment.ecpay.com.tw';

/** 綠界測試商店的商店代號（/2856/）。 */
export const ECPAY_TEST_MERCHANT_ID = '3002607';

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

/**
 * 是不是確定接上綠界正式環境（規格 v1.4 R15；plan §3.6；T19）。全部成立才是 true，其他一律 false：
 * - 付款網址解得出來、`https`、沒有指定埠號（`:443` 也算指定）；
 * - 主機去掉結尾的點之後剛好是 payment.ecpay.com.tw；
 * - 商店代號有設、而且不是測試商店 3002607。
 * 取代 v1.3 的 isEcpayStage（「確定是測試網址才關」：網址沒設、打錯、結尾多一個點時開關是開的，T15-F3）。
 */
export function isEcpayProduction(config: { cashierUrl?: string; merchantId?: string }): boolean {
  const { cashierUrl, merchantId } = config;
  if (!merchantId || merchantId === ECPAY_TEST_MERCHANT_ID) return false;
  if (!cashierUrl) return false;
  let url: URL;
  try {
    url = new URL(cashierUrl);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.port !== '') return false;
  // URL 會把 https 的 :443 正規化成空字串，所以再看原本的字串：主機後面不能有 `:`（不能帶埠號）
  const authority = cashierUrl.trim().replace(/^https:\/\//i, '').split(/[/?#\\]/)[0];
  if (authority.slice(authority.lastIndexOf('@') + 1).includes(':')) return false;
  return url.hostname.replace(/\.$/, '') === PRODUCTION_HOST;
}

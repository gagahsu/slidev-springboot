// 005 T1 綠界檢查碼 CheckMacValue（規格 R2、AC-01；plan §3.1）。
// 純函式：不讀環境變數、不碰資料庫。HashKey / HashIV 由呼叫端傳入。
import { createHash, timingSafeEqual } from 'node:crypto';

export type EcpayParams = Record<string, string>;

const MAC_FIELD = 'CheckMacValue';

/**
 * 綠界的 .NET 風格 URL encode（https://developers.ecpay.com.tw/2904/）。
 * encodeURIComponent 本來就不編碼 `- _ . ! ~ * ' ( )`；另外把空白換成 `+`、`~` → `%7e`、`'` → `%27`。
 * 十六進位用小寫，跟 /2902/ 範例「URL encode 後」的字串一致（.NET 的輸出是小寫）。
 */
export function ecpayUrlEncode(s: string): string {
  return encodeURIComponent(s)
    .replace(/%[0-9A-F]{2}/g, (m) => m.toLowerCase())
    .replace(/%20/g, '+')
    .replace(/~/g, '%7e')
    .replace(/'/g, '%27');
}

/** 不分大小寫、逐字元比（plan §3.1：官方沒寫大小寫怎麼比）；一樣時再用原字串比，結果才固定。 */
function compareNames(a: string, b: string): number {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  if (x !== y) return x < y ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** 檢查碼第 1 步：去掉 CheckMacValue，依欄位名稱由 A 到 Z 排序，以 & 串起來（空字串欄位也算）。 */
export function sortedParamString(params: EcpayParams): string {
  return Object.keys(params)
    .filter((k) => k !== MAC_FIELD)
    .sort(compareNames)
    .map((k) => `${k}=${params[k]}`)
    .join('&');
}

/** 檢查碼第 2 步：前面加 HashKey、後面加 HashIV。 */
export function macSourceString(params: EcpayParams, hashKey: string, hashIV: string): string {
  return `HashKey=${hashKey}&${sortedParamString(params)}&HashIV=${hashIV}`;
}

/** 算出檢查碼（64 個大寫十六進位字元）：URL encode → 小寫 → SHA256 → 大寫。 */
export function computeCheckMacValue(params: EcpayParams, hashKey: string, hashIV: string): string {
  const encoded = ecpayUrlEncode(macSourceString(params, hashKey, hashIV)).toLowerCase();
  return createHash('sha256').update(encoded, 'utf8').digest('hex').toUpperCase();
}

/** 用 params.CheckMacValue 跟重算的值比對（timing-safe）；不是 64 個十六進位字元直接當不符。 */
export function verifyCheckMacValue(params: EcpayParams, hashKey: string, hashIV: string): boolean {
  const received = params[MAC_FIELD];
  if (typeof received !== 'string' || !/^[0-9a-fA-F]{64}$/.test(received)) return false;
  const expected = computeCheckMacValue(params, hashKey, hashIV);
  return timingSafeEqual(Buffer.from(received.toUpperCase(), 'utf8'), Buffer.from(expected, 'utf8'));
}

// 005 T5 付款通知的解析（規格 R3、R4、「通知的回應」表；plan §2、§4.1、§4.3）。
// 純函式：不碰資料庫、不讀環境變數。handleNotify（lib/services/payment.ts，T7）依序呼叫：
//   parseFormBody → verifyCheckMacValue → MerchantID → notifyFields → …
import { z } from 'zod';
import type { EcpayParams } from '@/lib/ecpay/checkmac';

// ── 回應（規格「通知的回應」表；純文字，沒有多餘的空白或換行） ──
/** 處理完成、已處理過 */
export const NOTIFY_OK = '1|OK';
/** body 不是表單、重複的欄位名稱、沒有或不符的檢查碼、MerchantID 不是本店（AC-03、AC-14） */
export const NOTIFY_MAC_ERROR = '0|CheckMacValue Error';
/** 檢查碼正確但欄位格式不對 */
export const NOTIFY_FORMAT_ERROR = '0|Format Error';
/** 找不到這個 MerchantTradeNo（AC-15） */
export const NOTIFY_NOT_FOUND = '0|Payment Not Found';
/** 金額跟付款紀錄不同（AC-05） */
export const NOTIFY_AMOUNT_ERROR = '0|Amount Error';
/** 系統錯誤（HTTP 500） */
export const NOTIFY_SYSTEM_ERROR = '0|Error';

/**
 * R3 ①：application/x-www-form-urlencoded → 欄位。`+` 和 `%20` 都是空白（URLSearchParams 的規則）。
 * 同一個欄位名稱出現兩次 → null（plan §4.1：算檢查碼取一個、處理取另一個就能繞過，直接拒絕）。
 * 不是表單的 body（例如 JSON）也會被解析成奇怪的欄位，第 ② 步沒有 CheckMacValue 就會擋下。
 * 用沒有原型的物件收欄位（T20，T15-F4）：用 {} 時 `__proto__=x` 會被當成設定原型而不是欄位，
 * 出現兩次也擋不到；現在 `__proto__` 跟一般欄位一樣，出現一次就是一個欄位，出現兩次 → null。
 */
export function parseFormBody(text: string): EcpayParams | null {
  const params = Object.create(null) as EcpayParams;
  for (const [key, value] of new URLSearchParams(text)) {
    if (Object.hasOwn(params, key)) return null;
    params[key] = value;
  }
  return params;
}

/** 非負整數的字串 → number（只接受 0-9；太大、不是安全整數的拒絕） */
const intString = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .refine((n) => Number.isSafeInteger(n));

/**
 * R3 ④ 欄位格式（/2878/ 付款結果通知）。只在檢查碼和 MerchantID 都通過之後才用。
 * 輸出保留綠界的欄位名稱；RtnCode、TradeAmt 轉數字；SimulatePaid 沒帶當 0。
 * 其他欄位（StoreID、CustomField1…）不需要，丟掉；整包原文另外存 raw_notify（plan §4.3）。
 */
export const notifyFields = z.object({
  MerchantID: z.string(),
  MerchantTradeNo: z.string().regex(/^CS\d{16}$/),
  RtnCode: intString,
  RtnMsg: z.string().default(''),
  TradeNo: z.string().default(''),
  TradeAmt: intString,
  PaymentDate: z.string().default(''),
  PaymentType: z.string().default(''),
  SimulatePaid: z
    .enum(['0', '1'])
    .default('0')
    .transform((s) => (s === '1' ? 1 : 0) as 0 | 1),
});

export type NotifyFields = z.output<typeof notifyFields>;

const PAYMENT_DATE = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

/**
 * R4：綠界的 PaymentDate `yyyy/MM/dd HH:mm:ss`（台灣時間，T-Q9 推定、T16 確認）→ Date。
 * 格式不對、日期不存在（2/30、24:00）→ null，呼叫端改用收到通知的時間。台灣沒有日光節約，固定 +08:00。
 */
export function parsePaymentDate(s: string): Date | null {
  const m = PAYMENT_DATE.exec(s);
  if (!m) return null;
  const [, y, mo, d, h, mi, se] = m.map(Number);
  const utcMs = Date.UTC(y, mo - 1, d, h - 8, mi, se);
  // Date.UTC 會把 2/30 進位成 3/2；換回台灣時間比對每一格，不一樣就是不存在的日期
  const back = new Date(utcMs + 8 * 3600_000);
  if (
    back.getUTCFullYear() !== y ||
    back.getUTCMonth() !== mo - 1 ||
    back.getUTCDate() !== d ||
    back.getUTCHours() !== h ||
    back.getUTCMinutes() !== mi ||
    back.getUTCSeconds() !== se
  ) {
    return null;
  }
  return new Date(utcMs);
}

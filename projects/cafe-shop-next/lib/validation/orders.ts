// 下單的收件資料檢查（004 規格收件資料、錯誤訊息表；plan §3.6）。
// - 一次只回第一個錯誤：handle() 取 issues[0]；object 的欄位照定義順序檢查 → 姓名 → 手機 → 地址 → 備註（跟畫面欄位順序一樣）。
// - 去掉前後空白後才檢查與儲存；字數用 code point（[...s].length）算，跟 PostgreSQL VarChar 一樣，emoji 算 1 字。
// - 欄位沒給（undefined）當作沒填；手機沒給或空白也是「手機格式不正確」（規格沒有「請填寫手機」）。
// - 型別不對、body 不是物件；姓名、地址、備註含 NUL 字元（規格 v1.3）→ 資料格式不正確。
// - z.object 會丟掉多餘欄位（items、totalAmount…），不報錯（R1、constitution §3）。
// - 網址的 orderNo 不是 ^CS\d{12}$ → 找不到這張訂單；handle() 對 ZodError 一律回 400，
//   所以 route 要用 safeParse 自己轉成 BizError(404)（plan §3.7）。
import { z } from 'zod';
import { ORDER_MESSAGES } from '@/lib/orders/messages';

export const RECEIVER_NAME_MAX = 20;
export const RECEIVER_ADDRESS_MAX = 200;
export const NOTE_MAX = 200;
const PHONE_PATTERN = /^09\d{8}$/;
const ORDER_NO_PATTERN = /^CS\d{12}$/;

/** 以 code point 計算長度（一個中文字、一個 emoji 都算 1） */
const charCount = (s: string) => [...s].length;

/** 字串欄位：沒給 → requiredMessage；型別不對 → 資料格式不正確 */
const text = (requiredMessage: string) =>
  z.string({ error: (iss) => (iss.input === undefined ? requiredMessage : ORDER_MESSAGES.badRequest) });

/**
 * 含 NUL 字元 → 資料格式不正確（規格 v1.3 錯誤訊息表；比照 001 R8a 的 noNul，tasks T11）：
 * PostgreSQL 存不進 \u0000，原本會回 500。只用在會存進資料庫的姓名、地址、備註；
 * 手機不用：含 NUL 一定不符合 ^09\d{8}$，照手機規則回「手機格式不正確」。
 * 放在「沒填」之前，abort 後不再檢查這個欄位的其他規則。
 */
const noNul = [(s: string) => !s.includes('\u0000'), { error: ORDER_MESSAGES.badRequest, abort: true }] as const;

/** 必填、去掉前後空白後 1～max 字 */
const requiredText = (requiredMessage: string, max: number, tooLongMessage: string) =>
  text(requiredMessage)
    .trim()
    .refine(...noNul)
    .min(1, { error: requiredMessage, abort: true })
    .refine((s) => charCount(s) <= max, { error: tooLongMessage });

export const checkoutRequest = z.object(
  {
    receiverName: requiredText(ORDER_MESSAGES.nameRequired, RECEIVER_NAME_MAX, ORDER_MESSAGES.nameTooLong),
    receiverPhone: text(ORDER_MESSAGES.phoneInvalid)
      .trim()
      .regex(PHONE_PATTERN, { error: ORDER_MESSAGES.phoneInvalid }),
    receiverAddress: requiredText(
      ORDER_MESSAGES.addressRequired,
      RECEIVER_ADDRESS_MAX,
      ORDER_MESSAGES.addressTooLong,
    ),
    // 選填：沒給、null、只有空白 → null
    note: z
      .string({ error: ORDER_MESSAGES.badRequest })
      .trim()
      .refine(...noNul)
      .refine((s) => charCount(s) <= NOTE_MAX, { error: ORDER_MESSAGES.noteTooLong })
      .nullish()
      .transform((s) => (s ? s : null)),
  },
  { error: ORDER_MESSAGES.badRequest },
);

export type CheckoutInput = z.output<typeof checkoutRequest>;

/** 網址的訂單編號：不是 CS + 12 碼數字 → 找不到這張訂單（不透露格式） */
export const orderNoParam = z
  .string({ error: ORDER_MESSAGES.notFound })
  .regex(ORDER_NO_PATTERN, { error: ORDER_MESSAGES.notFound });

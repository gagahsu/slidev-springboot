// 註冊、登入的欄位整理（規格 R1、R4a、R8、R8a；plan §3.1）。
// - 一次只回第一個錯誤：handle() 取 issues[0]；object 的欄位照定義順序檢查 → 姓名 → Email → 密碼 → 手機。
// - 同一個欄位先檢查「沒填」（abort，不再往下檢查），再檢查長度／格式。
// - 長度用「字」算（code point），跟 PostgreSQL VarChar 一樣；emoji 算 1 個字。
// - 欄位沒給（undefined）當作沒填；型別不對、body 不是物件、姓名／Email 含 NUL 字元 → 資料格式不正確。
// - z.object 會丟掉多餘欄位（role 等），不報錯（AC-02，security-checklist S3）。
import { z } from 'zod';
import { COMMON_MESSAGES } from '@/lib/messages';

export const AUTH_MESSAGES = {
  nameRequired: '請填寫姓名',
  nameTooLong: '姓名最多 20 個字',
  emailRequired: '請填寫 Email',
  emailInvalid: 'Email 格式不正確',
  passwordRequired: '請填寫密碼',
  passwordTooShort: '密碼至少要 8 個字元',
  passwordTooLong: '密碼最多 50 個字元',
  phoneInvalid: '手機號碼要是 09 開頭的 10 碼數字',
  loginRequired: '請填寫 Email 和密碼',
  badRequest: COMMON_MESSAGES.badRequest,
} as const;

const NAME_MAX = 20;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 50;
const PHONE_PATTERN = /^09\d{8}$/;

/** 註冊與登入共用：去掉前後空白、轉小寫（R1、R4a） */
export function normalizeEmail(s: string): string {
  return s.trim().toLowerCase();
}

/** 以 code point 計算長度（一個中文字、一個 emoji 都算 1） */
const charCount = (s: string) => [...s].length;

/** 字串欄位：沒給 → requiredMessage；型別不對 → 資料格式不正確 */
const text = (requiredMessage: string) =>
  z.string({ error: (iss) => (iss.input === undefined ? requiredMessage : AUTH_MESSAGES.badRequest) });

const body = { error: AUTH_MESSAGES.badRequest };

/**
 * 含 NUL 字元 → 資料格式不正確（R8a v1.6，tasks T13）：PostgreSQL 不能存、也不能拿來查 \u0000（原本回 500）。
 * 只用在會存進／拿去查資料庫的姓名、Email；放在「沒填」之前，abort 後不再檢查這個欄位的其他規則。
 */
const noNul = [(s: string) => !s.includes('\u0000'), { error: AUTH_MESSAGES.badRequest, abort: true }] as const;

export const registerInput = z.object(
  {
    name: text(AUTH_MESSAGES.nameRequired)
      .trim()
      .refine(...noNul)
      .min(1, { error: AUTH_MESSAGES.nameRequired, abort: true })
      .refine((s) => charCount(s) <= NAME_MAX, { error: AUTH_MESSAGES.nameTooLong }),
    email: text(AUTH_MESSAGES.emailRequired)
      .overwrite(normalizeEmail)
      .refine(...noNul)
      .min(1, { error: AUTH_MESSAGES.emailRequired, abort: true })
      .pipe(z.email({ error: AUTH_MESSAGES.emailInvalid })),
    // 密碼不去空白（R1）
    password: text(AUTH_MESSAGES.passwordRequired)
      .min(1, { error: AUTH_MESSAGES.passwordRequired, abort: true })
      .refine((s) => charCount(s) >= PASSWORD_MIN, { error: AUTH_MESSAGES.passwordTooShort, abort: true })
      .refine((s) => charCount(s) <= PASSWORD_MAX, { error: AUTH_MESSAGES.passwordTooLong }),
    // 沒給、null、"" → null（AC-19）
    phone: z
      .string({ error: AUTH_MESSAGES.badRequest })
      .refine((s) => s === '' || PHONE_PATTERN.test(s), { error: AUTH_MESSAGES.phoneInvalid })
      .nullish()
      .transform((s) => (s ? s : null)),
  },
  body,
);

export type RegisterInput = z.output<typeof registerInput>;

// 登入只檢查「有填」，不檢查 Email 格式（R8a、AC-24）：格式不對照樣去查，查不到回 401。
export const loginInput = z.object(
  {
    email: text(AUTH_MESSAGES.loginRequired)
      .overwrite(normalizeEmail)
      .refine(...noNul)
      .min(1, { error: AUTH_MESSAGES.loginRequired }),
    // 密碼不去空白（R4a）：只有空字串算沒填
    password: text(AUTH_MESSAGES.loginRequired).min(1, { error: AUTH_MESSAGES.loginRequired }),
  },
  body,
);

export type LoginInput = z.output<typeof loginInput>;

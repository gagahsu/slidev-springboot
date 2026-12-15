// T3 註冊、登入的欄位整理（規格 R1、R4a、R8、R8a；plan §3.1）。
// 預期訊息直接寫規格 R8a 的字串，不引用 AUTH_MESSAGES，避免常數被改了測試還過。
import { describe, expect, it } from 'vitest';
import type { ZodType } from 'zod';
import { loginInput, normalizeEmail, registerInput } from '@/lib/validation/auth';

const valid = {
  name: '王小明',
  email: 'user@cafe.test',
  password: 'password123',
  phone: '0912345678',
};

/** 檢查失敗時回傳第一個錯誤訊息（handle() 回給前端的就是這一個）；通過時回傳 undefined */
function firstError(schema: ZodType, input: unknown): string | undefined {
  const r = schema.safeParse(input);
  return r.success ? undefined : r.error.issues[0]?.message;
}

/** valid 少一個欄位（測「沒給」） */
function without(key: keyof typeof valid): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...valid };
  delete copy[key];
  return copy;
}

function parseOk<T>(schema: ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new Error(`預期通過，實際錯誤：${r.error.issues[0]?.message}`);
  return r.data;
}

describe('註冊欄位（registerInput）', () => {
  it('AC-13 Email 去空白轉小寫', () => {
    expect(normalizeEmail('  User@Cafe.TEST  ')).toBe('user@cafe.test');
    expect(parseOk(registerInput, { ...valid, email: '  User@Cafe.TEST  ' }).email).toBe('user@cafe.test');
  });

  it('AC-15 姓名只有空白 → 請填寫姓名、21 個字 → 姓名最多 20 個字', () => {
    expect(firstError(registerInput, { ...valid, name: '   ' })).toBe('請填寫姓名');
    expect(firstError(registerInput, { ...valid, name: '' })).toBe('請填寫姓名');
    expect(firstError(registerInput, without('name'))).toBe('請填寫姓名');
    expect(firstError(registerInput, { ...valid, name: '一'.repeat(21) })).toBe('姓名最多 20 個字');
    expect(firstError(registerInput, { ...valid, name: '😀'.repeat(21) })).toBe('姓名最多 20 個字');
  });

  it('AC-16 姓名前後空白被去掉、剛好 20 字可以（emoji 用 code point 算）', () => {
    expect(parseOk(registerInput, { ...valid, name: '  王小明  ' }).name).toBe('王小明');
    expect(parseOk(registerInput, { ...valid, name: '一'.repeat(20) }).name).toBe('一'.repeat(20));
    // 一個 emoji 在 JS 的 length 是 2，但只算 1 個字
    const emoji20 = '😀'.repeat(20);
    expect(emoji20.length).toBe(40);
    expect(parseOk(registerInput, { ...valid, name: emoji20 }).name).toBe(emoji20);
    // 前後空白不算在 20 字裡
    expect(parseOk(registerInput, { ...valid, name: ` ${'一'.repeat(20)} ` }).name).toBe('一'.repeat(20));
  });

  it('AC-17 密碼空字串 → 請填寫密碼、7 字元 → 密碼至少要 8 個字元、51 字元 → 密碼最多 50 個字元', () => {
    expect(firstError(registerInput, { ...valid, password: '' })).toBe('請填寫密碼');
    expect(firstError(registerInput, without('password'))).toBe('請填寫密碼');
    expect(firstError(registerInput, { ...valid, password: 'a'.repeat(7) })).toBe('密碼至少要 8 個字元');
    // 密碼不去空白：3 個空白算 3 個字元
    expect(firstError(registerInput, { ...valid, password: '   ' })).toBe('密碼至少要 8 個字元');
    expect(firstError(registerInput, { ...valid, password: 'a'.repeat(51) })).toBe('密碼最多 50 個字元');
  });

  it('AC-18 密碼 8／50 字元可以、不去空白', () => {
    expect(parseOk(registerInput, { ...valid, password: 'a'.repeat(8) }).password).toBe('a'.repeat(8));
    expect(parseOk(registerInput, { ...valid, password: 'a'.repeat(50) }).password).toBe('a'.repeat(50));
    expect(parseOk(registerInput, { ...valid, password: '  pass word  ' }).password).toBe('  pass word  ');
  });

  it('AC-19 手機 ""／null／不給 → null', () => {
    expect(parseOk(registerInput, { ...valid, phone: '' }).phone).toBeNull();
    expect(parseOk(registerInput, { ...valid, phone: null }).phone).toBeNull();
    expect(parseOk(registerInput, without('phone')).phone).toBeNull();
    expect(parseOk(registerInput, valid).phone).toBe('0912345678');
  });

  it('AC-20 手機 0912345／0812345678／09123456789 → 手機號碼要是 09 開頭的 10 碼數字', () => {
    for (const phone of ['0912345', '0812345678', '09123456789']) {
      expect(firstError(registerInput, { ...valid, phone })).toBe('手機號碼要是 09 開頭的 10 碼數字');
    }
  });

  it('AC-21 Email 空字串／只有空白 → 請填寫 Email、abc／a@ → Email 格式不正確', () => {
    expect(firstError(registerInput, { ...valid, email: '' })).toBe('請填寫 Email');
    expect(firstError(registerInput, { ...valid, email: '   ' })).toBe('請填寫 Email');
    expect(firstError(registerInput, without('email'))).toBe('請填寫 Email');
    expect(firstError(registerInput, { ...valid, email: 'abc' })).toBe('Email 格式不正確');
    expect(firstError(registerInput, { ...valid, email: 'a@' })).toBe('Email 格式不正確');
  });

  it('AC-23 全部錯只回 請填寫姓名', () => {
    const r = registerInput.safeParse({ name: '', email: 'abc', password: '123', phone: '0812345678' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('請填寫姓名');
    // 姓名對了，下一個是 Email
    expect(firstError(registerInput, { name: '王小明', email: 'abc', password: '123', phone: '0812345678' })).toBe(
      'Email 格式不正確',
    );
    // 姓名、Email 對了，下一個是密碼
    expect(
      firstError(registerInput, { name: '王小明', email: 'a@b.tw', password: '123', phone: '0812345678' }),
    ).toBe('密碼至少要 8 個字元');
  });

  it('AC-25 姓名是數字 → 資料格式不正確', () => {
    expect(firstError(registerInput, { ...valid, name: 123 })).toBe('資料格式不正確');
    expect(firstError(registerInput, { ...valid, email: 123 })).toBe('資料格式不正確');
    expect(firstError(registerInput, { ...valid, password: 12345678 })).toBe('資料格式不正確');
    expect(firstError(registerInput, { ...valid, phone: 912345678 })).toBe('資料格式不正確');
  });

  it('AC-25 請求內容不是物件 → 資料格式不正確', () => {
    for (const body of [null, 'abc', 123, ['王小明']]) {
      expect(firstError(registerInput, body)).toBe('資料格式不正確');
    }
  });

  // R8a v1.6（tasks T13，安全審查 F4）：PostgreSQL 不能存 NUL，原本會變成 500
  it('AC-25 姓名、Email 含 NUL 字元 → 資料格式不正確', () => {
    expect(firstError(registerInput, { ...valid, name: '王\u0000小明' })).toBe('資料格式不正確');
    expect(firstError(registerInput, { ...valid, name: '  \u0000  ' })).toBe('資料格式不正確');
    expect(firstError(registerInput, { ...valid, email: 'user\u0000@cafe.test' })).toBe('資料格式不正確');
    expect(firstError(registerInput, { ...valid, email: '\u0000' })).toBe('資料格式不正確');
  });

  it('AC-25 NUL 字元照「姓名 → Email → 密碼 → 手機」的順序回第一個錯誤', () => {
    // 姓名含 NUL、其他也錯 → 姓名的錯誤先回
    expect(firstError(registerInput, { name: '\u0000', email: 'abc', password: '123', phone: '0812345678' })).toBe(
      '資料格式不正確',
    );
    // 姓名沒填、Email 含 NUL → 還是先回姓名
    expect(firstError(registerInput, { ...valid, name: '', email: 'user\u0000@cafe.test' })).toBe('請填寫姓名');
  });

  it('AC-25 只擋姓名、Email：密碼含 NUL 不擋、手機含 NUL 回手機格式錯誤', () => {
    expect(parseOk(registerInput, { ...valid, password: 'pass\u0000word' }).password).toBe('pass\u0000word');
    expect(firstError(registerInput, { ...valid, phone: '091234567\u0000' })).toBe('手機號碼要是 09 開頭的 10 碼數字');
  });

  it('role 等多餘欄位被丟掉', () => {
    const data = parseOk(registerInput, { ...valid, role: 'ADMIN', id: 1 });
    expect(data).toEqual({ name: '王小明', email: 'user@cafe.test', password: 'password123', phone: '0912345678' });
    expect(data).not.toHaveProperty('role');
  });
});

describe('登入欄位（loginInput）', () => {
  it('AC-24 登入 Email 或密碼空字串 → 請填寫 Email 和密碼', () => {
    expect(firstError(loginInput, { email: '', password: 'password123' })).toBe('請填寫 Email 和密碼');
    expect(firstError(loginInput, { email: '   ', password: 'password123' })).toBe('請填寫 Email 和密碼');
    expect(firstError(loginInput, { email: 'user@cafe.test', password: '' })).toBe('請填寫 Email 和密碼');
    expect(firstError(loginInput, { email: '', password: '' })).toBe('請填寫 Email 和密碼');
    expect(firstError(loginInput, { password: 'password123' })).toBe('請填寫 Email 和密碼');
    expect(firstError(loginInput, { email: 'user@cafe.test' })).toBe('請填寫 Email 和密碼');
  });

  it('AC-24 登入 Email abc 通過檢查（不檢查格式）', () => {
    expect(parseOk(loginInput, { email: 'abc', password: 'password123' })).toEqual({
      email: 'abc',
      password: 'password123',
    });
  });

  it('AC-13 登入 Email 去空白轉小寫、密碼不去空白', () => {
    expect(parseOk(loginInput, { email: '  User@Cafe.TEST  ', password: '  pass word  ' })).toEqual({
      email: 'user@cafe.test',
      password: '  pass word  ',
    });
  });

  it('AC-25 登入欄位型別不對、不是物件 → 資料格式不正確', () => {
    expect(firstError(loginInput, { email: 123, password: 'password123' })).toBe('資料格式不正確');
    expect(firstError(loginInput, { email: 'user@cafe.test', password: 12345678 })).toBe('資料格式不正確');
    expect(firstError(loginInput, null)).toBe('資料格式不正確');
  });

  // R8a v1.6（tasks T13）：登入的 Email 含 NUL 也是 400 資料格式不正確（不是 401）；密碼不擋
  it('AC-25 登入 Email 含 NUL 字元 → 資料格式不正確；密碼含 NUL 不擋', () => {
    expect(firstError(loginInput, { email: 'user\u0000@cafe.test', password: 'password123' })).toBe('資料格式不正確');
    expect(firstError(loginInput, { email: '\u0000', password: 'password123' })).toBe('資料格式不正確');
    expect(firstError(loginInput, { email: 'user@cafe.test', password: 'pass\u0000word' })).toBeUndefined();
  });

  it('多餘欄位被丟掉', () => {
    expect(parseOk(loginInput, { email: 'a@b.tw', password: 'password123', role: 'ADMIN' })).toEqual({
      email: 'a@b.tw',
      password: 'password123',
    });
  });
});

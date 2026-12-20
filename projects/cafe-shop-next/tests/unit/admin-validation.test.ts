// 006 T1 lib/validation/admin.ts：後台欄位規則（規格 R2a、R2d、R7、錯誤訊息表；plan §3.9）。
// 預期的訊息都照規格的錯誤訊息表，一字不差。
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  cancelReason,
  categoryId,
  categoryName,
  normalizeSku,
  parseAdminOrderListQuery,
  parseAdminUserListQuery,
  price,
  productDescription,
  productName,
  reportRange,
  sku,
  stock,
  trackingNo,
  variantName,
} from '@/lib/validation/admin';

const BAD_REQUEST = '資料格式不正確';

function ok(schema: z.ZodType, input: unknown) {
  const r = schema.safeParse(input);
  expect(r.success, r.success ? '' : r.error.issues[0]?.message).toBe(true);
  return r.data;
}

function err(schema: z.ZodType, input: unknown) {
  const r = schema.safeParse(input);
  expect(r.success).toBe(false);
  return r.error?.issues[0]?.message;
}

const zh = (n: number) => '豆'.repeat(n);
const emoji = (n: number) => '☕'.repeat(n);
const alnum = (n: number) => 'A'.repeat(n);

// 文字欄位：剛好等於上限可以、超過一個字錯、只有空白算沒填、emoji 算 1 字、去掉前後空白
const textFields = [
  { label: '商品名稱', schema: productName, max: 50, required: '請填寫商品名稱', tooLong: '商品名稱最多 50 字' },
  { label: '規格名稱', schema: variantName, max: 30, required: '請填寫規格名稱', tooLong: '規格名稱最多 30 字' },
  { label: '分類名稱', schema: categoryName, max: 20, required: '請填寫分類名稱', tooLong: '分類名稱最多 20 字' },
  { label: '取消原因', schema: cancelReason, max: 100, required: '請填寫取消原因', tooLong: '取消原因最多 100 字' },
];

describe.each(textFields)('$label', ({ schema, max, required, tooLong }) => {
  it(`AC-34 剛好 ${max} 字可以；${max + 1} 字 → ${tooLong}`, () => {
    expect(ok(schema, zh(max))).toBe(zh(max));
    expect(err(schema, zh(max + 1))).toBe(tooLong);
  });

  it(`AC-34 emoji 算 1 字：${max} 個 ☕ 可以、${max + 1} 個不行`, () => {
    expect(ok(schema, emoji(max))).toBe(emoji(max));
    expect(err(schema, emoji(max + 1))).toBe(tooLong);
  });

  it('AC-34 去掉前後空白後才算字數、才儲存', () => {
    expect(ok(schema, `  ${zh(max)}  `)).toBe(zh(max));
  });

  it(`AC-34 空字串、只有空白、沒給 → ${required}`, () => {
    expect(err(schema, '')).toBe(required);
    expect(err(schema, '   ')).toBe(required);
    expect(err(schema, ' \t\n ')).toBe(required);
    expect(err(schema, undefined)).toBe(required);
  });

  it('AC-34 含 NUL 字元 → 資料格式不正確', () => {
    expect(err(schema, 'a\u0000b')).toBe(BAD_REQUEST);
    expect(err(schema, '\u0000')).toBe(BAD_REQUEST);
  });

  it('R2d 型別不對 → 資料格式不正確', () => {
    expect(err(schema, 123)).toBe(BAD_REQUEST);
    expect(err(schema, new File(['x'], 'x.txt'))).toBe(BAD_REQUEST);
  });
});

describe('AC-18 取消原因', () => {
  it('AC-18 原因只有空白 → 請填寫取消原因', () => {
    expect(err(cancelReason, '    ')).toBe('請填寫取消原因');
  });

  it('AC-18 「客人來電」原樣保留（後綴不在這裡加）', () => {
    expect(ok(cancelReason, '客人來電')).toBe('客人來電');
  });
});

describe('商品描述', () => {
  it('AC-34 剛好 2000 字可以；2001 字 → 商品描述最多 2000 字', () => {
    expect(ok(productDescription, zh(2000))).toBe(zh(2000));
    expect(err(productDescription, zh(2001))).toBe('商品描述最多 2000 字');
  });

  it('AC-34 選填：沒給、空字串、只有空白 → null', () => {
    expect(ok(productDescription, undefined)).toBeNull();
    expect(ok(productDescription, '')).toBeNull();
    expect(ok(productDescription, '   ')).toBeNull();
  });

  it('AC-34 含 NUL 字元 → 資料格式不正確', () => {
    expect(err(productDescription, '好喝\u0000')).toBe(BAD_REQUEST);
  });
});

describe('價格', () => {
  const MSG = '價格要是 1 到 100,000 的整數';

  it('AC-34 價格 0 → 價格要是 1 到 100,000 的整數；100,000 → 成功', () => {
    expect(err(price, '0')).toBe(MSG);
    expect(ok(price, '100000')).toBe(100000);
  });

  it('AC-34 1 可以；100,001 不行', () => {
    expect(ok(price, '1')).toBe(1);
    expect(err(price, '100001')).toBe(MSG);
  });

  it('AC-34 不是整數、負數、空白、沒給 → 同一句', () => {
    for (const v of ['1.5', '-1', '', '  ', 'abc', '1e3', '100,000', undefined]) {
      expect(err(price, v), String(v)).toBe(MSG);
    }
  });

  it('AC-34 前後空白可以', () => {
    expect(ok(price, ' 450 ')).toBe(450);
  });

  it('R2d 型別不對 → 資料格式不正確', () => {
    expect(err(price, new File(['1'], '1.txt'))).toBe(BAD_REQUEST);
  });
});

describe('庫存', () => {
  const MSG = '庫存要是 0 到 9,999 的整數';

  it('AC-34 庫存 10,000 → 庫存要是 0 到 9,999 的整數', () => {
    expect(err(stock, '10000')).toBe(MSG);
  });

  it('AC-34 0、9,999 可以', () => {
    expect(ok(stock, '0')).toBe(0);
    expect(ok(stock, '9999')).toBe(9999);
  });

  it('AC-34 負數、小數、空白、沒給 → 同一句', () => {
    for (const v of ['-1', '2.5', '', 'x', undefined]) {
      expect(err(stock, v), String(v)).toBe(MSG);
    }
  });
});

describe('貨號', () => {
  const MSG = '貨號要是 1 到 30 個英文、數字或「-」';

  it('AC-32 `  eth-251  ` → ETH-251', () => {
    expect(ok(sku, '  eth-251  ')).toBe('ETH-251');
    expect(normalizeSku('  eth-251  ')).toBe('ETH-251');
  });

  it('AC-32 `ETH_251` → 貨號要是 1 到 30 個英文、數字或「-」', () => {
    expect(err(sku, 'ETH_251')).toBe(MSG);
  });

  it('AC-34 剛好 30 個可以；31 個不行', () => {
    expect(ok(sku, alnum(30))).toBe(alnum(30));
    expect(err(sku, alnum(31))).toBe(MSG);
  });

  it('AC-34 沒填、只有空白、中文、中間有空白 → 同一句', () => {
    for (const v of ['', '   ', undefined, '豆子', 'ETH 251']) {
      expect(err(sku, v), String(v)).toBe(MSG);
    }
  });

  it('AC-34 含 NUL 字元 → 資料格式不正確', () => {
    expect(err(sku, 'ETH\u0000')).toBe(BAD_REQUEST);
  });
});

describe('物流單號', () => {
  const MSG = '物流單號要是 1 到 30 個英文、數字或「-」';

  it('AC-17 物流單號 "" → 請填寫物流單號', () => {
    expect(err(trackingNo, '')).toBe('請填寫物流單號');
  });

  it('AC-17 物流單號 "   " → 請填寫物流單號', () => {
    expect(err(trackingNo, '   ')).toBe('請填寫物流單號');
    expect(err(trackingNo, undefined)).toBe('請填寫物流單號');
  });

  it('AC-34 剛好 30 個可以（去掉前後空白、大小寫照原樣）；31 個不行', () => {
    expect(ok(trackingNo, ` ${'a'.repeat(30)} `)).toBe('a'.repeat(30));
    expect(err(trackingNo, 'a'.repeat(31))).toBe(MSG);
  });

  it('AC-34 有底線、中文 → 格式訊息', () => {
    expect(err(trackingNo, 'TW_123')).toBe(MSG);
    expect(err(trackingNo, '黑貓123')).toBe(MSG);
  });

  it('AC-34 含 NUL 字元 → 資料格式不正確', () => {
    expect(err(trackingNo, 'TW123\u0000')).toBe(BAD_REQUEST);
  });
});

describe('分類（商品要選）', () => {
  it('R2c 沒選 → 請選擇分類', () => {
    expect(err(categoryId, undefined)).toBe('請選擇分類');
    expect(err(categoryId, '')).toBe('請選擇分類');
  });

  it('R2c 選了 → 正整數', () => {
    expect(ok(categoryId, '3')).toBe(3);
  });
});

describe('報表日期區間', () => {
  // 台北 2026-12-15 10:00
  const now = new Date('2026-12-15T10:00:00+08:00');

  it('AC-37 沒給區間 → 今天往前 30 天含今天（11-16～12-15）', () => {
    expect(ok(reportRange(now), {})).toEqual({ from: '2026-11-16', to: '2026-12-15' });
    expect(ok(reportRange(now), { from: '', to: '' })).toEqual({ from: '2026-11-16', to: '2026-12-15' });
  });

  it('AC-37 「今天」是台北的今天：UTC 12-14 16:30 是台北 12-15', () => {
    const justAfterMidnight = new Date('2026-12-14T16:30:00.000Z');
    expect(ok(reportRange(justAfterMidnight), {})).toEqual({ from: '2026-11-16', to: '2026-12-15' });
  });

  it('AC-37 起日 12-10、迄日 12-01 → 日期區間不正確', () => {
    expect(err(reportRange(now), { from: '2026-12-10', to: '2026-12-01' })).toBe('日期區間不正確');
  });

  it('AC-37 日期不存在（2026-02-30）、格式不對 → 日期區間不正確', () => {
    expect(err(reportRange(now), { from: '2026-02-30', to: '2026-03-01' })).toBe('日期區間不正確');
    expect(err(reportRange(now), { from: '2026-12-01', to: '2026-13-01' })).toBe('日期區間不正確');
    expect(err(reportRange(now), { from: '2026-1-01', to: '2026-12-01' })).toBe('日期區間不正確');
    expect(err(reportRange(now), { from: '20261201', to: '2026-12-01' })).toBe('日期區間不正確');
  });

  it('AC-37 區間 367 天 → 日期區間最多 366 天', () => {
    expect(err(reportRange(now), { from: '2025-11-30', to: '2026-12-01' })).toBe('日期區間最多 366 天');
  });

  it('AC-37 區間剛好 366 天可以', () => {
    expect(ok(reportRange(now), { from: '2025-12-01', to: '2026-12-01' })).toEqual({
      from: '2025-12-01',
      to: '2026-12-01',
    });
  });

  it('AC-23 起日等於迄日（12-01～12-01）可以', () => {
    expect(ok(reportRange(now), { from: '2026-12-01', to: '2026-12-01' })).toEqual({
      from: '2026-12-01',
      to: '2026-12-01',
    });
  });

  it('AC-34 含 NUL、型別不對（例如網址重複給了兩個 from）→ 資料格式不正確', () => {
    expect(err(reportRange(now), { from: '2026-12-01\u0000', to: '2026-12-01' })).toBe(BAD_REQUEST);
    expect(err(reportRange(now), { from: 20261201, to: '2026-12-01' })).toBe(BAD_REQUEST);
    expect(err(reportRange(now), { from: ['2026-12-01', '2026-12-02'], to: '2026-12-01' })).toBe(BAD_REQUEST);
  });
});

describe('列表的搜尋字（規格 v2.2 R10、AC-35）', () => {
  it('AC-35 超過 100 字只用前 100 字（emoji 算 1 字）；剛好 100 字照用', () => {
    for (const parse of [parseAdminOrderListQuery, parseAdminUserListQuery]) {
      expect(parse({ q: '王'.repeat(100) }).q).toBe('王'.repeat(100));
      expect(parse({ q: '王'.repeat(101) }).q).toBe('王'.repeat(100));
      expect(parse({ q: `  ${'☕'.repeat(101)}  ` }).q).toBe('☕'.repeat(100));
    }
  });

  it('R10 只有空白算沒搜尋', () => {
    expect(parseAdminUserListQuery({ q: '   ' }).q).toBeUndefined();
  });
});

describe('訂單列表的取貨方式篩選（規格 v3.0 R10、AC-46；006 T19）', () => {
  it('AC-46 method=PICKUP、DELIVERY 照用', () => {
    expect(parseAdminOrderListQuery({ method: 'PICKUP' })).toEqual({ page: 0, method: 'PICKUP' });
    expect(parseAdminOrderListQuery({ method: 'DELIVERY' })).toEqual({ page: 0, method: 'DELIVERY' });
    expect(parseAdminOrderListQuery(new URLSearchParams('method=PICKUP')).method).toBe('PICKUP');
  });

  it('AC-46 abc、小寫 pickup、空的、沒給 → 不報錯、不篩選', () => {
    for (const method of ['abc', 'pickup', '', undefined]) {
      expect(parseAdminOrderListQuery({ method })).toEqual({ page: 0 });
    }
    expect(parseAdminOrderListQuery(new URLSearchParams('method=abc'))).toEqual({ page: 0 });
  });

  it('AC-46 可以跟狀態篩選、搜尋、頁碼一起用；陣列取第一個', () => {
    expect(parseAdminOrderListQuery({ page: '1', status: 'SHIPPED', method: 'PICKUP', q: '王' })).toEqual({
      page: 1,
      status: 'SHIPPED',
      method: 'PICKUP',
      q: '王',
    });
    expect(parseAdminOrderListQuery({ method: ['PICKUP', 'DELIVERY'] }).method).toBe('PICKUP');
  });
});

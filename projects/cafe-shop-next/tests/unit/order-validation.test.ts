// 004 T2 lib/validation/orders.ts：下單的收件資料檢查（規格錯誤訊息表、收件資料規則；plan §3.6）。
// 預期訊息直接寫規格的字串，不引用 ORDER_MESSAGES，避免常數被改了測試還過。
// 只回第一個錯誤：handle() 取 issues[0]。
import { describe, expect, it } from 'vitest';
import type { ZodType } from 'zod';
import { checkoutBody, checkoutRequest, orderNoParam } from '@/lib/validation/orders';

function firstError(schema: ZodType, input: unknown): string | undefined {
  const r = schema.safeParse(input);
  return r.success ? undefined : r.error.issues[0]?.message;
}

function parseOk<T>(schema: ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new Error(`預期通過，實際錯誤：${r.error.issues[0]?.message}`);
  return r.data;
}

const valid = {
  receiverName: '王小明',
  receiverPhone: '0912345678',
  receiverAddress: '台北市中正區忠孝西路一段 1 號',
  note: '請放管理室',
};

/** 合格的收件資料拿掉一個欄位（測「沒給」） */
function without(key: keyof typeof valid): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...valid };
  delete copy[key];
  return copy;
}

describe('收件資料（checkoutRequest，POST /api/orders）', () => {
  it('AC-12 手機 0212345678 → 手機格式不正確', () => {
    expect(firstError(checkoutRequest, { ...valid, receiverPhone: '0212345678' })).toBe('手機格式不正確');
  });

  it('AC-12 手機沒給、空白、9 碼 → 手機格式不正確（規格沒有「請填寫手機」）', () => {
    expect(firstError(checkoutRequest, without('receiverPhone'))).toBe('手機格式不正確');
    expect(firstError(checkoutRequest, { ...valid, receiverPhone: '   ' })).toBe('手機格式不正確');
    expect(firstError(checkoutRequest, { ...valid, receiverPhone: '091234567' })).toBe('手機格式不正確');
  });

  it('AC-15 姓名只有空格 → 請填寫收件人姓名', () => {
    expect(firstError(checkoutRequest, { ...valid, receiverName: '   ' })).toBe('請填寫收件人姓名');
  });

  it('AC-15 姓名沒給 → 請填寫收件人姓名', () => {
    expect(firstError(checkoutRequest, without('receiverName'))).toBe('請填寫收件人姓名');
  });

  it('AC-15 姓名 21 字 → 收件人姓名最多 20 字；20 字通過', () => {
    expect(firstError(checkoutRequest, { ...valid, receiverName: '王'.repeat(21) })).toBe('收件人姓名最多 20 字');
    expect(parseOk(checkoutRequest, { ...valid, receiverName: '王'.repeat(20) }).receiverName).toBe('王'.repeat(20));
  });

  it('AC-15 地址空白 → 請填寫收件地址', () => {
    expect(firstError(checkoutRequest, { ...valid, receiverAddress: '  ' })).toBe('請填寫收件地址');
    expect(firstError(checkoutRequest, without('receiverAddress'))).toBe('請填寫收件地址');
  });

  it('AC-15 地址 201 字 → 收件地址最多 200 字；200 字通過', () => {
    expect(firstError(checkoutRequest, { ...valid, receiverAddress: '路'.repeat(201) })).toBe('收件地址最多 200 字');
    expect(parseOk(checkoutRequest, { ...valid, receiverAddress: '路'.repeat(200) }).receiverAddress).toHaveLength(200);
  });

  it('AC-15 備註 201 字 → 備註最多 200 字；200 字通過', () => {
    expect(firstError(checkoutRequest, { ...valid, note: '備'.repeat(201) })).toBe('備註最多 200 字');
    expect(parseOk(checkoutRequest, { ...valid, note: '備'.repeat(200) }).note).toHaveLength(200);
  });

  it('AC-15 emoji 算 1 字：20 個 emoji 的姓名通過、21 個不通過', () => {
    expect(parseOk(checkoutRequest, { ...valid, receiverName: '☕'.repeat(20) }).receiverName).toBe('☕'.repeat(20));
    expect(parseOk(checkoutRequest, { ...valid, receiverName: '😀'.repeat(20) }).receiverName).toBe('😀'.repeat(20));
    expect(firstError(checkoutRequest, { ...valid, receiverName: '😀'.repeat(21) })).toBe('收件人姓名最多 20 字');
  });

  it('AC-15 前後空白被去掉（去掉後才算字數）', () => {
    const out = parseOk(checkoutRequest, {
      receiverName: '  王小明  ',
      receiverPhone: ' 0912345678 ',
      receiverAddress: '\t台北市 ',
      note: '  放管理室 ',
    });
    expect(out).toEqual({ receiverName: '王小明', receiverPhone: '0912345678', receiverAddress: '台北市', note: '放管理室' });
    expect(parseOk(checkoutRequest, { ...valid, receiverName: ` ${'王'.repeat(20)} ` }).receiverName).toBe('王'.repeat(20));
  });

  it('AC-15 備註空白、沒給、null → null', () => {
    expect(parseOk(checkoutRequest, { ...valid, note: '   ' }).note).toBeNull();
    expect(parseOk(checkoutRequest, { ...valid, note: null }).note).toBeNull();
    expect(parseOk(checkoutRequest, without('note')).note).toBeNull();
  });

  it('AC-15 多個欄位錯時照順序回第一個（姓名 → 手機 → 地址 → 備註）', () => {
    const allBad = { receiverName: ' ', receiverPhone: 'x', receiverAddress: '', note: '備'.repeat(201) };
    expect(firstError(checkoutRequest, allBad)).toBe('請填寫收件人姓名');
    expect(firstError(checkoutRequest, { ...allBad, receiverName: '王小明' })).toBe('手機格式不正確');
    expect(firstError(checkoutRequest, { ...allBad, receiverName: '王小明', receiverPhone: '0912345678' })).toBe(
      '請填寫收件地址',
    );
  });

  it('AC-15 多送的 totalAmount、items 被丟掉，不報錯（R1）', () => {
    const out = parseOk(checkoutRequest, { ...valid, totalAmount: 1, items: [{ variantId: 1, quantity: 99 }] });
    expect(out).toEqual(valid);
    expect(out).not.toHaveProperty('totalAmount');
    expect(out).not.toHaveProperty('items');
  });

  it('AC-15 姓名是數字、手機是數字、備註是陣列 → 資料格式不正確', () => {
    expect(firstError(checkoutRequest, { ...valid, receiverName: 123 })).toBe('資料格式不正確');
    expect(firstError(checkoutRequest, { ...valid, receiverPhone: 912345678 })).toBe('資料格式不正確');
    expect(firstError(checkoutRequest, { ...valid, note: ['a'] })).toBe('資料格式不正確');
  });

  it('AC-15 姓名含 NUL 字元 → 資料格式不正確（規格 v1.3，T11）', () => {
    expect(firstError(checkoutRequest, { ...valid, receiverName: '王\u0000小明' })).toBe('資料格式不正確');
    // 先於「沒填」：只有空白和 NUL 也是資料格式不正確
    expect(firstError(checkoutRequest, { ...valid, receiverName: ' \u0000 ' })).toBe('資料格式不正確');
  });

  it('AC-15 地址含 NUL 字元 → 資料格式不正確（規格 v1.3，T11）', () => {
    expect(firstError(checkoutRequest, { ...valid, receiverAddress: '台北市\u0000中正區' })).toBe('資料格式不正確');
  });

  it('AC-15 備註含 NUL 字元 → 資料格式不正確（規格 v1.3，T11）', () => {
    expect(firstError(checkoutRequest, { ...valid, note: '放管理室\u0000' })).toBe('資料格式不正確');
    expect(firstError(checkoutRequest, { ...valid, note: '\u0000' })).toBe('資料格式不正確');
  });

  it('AC-12 手機含 NUL 字元 → 照手機規則回手機格式不正確（規格的 NUL 那行只寫姓名、地址、備註）', () => {
    expect(firstError(checkoutRequest, { ...valid, receiverPhone: '09123\u000045678' })).toBe('手機格式不正確');
  });

  it('AC-15 body 不是物件 → 資料格式不正確', () => {
    expect(firstError(checkoutRequest, null)).toBe('資料格式不正確');
    expect(firstError(checkoutRequest, [])).toBe('資料格式不正確');
    expect(firstError(checkoutRequest, 'x')).toBe('資料格式不正確');
  });
});

// 004 T14（規格 v2.2 收件資料、錯誤訊息表；plan §8.6；tasks「已決定」做法 B）：
// 外層的 checkoutBody 先看 fulfillmentMethod，再交給宅配（checkoutRequest，原封不動）或自取的檢查。
describe('收件資料含取貨方式（checkoutBody，POST /api/orders，v2.0）', () => {
  const pickup = { ...valid, fulfillmentMethod: 'PICKUP' };

  it('AC-25 不帶取貨方式 → DELIVERY，其他欄位跟 checkoutRequest 一樣', () => {
    const out = parseOk(checkoutBody, valid);
    expect(out).toEqual({
      fulfillmentMethod: 'DELIVERY',
      receiverName: '王小明',
      receiverPhone: '0912345678',
      receiverAddress: '台北市中正區忠孝西路一段 1 號',
      note: '請放管理室',
    });
  });

  it('AC-25 帶 DELIVERY、PICKUP → 照用', () => {
    expect(parseOk(checkoutBody, { ...valid, fulfillmentMethod: 'DELIVERY' }).fulfillmentMethod).toBe('DELIVERY');
    expect(parseOk(checkoutBody, pickup).fulfillmentMethod).toBe('PICKUP');
  });

  it('AC-25 取貨方式是 "STORE"、"pickup"、null、1 → 資料格式不正確', () => {
    for (const bad of ['STORE', 'pickup', null, 1]) {
      expect(firstError(checkoutBody, { ...valid, fulfillmentMethod: bad }), String(bad)).toBe('資料格式不正確');
    }
  });

  it('AC-23 自取時地址不帶、""、一般地址、201 字 → 都通過，輸出 ""', () => {
    const noAddress: Record<string, unknown> = { ...pickup };
    delete noAddress.receiverAddress;
    for (const input of [
      noAddress,
      { ...pickup, receiverAddress: '' },
      { ...pickup, receiverAddress: '台北市中正區某路 1 號' },
      { ...pickup, receiverAddress: '路'.repeat(201) },
    ]) {
      const out = parseOk(checkoutBody, input);
      expect(out.fulfillmentMethod).toBe('PICKUP');
      expect(out.receiverAddress).toBe('');
    }
  });

  it('AC-24 DELIVERY + 地址沒帶或只有空白 → 請填寫收件地址', () => {
    const noAddress: Record<string, unknown> = { ...valid, fulfillmentMethod: 'DELIVERY' };
    delete noAddress.receiverAddress;
    expect(firstError(checkoutBody, noAddress)).toBe('請填寫收件地址');
    expect(firstError(checkoutBody, { ...valid, fulfillmentMethod: 'DELIVERY', receiverAddress: '   ' })).toBe('請填寫收件地址');
  });

  it('AC-32 自取地址 "a\\u0000b" → 通過、輸出 ""', () => {
    expect(parseOk(checkoutBody, { ...pickup, receiverAddress: 'a\u0000b' }).receiverAddress).toBe('');
  });

  it('AC-32 自取地址 123、null、{} → 資料格式不正確', () => {
    for (const bad of [123, null, {}]) {
      expect(firstError(checkoutBody, { ...pickup, receiverAddress: bad }), JSON.stringify(bad)).toBe('資料格式不正確');
    }
  });

  it('AC-32 自取 + 姓名沒填 + 地址 123 → 請填寫收件人姓名（姓名在地址前面檢查）', () => {
    expect(firstError(checkoutBody, { ...pickup, receiverName: '', receiverAddress: 123 })).toBe('請填寫收件人姓名');
  });

  it('AC-25 取貨方式錯 + 姓名沒填 → 資料格式不正確（取貨方式先檢查）', () => {
    expect(firstError(checkoutBody, { ...valid, fulfillmentMethod: 'STORE', receiverName: '' })).toBe('資料格式不正確');
  });

  it('AC-23 自取的姓名、手機、備註規則跟宅配一樣', () => {
    expect(firstError(checkoutBody, { ...pickup, receiverName: '   ' })).toBe('請填寫收件人姓名');
    expect(firstError(checkoutBody, { ...pickup, receiverPhone: '0212345678' })).toBe('手機格式不正確');
    expect(firstError(checkoutBody, { ...pickup, note: '備'.repeat(201) })).toBe('備註最多 200 字');
  });

  it('AC-25 body 不是物件 → 資料格式不正確', () => {
    expect(firstError(checkoutBody, null)).toBe('資料格式不正確');
    expect(firstError(checkoutBody, [])).toBe('資料格式不正確');
    expect(firstError(checkoutBody, 'x')).toBe('資料格式不正確');
  });

  it('AC-15 多送的欄位被丟掉，不報錯（R1，含取貨方式時）', () => {
    const out = parseOk(checkoutBody, { ...pickup, totalAmount: 1, shippingFee: 0 });
    expect(out).not.toHaveProperty('totalAmount');
    expect(out).not.toHaveProperty('shippingFee');
  });
});

describe('網址的訂單編號（orderNoParam）', () => {
  it('AC-09 CS + 12 碼數字 → 通過', () => {
    expect(parseOk(orderNoParam, 'CS261214004217')).toBe('CS261214004217');
  });

  it('AC-09 格式不對 → 不合格，訊息是找不到這張訂單', () => {
    for (const bad of ['', 'CS26121400421', 'CS2612140042170', 'cs261214004217', 'XX261214004217', 'CS26121400421a', ' CS261214004217', 'CS２61214004217']) {
      expect(firstError(orderNoParam, bad), bad).toBe('找不到這張訂單');
    }
    expect(firstError(orderNoParam, 123)).toBe('找不到這張訂單');
  });
});

// 004 T23（T22 #1，security-checklist S12）：錯誤裡不帶整份請求內容（姓名、手機、地址），以後有人把 ZodError 寫進 log 也不會洩漏。
// Zod 4 預設不在 issue 留 input；用 reportInput: true（有人為了除錯打開時的樣子）才看得到 forward() 放進去的內容。
describe('checkoutBody 的錯誤不帶請求內容', () => {
  it.each([
    ['宅配', { receiverName: '', receiverPhone: '0912345678', receiverAddress: '台北市大安區復興南路一段 1 號' }],
    ['自取', { fulfillmentMethod: 'PICKUP', receiverName: '', receiverPhone: '0912345678', receiverAddress: '台北市大安區復興南路一段 1 號' }],
  ])('T23 %s：姓名沒填 → 訊息照舊，issues 裡沒有手機和地址', (_label, body) => {
    const r = checkoutBody.safeParse(body, { reportInput: true });
    expect(r.success).toBe(false);
    const issues = JSON.stringify(r.error!.issues);
    expect(r.error!.issues[0]?.message).toBe('請填寫收件人姓名');
    expect(issues).not.toContain('0912345678');
    expect(issues).not.toContain('復興南路');
  });
});

// 003 T2 lib/validation/cart.ts：購物車 API 的請求檢查（規格錯誤訊息表、R7；plan §3.6）。
// 預期訊息直接寫規格的字串，不引用 CART_MESSAGES，避免常數被改了測試還過。
// 只回第一個錯誤：handle() 取 issues[0]。
import { describe, expect, it } from 'vitest';
import type { ZodType } from 'zod';
import { cartItemRequest, mergeBody, quantityBody, variantIdParam } from '@/lib/validation/cart';

function firstError(schema: ZodType, input: unknown): string | undefined {
  const r = schema.safeParse(input);
  return r.success ? undefined : r.error.issues[0]?.message;
}

function parseOk<T>(schema: ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new Error(`預期通過，實際錯誤：${r.error.issues[0]?.message}`);
  return r.data;
}

describe('改數量的 body（quantityBody，PUT /api/cart/items/{variantId}）', () => {
  it('AC-13 數量 11 → 每個規格最多 10 件', () => {
    expect(firstError(quantityBody, { quantity: 11 })).toBe('每個規格最多 10 件');
  });

  it('AC-13 數量 0 → 數量至少 1', () => {
    expect(firstError(quantityBody, { quantity: 0 })).toBe('數量至少 1');
    expect(firstError(quantityBody, { quantity: -3 })).toBe('數量至少 1');
  });

  it('AC-13 數量 2.5、沒給、字串、null → 資料格式不正確', () => {
    expect(firstError(quantityBody, { quantity: 2.5 })).toBe('資料格式不正確');
    expect(firstError(quantityBody, {})).toBe('資料格式不正確');
    expect(firstError(quantityBody, { quantity: '2' })).toBe('資料格式不正確');
    expect(firstError(quantityBody, { quantity: null })).toBe('資料格式不正確');
  });

  it('AC-13 body 不是物件 → 資料格式不正確', () => {
    expect(firstError(quantityBody, null)).toBe('資料格式不正確');
    expect(firstError(quantityBody, [])).toBe('資料格式不正確');
    expect(firstError(quantityBody, 'x')).toBe('資料格式不正確');
  });

  it('AC-13 數量 1、10 通過', () => {
    expect(parseOk(quantityBody, { quantity: 1 })).toEqual({ quantity: 1 });
    expect(parseOk(quantityBody, { quantity: 10 })).toEqual({ quantity: 10 });
  });
});

describe('加入的 body（cartItemRequest，POST /api/cart/items）', () => {
  it('AC-13 數量的檢查跟改數量一樣', () => {
    expect(firstError(cartItemRequest, { variantId: 11, quantity: 11 })).toBe('每個規格最多 10 件');
    expect(firstError(cartItemRequest, { variantId: 11, quantity: 0 })).toBe('數量至少 1');
    expect(firstError(cartItemRequest, { variantId: 11, quantity: 2.5 })).toBe('資料格式不正確');
    expect(firstError(cartItemRequest, { variantId: 11 })).toBe('資料格式不正確');
  });

  it('AC-13 variantId 不是正整數或沒給 → 資料格式不正確', () => {
    for (const variantId of [undefined, 'abc', '11', 0, -1, 1.5, null]) {
      expect(firstError(cartItemRequest, { variantId, quantity: 1 })).toBe('資料格式不正確');
    }
  });

  it('AC-13 合格的請求通過，多餘欄位（價格等）被丟掉', () => {
    expect(parseOk(cartItemRequest, { variantId: 11, quantity: 2, price: 1 })).toEqual({ variantId: 11, quantity: 2 });
  });
});

describe('網址的規格編號（variantIdParam）', () => {
  it('AC-13 abc、0、-1、1.5、空字串、1e2 → 不合格（route 轉成 404 找不到這個規格）', () => {
    for (const id of ['abc', '0', '-1', '1.5', '', '1e2', ' 11', '11abc', '2147483648']) {
      expect(variantIdParam.safeParse(id).success).toBe(false);
    }
    expect(firstError(variantIdParam, 'abc')).toBe('找不到這個規格');
  });

  it('AC-13 正整數字串 → 數字', () => {
    expect(parseOk(variantIdParam, '11')).toBe(11);
  });
});

describe('合併的 body（mergeBody，POST /api/cart/merge）', () => {
  it('AC-20 items 不是陣列、沒給、body 不是物件 → 資料格式不正確', () => {
    expect(firstError(mergeBody, { items: 'x' })).toBe('資料格式不正確');
    expect(firstError(mergeBody, { items: { variantId: 1, quantity: 1 } })).toBe('資料格式不正確');
    expect(firstError(mergeBody, {})).toBe('資料格式不正確');
    expect(firstError(mergeBody, null)).toBe('資料格式不正確');
  });

  it('AC-20 51 行 → 資料格式不正確；50 行通過', () => {
    const line = { variantId: 1, quantity: 1 };
    expect(firstError(mergeBody, { items: Array(51).fill(line) })).toBe('資料格式不正確');
    expect(parseOk(mergeBody, { items: Array(50).fill(line) }).items).toHaveLength(50);
  });

  it('AC-20 個別壞掉的行不在 zod 擋，原封不動交給 service 略過', () => {
    const items = [{ variantId: 'abc', quantity: 1 }, { variantId: 1, quantity: 15 }, null, { variantId: 2, quantity: 2.5 }];
    expect(parseOk(mergeBody, { items }).items).toEqual(items);
  });

  it('AC-20 空的 items 通過', () => {
    expect(parseOk(mergeBody, { items: [] }).items).toEqual([]);
  });
});

// 006 T4 商品表單的 schema（lib/validation/admin.ts 的 createProductInput、updateProductInput；規格 R2、R2a、R2d、錯誤訊息表；plan §3.3、§3.9）。
// 規格清單放在隱藏欄位 variants（JSON）。一次只回第一個錯誤，順序照畫面：商品名稱 → 分類 → 描述 → 規格（名稱 → 貨號 → 價格 → 庫存）。
// 預期的訊息照規格的錯誤訊息表，一字不差。
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { createProductInput, updateProductInput } from '@/lib/validation/admin';

const BAD_REQUEST = '資料格式不正確';

function firstError(schema: z.ZodType, input: unknown) {
  const r = schema.safeParse(input);
  expect(r.success).toBe(false);
  return r.error?.issues[0]?.message;
}

const row = { name: '半磅', sku: 'eth-250', price: '450', stock: '10' };
const base = (variants: unknown) => ({ name: '耶加雪菲', categoryId: '1', description: '', variants: JSON.stringify(variants) });

describe('createProductInput', () => {
  it('R2 正常的表單 → 名稱去空白、描述空白變 null、貨號大寫、數字轉成整數', () => {
    expect(createProductInput.parse({ ...base([row]), name: ' 耶加雪菲 ' })).toEqual({
      name: '耶加雪菲',
      categoryId: 1,
      description: null,
      variants: [{ name: '半磅', sku: 'ETH-250', price: 450, stock: 10 }],
    });
  });

  it('AC-12 規格清單是空的、沒給 → 每個商品至少要有一個規格', () => {
    expect(firstError(createProductInput, base([]))).toBe('每個商品至少要有一個規格');
    expect(firstError(createProductInput, { name: '耶加雪菲', categoryId: '1' })).toBe('每個商品至少要有一個規格');
  });

  it('R2 規格清單不是 JSON 陣列、元素不是物件 → 資料格式不正確', () => {
    expect(firstError(createProductInput, { ...base([row]), variants: '{' })).toBe(BAD_REQUEST);
    expect(firstError(createProductInput, { ...base([row]), variants: '{"name":"半磅"}' })).toBe(BAD_REQUEST);
    expect(firstError(createProductInput, base(['半磅']))).toBe(BAD_REQUEST);
    expect(firstError(createProductInput, base([null]))).toBe(BAD_REQUEST);
  });

  it('AC-34 規格清單剛好 50 個可以；51 個 → 資料格式不正確（規格 v2.2 R2d）', () => {
    const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ ...row, name: `規格${i + 1}`, sku: `SKU-${i + 1}` }));
    expect(createProductInput.parse(base(rows(50))).variants).toHaveLength(50);
    expect(firstError(createProductInput, base(rows(51)))).toBe(BAD_REQUEST);
    expect(firstError(updateProductInput, { ...base(rows(51)), id: '1' })).toBe(BAD_REQUEST);
  });

  it('R2d 規格列少了欄位 → 規格表的訊息（不是英文的預設訊息）', () => {
    expect(firstError(createProductInput, base([{ sku: 'A-1', price: 1, stock: 1 }]))).toBe('請填寫規格名稱');
    expect(firstError(createProductInput, base([{ name: '半磅', price: 1, stock: 1 }]))).toBe('貨號要是 1 到 30 個英文、數字或「-」');
    expect(firstError(createProductInput, base([{ name: '半磅', sku: 'A-1', stock: 1 }]))).toBe('價格要是 1 到 100,000 的整數');
    expect(firstError(createProductInput, base([{ name: '半磅', sku: 'A-1', price: 1 }]))).toBe('庫存要是 0 到 9,999 的整數');
  });

  it('R2d 一次只回第一個錯誤，順序照畫面上的欄位', () => {
    const badRow = { name: '', sku: 'ETH_250', price: 0, stock: 10_000 };
    expect(firstError(createProductInput, { ...base([badRow]), name: '豆'.repeat(51), categoryId: '' })).toBe('商品名稱最多 50 字');
    expect(firstError(createProductInput, { ...base([badRow]), categoryId: '' })).toBe('請選擇分類');
    expect(firstError(createProductInput, { ...base([badRow]), description: '豆'.repeat(2001) })).toBe('商品描述最多 2000 字');
    expect(firstError(createProductInput, base([row, badRow]))).toBe('請填寫規格名稱');
    expect(firstError(createProductInput, base([{ ...badRow, name: '半磅' }]))).toBe('貨號要是 1 到 30 個英文、數字或「-」');
    expect(firstError(createProductInput, base([{ ...badRow, name: '半磅', sku: 'A-1' }]))).toBe('價格要是 1 到 100,000 的整數');
    expect(firstError(createProductInput, base([{ ...badRow, name: '半磅', sku: 'A-1', price: 1 }]))).toBe('庫存要是 0 到 9,999 的整數');
  });
});

describe('updateProductInput', () => {
  it('R2b 有 id 的規格：stock 欄位被丟掉；沒有 id 的：要有初始庫存', () => {
    const parsed = updateProductInput.parse({
      ...base([
        { id: '7', ...row, stock: '999' },
        { id: '', name: '一磅', sku: ' eth-500 ', price: 800, stock: 3 },
      ]),
      id: '3',
    });
    expect(parsed.variants).toEqual([
      { id: 7, name: '半磅', sku: 'ETH-250', price: 450 },
      { name: '一磅', sku: 'ETH-500', price: 800, stock: 3 },
    ]);
    expect(parsed.id).toBe(3);
  });

  it('AC-34 新規格的庫存 10,000 → 庫存要是 0 到 9,999 的整數；已有規格的庫存不檢查（會被丟掉）', () => {
    expect(firstError(updateProductInput, { ...base([{ ...row, stock: 10_000 }]), id: '3' })).toBe('庫存要是 0 到 9,999 的整數');
    expect(updateProductInput.safeParse({ ...base([{ id: 7, ...row, stock: 10_000 }]), id: '3' }).success).toBe(true);
  });

  it('R2 規格 id、商品 id 不是正整數 → 資料格式不正確', () => {
    expect(firstError(updateProductInput, { ...base([{ id: 'abc', ...row }]), id: '3' })).toBe(BAD_REQUEST);
    expect(firstError(updateProductInput, { ...base([{ id: -1, ...row }]), id: '3' })).toBe(BAD_REQUEST);
    expect(firstError(updateProductInput, { ...base([row]), id: 'x' })).toBe(BAD_REQUEST);
  });
});

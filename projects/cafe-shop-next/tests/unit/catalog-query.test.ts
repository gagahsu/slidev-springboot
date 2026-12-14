// T2 列表參數整理（plan §3.2）：給錯不報錯，一律回到預設值。AC-04、AC-05；R2、R3。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { parseProductListQuery, type ProductListQuery } from '@/lib/validation/catalog';

const DEFAULT: ProductListQuery = { categoryId: undefined, keyword: undefined, sort: undefined, page: 0, size: 12 };

const q = (search: string) => parseProductListQuery(new URLSearchParams(search));

describe('parseProductListQuery', () => {
  it('AC-04 sort=亂寫 → 不報錯，用預設順序（sort 是 undefined）', () => {
    expect(q('sort=亂寫').sort).toBeUndefined();
    expect(q('sort=price').sort).toBeUndefined();
    expect(q('sort=PRICE,ASC').sort).toBeUndefined();
  });

  it('AC-04 三種合法的 sort 原樣保留', () => {
    expect(q('sort=price,asc').sort).toBe('price,asc');
    expect(q('sort=price,desc').sort).toBe('price,desc');
    expect(q('sort=createdAt,desc').sort).toBe('createdAt,desc');
  });

  it('AC-05 size=500 → 50', () => {
    expect(q('size=500').size).toBe(50);
    expect(q('size=51').size).toBe(50);
    expect(q('size=50').size).toBe(50);
    expect(q('size=1').size).toBe(1);
  });

  it('R3 沒給參數 → page 0、size 12、不篩選、預設排序', () => {
    expect(q('')).toEqual(DEFAULT);
    expect(parseProductListQuery({})).toEqual(DEFAULT);
  });

  it.each(['-1', 'abc', '1.5', '', ' '])('R3 page=%j 不合理 → 0', (v) => {
    expect(q(`page=${encodeURIComponent(v)}`).page).toBe(0);
  });

  it('R3 page 合理的值原樣保留', () => {
    expect(q('page=0').page).toBe(0);
    expect(q('page=3').page).toBe(3);
  });

  it.each(['0', '-3', 'abc', '1.5', ''])('R3 size=%j 不合理 → 12', (v) => {
    expect(q(`size=${encodeURIComponent(v)}`).size).toBe(12);
  });

  it.each(['abc', '0', '-1', '1.5', ''])('R2 categoryId=%j 不合理 → 不篩選', (v) => {
    expect(q(`categoryId=${encodeURIComponent(v)}`).categoryId).toBeUndefined();
  });

  it('R2 categoryId 正整數原樣保留', () => {
    expect(q('categoryId=2').categoryId).toBe(2);
  });

  it.each(['', ' ', '   \t '])('R2 keyword=%j 只有空白 → 不篩選', (v) => {
    expect(q(`keyword=${encodeURIComponent(v)}`).keyword).toBeUndefined();
  });

  it('R2 keyword 去掉前後空白', () => {
    expect(q(`keyword=${encodeURIComponent('  耶加 ')}`).keyword).toBe('耶加');
  });

  it('R2 全部亂寫也不報錯，回到預設值', () => {
    expect(q('page=x&size=y&categoryId=z&sort=w&keyword=%20')).toEqual(DEFAULT);
  });

  it('R3 Next 的 searchParams 物件（值可能是陣列）也能整理，取第一個', () => {
    expect(
      parseProductListQuery({ page: ['2', '5'], size: '20', sort: 'price,desc', keyword: '耶加', categoryId: '1' }),
    ).toEqual({ page: 2, size: 20, sort: 'price,desc', keyword: '耶加', categoryId: 1 });
    expect(parseProductListQuery({ page: undefined, size: [] })).toEqual(DEFAULT);
  });

  it('契約：整理後的值落在 openapi.yaml 的 enum／minimum／maximum 範圍內', () => {
    const doc = parse(
      readFileSync(fileURLToPath(new URL('../../specs/contracts/openapi.yaml', import.meta.url)), 'utf8'),
    );
    const params = doc.paths['/api/products'].get.parameters as { name: string; schema: Record<string, unknown> }[];
    const schemaOf = (name: string) => params.find((p) => p.name === name)!.schema;
    const sortEnum = schemaOf('sort').enum as string[];
    const page = schemaOf('page');
    const size = schemaOf('size');
    expect(DEFAULT.page).toBe(page.default);
    expect(DEFAULT.size).toBe(size.default);

    const inputs = ['', 'sort=亂寫', 'size=500', 'size=0', 'size=-3', 'page=-1', 'page=1.5', 'sort=price,asc&size=50&page=9'];
    for (const s of inputs) {
      const r = q(s);
      if (r.sort !== undefined) expect(sortEnum).toContain(r.sort);
      expect(Number.isInteger(r.page)).toBe(true);
      expect(r.page).toBeGreaterThanOrEqual(page.minimum as number);
      expect(Number.isInteger(r.size)).toBe(true);
      expect(r.size).toBeGreaterThanOrEqual(size.minimum as number);
      expect(r.size).toBeLessThanOrEqual(size.maximum as number);
    }
  });
});

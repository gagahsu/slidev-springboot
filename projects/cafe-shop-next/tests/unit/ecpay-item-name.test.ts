// 005 T4 lib/ecpay/item-name.ts：ItemName（規格 R6、AC-19；plan §3.3）。
import { describe, expect, it } from 'vitest';
import { buildItemName } from '@/lib/ecpay/item-name';

const bytes = (s: string) => Buffer.byteLength(s, 'utf8');

describe('buildItemName', () => {
  it('AC-19 購物車三項，名稱加起來超過 400 位元組 → 第一項名稱 等 3 項', () => {
    const items = [
      { productName: '衣索比亞耶加雪菲科契爾水洗處理'.repeat(3), variantName: '半磅', quantity: 1 },
      { productName: '哥倫比亞薇拉省蕙蘭產區厭氧發酵'.repeat(3), variantName: '一磅', quantity: 2 },
      { productName: '肯亞涅里產區卡里魯拉處理廠AA'.repeat(3), variantName: '半磅', quantity: 1 },
    ];
    // 前提：照一般格式串起來會超過 400 位元組
    const plain = items.map((i) => `${i.productName} ${i.variantName} x ${i.quantity}`).join('#');
    expect(bytes(plain)).toBeGreaterThan(400);

    expect(buildItemName(items)).toBe(`${items[0].productName} 半磅 等 3 項`);
  });

  it('R6 一般：每一項 名稱 規格 x 數量，用 # 串起來', () => {
    expect(
      buildItemName([
        { productName: '耶加雪菲', variantName: '半磅', quantity: 2 },
        { productName: '濾掛包綜合', variantName: '10 入', quantity: 1 },
      ]),
    ).toBe('耶加雪菲 半磅 x 2#濾掛包綜合 10 入 x 1');
  });

  it('R6 剛好 400 位元組不改、401 位元組改成 等 N 項', () => {
    // 'a'×k + ' S x 1'（6）+ '#'（1）+ 'B M x 2'（7）= k + 14
    const second = { productName: 'B', variantName: 'M', quantity: 2 };
    const exact = [{ productName: 'a'.repeat(386), variantName: 'S', quantity: 1 }, second];
    expect(bytes(buildItemName(exact))).toBe(400);
    expect(buildItemName(exact)).toBe(`${'a'.repeat(386)} S x 1#B M x 2`);

    const over = [{ productName: 'a'.repeat(387), variantName: 'S', quantity: 1 }, second];
    // 第一項名稱（'a'×387 + ' S'）超過 100 字，截到 100 字
    expect(buildItemName(over)).toBe(`${'a'.repeat(100)} 等 2 項`);
  });

  it('R6 用 UTF-8 位元組算：中文一字 3 位元組', () => {
    // '豆'×m + ' ab x 1' → 3m + 7 位元組；m = 131 → 400 位元組（只有 138 個字）
    const at400 = [{ productName: '豆'.repeat(131), variantName: 'ab', quantity: 1 }];
    expect(buildItemName(at400)).toBe(`${'豆'.repeat(131)} ab x 1`);

    // m = 132 → 403 位元組（139 個字，用字數算的話不會超過）
    const at403 = [{ productName: '豆'.repeat(132), variantName: 'ab', quantity: 1 }];
    expect(buildItemName(at403)).toBe(`${'豆'.repeat(100)} 等 1 項`);
  });

  it('R6 名稱裡的 # 換成全形 ＃，< 和 > 拿掉', () => {
    expect(
      buildItemName([{ productName: '綜合#1 <b>特調</b>', variantName: '<半磅>#A', quantity: 1 }]),
    ).toBe('綜合＃1 b特調/b 半磅＃A x 1');
  });

  it('R6 超過 400 位元組時，第一項名稱也照樣換 # 和拿掉 < >', () => {
    const items = [
      { productName: '#<豆>', variantName: '半磅', quantity: 1 },
      { productName: '豆'.repeat(200), variantName: '半磅', quantity: 1 },
    ];
    expect(buildItemName(items)).toBe('＃豆 半磅 等 2 項');
  });

  it('R6 第一項名稱 150 字截到 100 字', () => {
    const items = [
      { productName: '豆'.repeat(150), variantName: '半磅', quantity: 1 },
      { productName: '濾掛', variantName: '10 入', quantity: 1 },
    ];
    expect(buildItemName(items)).toBe(`${'豆'.repeat(100)} 等 2 項`);
  });

  it('R6 截到 100 字不切壞 emoji', () => {
    const items = [{ productName: '😀'.repeat(150), variantName: 'S', quantity: 1 }];
    const result = buildItemName(items);
    expect(result).toBe(`${'😀'.repeat(100)} 等 1 項`);
    expect(result.isWellFormed()).toBe(true);
  });

  it('R6 改成 等 N 項 之後一定在 400 位元組以內', () => {
    const items = Array.from({ length: 99 }, () => ({ productName: '豆'.repeat(150), variantName: '半磅', quantity: 10 }));
    const result = buildItemName(items);
    expect(result).toBe(`${'豆'.repeat(100)} 等 99 項`);
    expect(bytes(result)).toBeLessThanOrEqual(400);
  });
});

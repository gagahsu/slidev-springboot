// 003 T1 lib/cart/rules.ts：伺服器與訪客購物車共用的規則（規格 R2～R5、R7、R11；plan §3.1）。
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CART_MESSAGES,
  FREE_SHIPPING_THRESHOLD,
  MAX_MERGE_LINES,
  MAX_QTY,
  SHIPPING_FEE,
  calcTotals,
  cartItemIssue,
  checkAdd,
  checkQuantity,
  checkSetQuantity,
  lineIssue,
  mergedQuantity,
} from '@/lib/cart/rules';
import { COMMON_MESSAGES } from '@/lib/messages';
import { AUTH_MESSAGES } from '@/lib/validation/auth';

const LIMIT = { status: 400, message: '每個規格最多 10 件' };
const SOLD_OUT = { status: 409, message: '這個規格已售完' };
const OFF_SHELF = { status: 400, message: '這個商品已下架' };
const BAD = { status: 400, message: '資料格式不正確' };
const short = (n: number) => ({ status: 409, message: `庫存不足，剩 ${n} 件` });

describe('常數與訊息', () => {
  it('上限、合併行數、免運門檻、運費', () => {
    expect([MAX_QTY, MAX_MERGE_LINES, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE]).toEqual([10, 50, 1000, 80]);
  });

  it('訊息一字不差（規格錯誤訊息表、AC-15）', () => {
    expect(CART_MESSAGES).toMatchObject({
      maxQty: '每個規格最多 10 件',
      minQty: '數量至少 1',
      soldOut: '這個規格已售完',
      offShelf: '這個商品已下架',
      variantNotFound: '找不到這個規格',
      notInCart: '購物車裡沒有這個商品',
      badRequest: '資料格式不正確',
      guestEstimate: '訪客的金額是用加入購物車時的價格估算的，登入後會用最新價格重新計算。',
    });
    expect(CART_MESSAGES.stockShort(3)).toBe('庫存不足，剩 3 件');
  });
});

describe('checkAdd（加入：已有 + 這次）', () => {
  it('AC-01 庫存夠、沒超過上限 → 通過', () => {
    expect(checkAdd({ existing: 0, adding: 2, stock: 20, onSale: true })).toBeNull();
    expect(checkAdd({ existing: 2, adding: 3, stock: 20, onSale: true })).toBeNull();
    expect(checkAdd({ existing: 0, adding: 10, stock: 10, onSale: true })).toBeNull();
  });

  it('AC-03 已有 8 再加 3 → 400 每個規格最多 10 件', () => {
    expect(checkAdd({ existing: 8, adding: 3, stock: 50, onSale: true })).toEqual(LIMIT);
  });

  it('AC-03 上限比庫存先檢查：已有 8、加 3、庫存 5 → 上限訊息', () => {
    expect(checkAdd({ existing: 8, adding: 3, stock: 5, onSale: true })).toEqual(LIMIT);
  });

  it('AC-04 庫存 3 加 4 → 409 庫存不足，剩 3 件', () => {
    expect(checkAdd({ existing: 0, adding: 4, stock: 3, onSale: true })).toEqual(short(3));
  });

  it('AC-04 已有 1、庫存 3、加 3 → 還是剩 3 件（N = 目前庫存）', () => {
    expect(checkAdd({ existing: 1, adding: 3, stock: 3, onSale: true })).toEqual(short(3));
  });

  it('AC-17 庫存 0 → 409 這個規格已售完，不管數量多少（售完比上限先檢查）', () => {
    expect(checkAdd({ existing: 0, adding: 1, stock: 0, onSale: true })).toEqual(SOLD_OUT);
    expect(checkAdd({ existing: 8, adding: 3, stock: 0, onSale: true })).toEqual(SOLD_OUT);
  });

  it('AC-05 下架 → 400 這個商品已下架（比售完先檢查）', () => {
    expect(checkAdd({ existing: 0, adding: 1, stock: 5, onSale: false })).toEqual(OFF_SHELF);
    expect(checkAdd({ existing: 0, adding: 1, stock: 0, onSale: false })).toEqual(OFF_SHELF);
  });

  it('AC-13 這次的數量格式先檢查：2.5 → 資料格式不正確、0 → 數量至少 1、11 → 上限', () => {
    expect(checkAdd({ existing: 0, adding: 2.5, stock: 0, onSale: false })).toEqual(BAD);
    expect(checkAdd({ existing: 0, adding: 0, stock: 5, onSale: true })).toEqual({ status: 400, message: '數量至少 1' });
    expect(checkAdd({ existing: 0, adding: 11, stock: 0, onSale: true })).toEqual(LIMIT);
  });
});

describe('checkQuantity', () => {
  it('AC-13 不是整數 → 資料格式不正確；< 1 → 數量至少 1；> 10 → 上限；1～10 通過', () => {
    for (const q of [2.5, Number.NaN, Number.POSITIVE_INFINITY]) expect(checkQuantity(q)).toEqual(BAD);
    expect(checkQuantity(0)).toEqual({ status: 400, message: '數量至少 1' });
    expect(checkQuantity(-1)).toEqual({ status: 400, message: '數量至少 1' });
    expect(checkQuantity(11)).toEqual(LIMIT);
    expect(checkQuantity(1)).toBeNull();
    expect(checkQuantity(10)).toBeNull();
  });
});

describe('checkSetQuantity（改數量：直接設成這個數字）', () => {
  it('AC-13 改成 11 → 400 每個規格最多 10 件', () => {
    expect(checkSetQuantity({ quantity: 11, stock: 50, onSale: true })).toEqual(LIMIT);
  });

  it('AC-13 超過庫存 → 409 庫存不足，剩 N 件；庫存以內通過', () => {
    expect(checkSetQuantity({ quantity: 4, stock: 3, onSale: true })).toEqual(short(3));
    expect(checkSetQuantity({ quantity: 3, stock: 3, onSale: true })).toBeNull();
  });

  it('AC-16 下架 → 400 這個商品已下架', () => {
    expect(checkSetQuantity({ quantity: 2, stock: 5, onSale: false })).toEqual(OFF_SHELF);
  });

  it('AC-17 庫存 0 → 409 這個規格已售完', () => {
    expect(checkSetQuantity({ quantity: 1, stock: 0, onSale: true })).toEqual(SOLD_OUT);
  });
});

describe('lineIssue（R11）', () => {
  it('AC-19 可購買 → null；已下架／規格已刪除 → 已下架；庫存 0 → 已售完；數量 > 庫存 → 庫存不足', () => {
    expect(lineIssue({ onSale: true, deleted: false, stock: 20, quantity: 2 })).toBeNull();
    expect(lineIssue({ onSale: true, deleted: false, stock: 3, quantity: 3 })).toBeNull();
    expect(lineIssue({ onSale: false, deleted: false, stock: 5, quantity: 1 })).toBe('這個商品已下架');
    expect(lineIssue({ onSale: true, deleted: true, stock: 5, quantity: 1 })).toBe('這個商品已下架');
    expect(lineIssue({ onSale: true, deleted: false, stock: 0, quantity: 1 })).toBe('這個規格已售完');
    expect(lineIssue({ onSale: true, deleted: false, stock: 2, quantity: 3 })).toBe('庫存不足，剩 2 件');
  });
});

describe('cartItemIssue（畫面用 CartItem 的欄位推原因，R11；plan §3.2）', () => {
  it('AC-19 available → null；庫存 0 → 已售完；數量 > 庫存 → 庫存不足，剩 N 件；其他不能買的 → 已下架', () => {
    expect(cartItemIssue({ available: true, stock: 10, quantity: 2 })).toBeNull();
    expect(cartItemIssue({ available: false, stock: 10, quantity: 1 })).toBe('這個商品已下架');
    expect(cartItemIssue({ available: false, stock: 2, quantity: 3 })).toBe('庫存不足，剩 2 件');
    // 庫存 0 先於「庫存不足」：跟 lineIssue 的順序一樣
    expect(cartItemIssue({ available: false, stock: 0, quantity: 3 })).toBe('這個規格已售完');
  });

  it('已下架而且庫存 0 → 顯示「售完」（契約分不出來，tasks.md 2026-12-15 接受）', () => {
    expect(cartItemIssue({ available: false, stock: 0, quantity: 1 })).toBe('這個規格已售完');
  });
});

describe('calcTotals（R5、R11）', () => {
  it('AC-06 小計 999 → 運費 80、總額 1079、還差 1 元', () => {
    expect(calcTotals([{ price: 333, quantity: 3, available: true }])).toEqual({
      itemsAmount: 999,
      shippingFee: 80,
      totalAmount: 1079,
      freeShippingGap: 1,
    });
  });

  it('AC-07 小計 1000 → 運費 0、總額 1000', () => {
    expect(calcTotals([{ price: 500, quantity: 2, available: true }])).toEqual({
      itemsAmount: 1000,
      shippingFee: 0,
      totalAmount: 1000,
      freeShippingGap: 0,
    });
  });

  it('AC-08 空的 → 全部 0', () => {
    expect(calcTotals([])).toEqual({ itemsAmount: 0, shippingFee: 0, totalAmount: 0, freeShippingGap: 0 });
  });

  it('AC-19 只算可購買的行：A 450×2、B 600×1（下架）、C 300×3（庫存 2）→ 900／80／980', () => {
    expect(
      calcTotals([
        { price: 450, quantity: 2, available: true },
        { price: 600, quantity: 1, available: false },
        { price: 300, quantity: 3, available: false },
      ]),
    ).toEqual({ itemsAmount: 900, shippingFee: 80, totalAmount: 980, freeShippingGap: 100 });
  });

  it('AC-08 全部都是不能買的行 → 運費 0（R5「沒有可購買的行」）', () => {
    expect(calcTotals([{ price: 600, quantity: 1, available: false }])).toEqual({
      itemsAmount: 0,
      shippingFee: 0,
      totalAmount: 0,
      freeShippingGap: 0,
    });
  });
});

describe('mergedQuantity（R7）', () => {
  it('AC-09 3 + 2 → 5', () => {
    expect(mergedQuantity({ existing: 2, incoming: 3, stock: 50 })).toBe(5);
  });

  it('AC-10 7 + 6（庫存 50）→ 10；0 + 6（庫存 4）→ 4', () => {
    expect(mergedQuantity({ existing: 7, incoming: 6, stock: 50 })).toBe(10);
    expect(mergedQuantity({ existing: 0, incoming: 6, stock: 4 })).toBe(4);
  });

  it('AC-18 資料庫 7、庫存變 4、瀏覽器 1 → 4', () => {
    expect(mergedQuantity({ existing: 7, incoming: 1, stock: 4 })).toBe(4);
  });
});

describe('rules.ts 不含伺服器程式（plan §3.1）', () => {
  const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8');

  it('只 import 型別和 lib/messages.ts', () => {
    const src = read('lib/cart/rules.ts');
    expect(src).not.toMatch(/\brequire\s*\(|\bimport\s*\(/);
    const imports = [...src.matchAll(/^\s*(import|export)\b[^;]*?\bfrom\s+['"]([^'"]+)['"]/gm)].map((m) => ({
      typeOnly: /^\s*(import|export)\s+type\b/.test(m[0]),
      from: m[2],
    }));
    const bare = [...src.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)];
    expect(bare).toEqual([]);
    for (const i of imports) {
      if (!i.typeOnly) expect(i.from).toBe('@/lib/messages');
    }
  });

  it('lib/messages.ts 不 import 任何東西', () => {
    expect(read('lib/messages.ts')).not.toMatch(/^\s*import\b|\bimport\s*\(|\brequire\s*\(|\bfrom\s+['"]/m);
  });

  it('資料格式不正確只有一份：auth、http、cart 都引用 lib/messages.ts', () => {
    expect(CART_MESSAGES.badRequest).toBe(COMMON_MESSAGES.badRequest);
    expect(AUTH_MESSAGES.badRequest).toBe(COMMON_MESSAGES.badRequest);
    for (const f of ['lib/cart/rules.ts', 'lib/validation/auth.ts', 'lib/http.ts']) {
      // 只看字串字面值（註解裡提到這句話沒關係）
      expect(read(f), f).not.toMatch(/['"`][^'"`\n]*資料格式不正確/);
    }
  });
});

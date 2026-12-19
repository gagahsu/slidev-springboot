// 003 T7 lib/cart/guest-cart.ts：訪客購物車（存在 localStorage）的純函式（規格 R9、R10；plan §3.2）。
import { describe, expect, it } from 'vitest';
import { calcTotals } from '@/lib/cart/rules';
import { addGuest, parseStored, removeGuest, setGuestQuantity, toCart, type GuestLine } from '@/lib/cart/guest-cart';

const line = (over: Partial<GuestLine> = {}): GuestLine => ({
  variantId: 11,
  productId: 6,
  productName: '衣索比亞 耶加雪菲',
  variantName: '半磅 / 淺焙',
  imageUrl: '/uploads/product-6.jpg',
  price: 450,
  stock: 20,
  quantity: 2,
  ...over,
});

const LIMIT = { status: 400, message: '每個規格最多 10 件' };
const SOLD_OUT = { status: 409, message: '這個規格已售完' };
const short = (n: number) => ({ status: 409, message: `庫存不足，剩 ${n} 件` });

describe('addGuest', () => {
  it('AC-01 空的購物車加規格 11 × 2（單價 450）→ 一行、數量 2、小計 900', () => {
    const { items, error } = addGuest([], line({ quantity: 2 }));
    expect(error).toBeNull();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ variantId: 11, quantity: 2 });
    expect(toCart(items).items[0].subtotal).toBe(900);
  });

  it('AC-02 已有規格 11 × 2，再加 × 3 → 還是一行、數量 5', () => {
    const first = addGuest([], line({ quantity: 2 })).items;
    const { items, error } = addGuest(first, line({ quantity: 3 }));
    expect(error).toBeNull();
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(5);
  });

  it('AC-02 再加一次時，價格與庫存換成這次的值（R10），其他行不動、順序不變', () => {
    const start = [line({ variantId: 11, price: 450, stock: 20, quantity: 2 }), line({ variantId: 12, quantity: 1 })];
    const { items, error } = addGuest(start, line({ variantId: 11, price: 480, stock: 6, quantity: 1 }));
    expect(error).toBeNull();
    expect(items.map((l) => l.variantId)).toEqual([11, 12]);
    expect(items[0]).toMatchObject({ price: 480, stock: 6, quantity: 3 });
    expect(items[1]).toEqual(start[1]);
  });

  it('AC-02 再加一次時用新的庫存檢查（R10）：原本存庫存 20、數量 2，這次庫存 3 加 2 → 庫存不足，剩 3 件、購物車不變', () => {
    const start = [line({ stock: 20, quantity: 2 })];
    const { items, error } = addGuest(start, line({ stock: 3, quantity: 2 }));
    expect(error).toEqual(short(3));
    expect(items).toEqual(start);
  });

  it('AC-17 庫存 0 加 × 1 → 409 這個規格已售完、購物車不變', () => {
    const start = [line({ variantId: 12, quantity: 1 })];
    const { items, error } = addGuest(start, line({ variantId: 11, stock: 0, quantity: 1 }));
    expect(error).toEqual(SOLD_OUT);
    expect(items).toEqual(start);
  });

  it('相加後超過 10 件 → 上限訊息（R2，訊息與伺服器相同）', () => {
    const start = [line({ quantity: 8 })];
    const { items, error } = addGuest(start, line({ quantity: 3 }));
    expect(error).toEqual(LIMIT);
    expect(items).toEqual(start);
  });

  it('不會改到傳進來的陣列', () => {
    const start = [line({ quantity: 2 })];
    const copy = structuredClone(start);
    addGuest(start, line({ quantity: 3 }));
    expect(start).toEqual(copy);
  });
});

describe('setGuestQuantity', () => {
  it('AC-14 把數量改成 11 → 每個規格最多 10 件、數量不變', () => {
    const start = [line({ quantity: 2 })];
    const { items, error } = setGuestQuantity(start, 11, 11);
    expect(error).toEqual(LIMIT);
    expect(items).toEqual(start);
  });

  it('AC-14 庫存 3 的規格改成 4 → 庫存不足，剩 3 件、數量不變（用存著的庫存，R9）', () => {
    const start = [line({ stock: 3, quantity: 1 })];
    const { items, error } = setGuestQuantity(start, 11, 4);
    expect(error).toEqual(short(3));
    expect(items).toEqual(start);
  });

  it('AC-14 改到庫存以內 → 成功', () => {
    const { items, error } = setGuestQuantity([line({ stock: 3, quantity: 1 })], 11, 3);
    expect(error).toBeNull();
    expect(items[0].quantity).toBe(3);
  });

  it('改成 0、2.5 → 數量至少 1／資料格式不正確', () => {
    const start = [line()];
    expect(setGuestQuantity(start, 11, 0).error).toEqual({ status: 400, message: '數量至少 1' });
    expect(setGuestQuantity(start, 11, 2.5).error).toEqual({ status: 400, message: '資料格式不正確' });
  });

  it('不在購物車的規格 → 404 購物車裡沒有這個商品', () => {
    const start = [line()];
    const { items, error } = setGuestQuantity(start, 99, 1);
    expect(error).toEqual({ status: 404, message: '購物車裡沒有這個商品' });
    expect(items).toEqual(start);
  });
});

describe('removeGuest', () => {
  it('刪掉指定的規格；不在購物車也不報錯', () => {
    const start = [line({ variantId: 11 }), line({ variantId: 12 })];
    expect(removeGuest(start, 11).map((l) => l.variantId)).toEqual([12]);
    expect(removeGuest(start, 99)).toEqual(start);
  });
});

describe('toCart', () => {
  it('AC-01 金額跟 calcTotals 一致、每行 available: true、欄位跟契約的 CartItem 一樣', () => {
    const items = [line({ variantId: 11, price: 333, quantity: 3 })];
    const cart = toCart(items);
    expect(cart.items).toEqual([
      {
        variantId: 11,
        productId: 6,
        productName: '衣索比亞 耶加雪菲',
        variantName: '半磅 / 淺焙',
        imageUrl: '/uploads/product-6.jpg',
        price: 333,
        stock: 20,
        quantity: 3,
        subtotal: 999,
        available: true,
      },
    ]);
    expect(cart).toMatchObject({ itemsAmount: 999, shippingFee: 80, totalAmount: 1079, freeShippingGap: 1 });
  });

  it('多行、1000 元免運、空的購物車都跟 calcTotals 一致', () => {
    const many = [line({ variantId: 11, price: 450, quantity: 2 }), line({ variantId: 12, price: 100, quantity: 1 })];
    for (const items of [many, [], [line({ price: 500, quantity: 2 })]]) {
      const { itemsAmount, shippingFee, totalAmount, freeShippingGap } = toCart(items);
      expect({ itemsAmount, shippingFee, totalAmount, freeShippingGap }).toEqual(calcTotals(items.map((l) => ({ price: l.price, quantity: l.quantity, available: true }))));
    }
    expect(toCart([])).toEqual({ items: [], itemsAmount: 0, shippingFee: 0, totalAmount: 0, freeShippingGap: 0 });
  });
});

describe('parseStored（瀏覽器的資料不可信）', () => {
  it('正常的資料原樣讀回來', () => {
    const items = [line({ variantId: 11 }), line({ variantId: 12, imageUrl: null })];
    expect(parseStored(JSON.stringify(items))).toEqual(items);
  });

  it('null、壞掉的 JSON、不是陣列 → 空的購物車', () => {
    expect(parseStored(null)).toEqual([]);
    expect(parseStored('{oops')).toEqual([]);
    expect(parseStored('{"items":[]}')).toEqual([]);
    expect(parseStored('null')).toEqual([]);
  });

  it('欄位型別不對、少欄位的行丟掉，其他行保留', () => {
    const good = line({ variantId: 11 });
    const bad = [
      { ...line({ variantId: 12 }), price: '450' },
      { ...line({ variantId: 13 }), productName: 1 },
      { ...line({ variantId: 14 }), imageUrl: 5 },
      { ...line({ variantId: 15 }), variantId: -1 },
      { ...line({ variantId: 16 }), stock: -1 },
      { ...line({ variantId: 17 }), price: 1.5 },
      { ...line({ variantId: 18 }), variantName: undefined }, // JSON.stringify 會拿掉這個欄位（少欄位）
      null,
      'x',
    ];
    expect(parseStored(JSON.stringify([good, ...bad]))).toEqual([good]);
  });

  it('數量不在 1～10 或不是整數的行丟掉', () => {
    const good = line({ variantId: 11, quantity: 10 });
    const bad = [0, 11, 2.5, '2'].map((q, i) => ({ ...line({ variantId: 20 + i }), quantity: q }));
    expect(parseStored(JSON.stringify([good, ...bad]))).toEqual([good]);
  });

  it('同一個 variantId 出現兩次只留第一行', () => {
    const items = [line({ variantId: 11, quantity: 2 }), line({ variantId: 11, quantity: 5 })];
    expect(parseStored(JSON.stringify(items))).toEqual([items[0]]);
  });

  it('只留已知的欄位', () => {
    const stored = [{ ...line(), extra: 'x' }];
    expect(parseStored(JSON.stringify(stored))).toEqual([line()]);
  });
});

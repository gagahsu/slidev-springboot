// 訪客購物車的純函式（003 規格 R9、R10；plan §3.2）。
// 資料存在瀏覽器的 localStorage（components/cart/guest-cart-store.ts 負責讀寫），這裡只處理陣列。
// 上限、庫存、售完、金額全部交給 lib/cart/rules.ts，所以訊息跟伺服器一樣（R9）。
// price、stock 是「加入當時」的值：改數量用存著的庫存檢查；合併時以後端為準（R7）。
// 不做下架檢查：明細頁看不到下架商品，加不進來；後來才下架的，合併時伺服器會略過。
import type { Cart } from '@/lib/types';
import { CART_MESSAGES, MAX_QTY, calcTotals, checkAdd, checkSetQuantity, type RuleError } from '@/lib/cart/rules';

/** localStorage 裡的一行：顯示要用的欄位 + 加入當時的價格與庫存 */
export type GuestLine = {
  variantId: number;
  productId: number;
  productName: string;
  variantName: string;
  imageUrl: string | null;
  price: number;
  stock: number;
  quantity: number;
};

/** 檢查不過時 items 是原本的陣列（數量不變），error 是要顯示的訊息 */
export type GuestResult = { items: GuestLine[]; error: RuleError | null };

const isPositiveInt = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;
const isNonNegativeInt = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

function toLine(v: unknown): GuestLine | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  if (!isPositiveInt(o.variantId) || !isPositiveInt(o.productId)) return null;
  if (typeof o.productName !== 'string' || typeof o.variantName !== 'string') return null;
  if (o.imageUrl !== null && typeof o.imageUrl !== 'string') return null;
  if (!isNonNegativeInt(o.price) || !isNonNegativeInt(o.stock)) return null;
  if (!isPositiveInt(o.quantity) || o.quantity > MAX_QTY) return null;
  return {
    variantId: o.variantId,
    productId: o.productId,
    productName: o.productName,
    variantName: o.variantName,
    imageUrl: o.imageUrl,
    price: o.price,
    stock: o.stock,
    quantity: o.quantity,
  };
}

/**
 * 讀 localStorage 的字串。瀏覽器的資料可以被改、不可信：
 * JSON 壞掉或不是陣列 → 空的；欄位型別不對、數量不在 1～10 的行丟掉；同一個規格重複只留第一行。
 */
export function parseStored(raw: string | null): GuestLine[] {
  if (raw === null) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const seen = new Set<number>();
  const items: GuestLine[] = [];
  for (const v of data) {
    const l = toLine(v);
    if (l === null || seen.has(l.variantId)) continue;
    seen.add(l.variantId);
    items.push(l);
  }
  return items;
}

/**
 * 加入（R1～R3、R9、R10）：input 是明細頁剛從伺服器拿到的資料 + 這次的數量。
 * 同一個規格再加一次：數量相加，價格、庫存等換成這次的值，並用新的庫存檢查。
 */
export function addGuest(items: readonly GuestLine[], input: GuestLine): GuestResult {
  const index = items.findIndex((l) => l.variantId === input.variantId);
  const existing = index === -1 ? 0 : items[index].quantity;
  const error = checkAdd({ existing, adding: input.quantity, stock: input.stock, onSale: true });
  if (error) return { items: [...items], error };
  const next = { ...input, quantity: existing + input.quantity };
  if (index === -1) return { items: [...items, next], error: null };
  return { items: items.map((l, i) => (i === index ? next : l)), error: null };
}

/** 改數量（R2、R3、R9、AC-14）：用存著的庫存檢查 */
export function setGuestQuantity(items: readonly GuestLine[], variantId: number, qty: number): GuestResult {
  const line = items.find((l) => l.variantId === variantId);
  if (!line) return { items: [...items], error: { status: 404, message: CART_MESSAGES.notInCart } };
  const error = checkSetQuantity({ quantity: qty, stock: line.stock, onSale: true });
  if (error) return { items: [...items], error };
  return { items: items.map((l) => (l.variantId === variantId ? { ...l, quantity: qty } : l)), error: null };
}

/** 刪除；不在購物車也不報錯（跟 DELETE API 一樣） */
export function removeGuest(items: readonly GuestLine[], variantId: number): GuestLine[] {
  return items.filter((l) => l.variantId !== variantId);
}

/** 轉成跟 GET /api/cart 一樣的 Cart，交給同一個 <CartView>；金額是估算（R10），每行 available: true */
export function toCart(items: readonly GuestLine[]): Cart {
  const lines = items.map((l) => ({
    variantId: l.variantId,
    productId: l.productId,
    productName: l.productName,
    variantName: l.variantName,
    imageUrl: l.imageUrl,
    price: l.price,
    stock: l.stock,
    quantity: l.quantity,
    subtotal: l.price * l.quantity,
    available: true,
  }));
  return { items: lines, ...calcTotals(lines) };
}

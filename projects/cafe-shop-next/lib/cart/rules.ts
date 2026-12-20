// 購物車共用規則（003 規格 R2～R5、R7、R9、R11；plan §3.1）。
// 伺服器（lib/services/cart.ts，用資料庫的值）與訪客購物車（瀏覽器，用 localStorage 的值）都呼叫這裡，
// 所以訊息和算法只有一份。只能 import 型別和 lib/messages.ts（tests/unit/cart-rules.test.ts 會檢查）。
// 檢查函式回傳 RuleError | null、不丟錯：service 轉成 BizError，瀏覽器直接顯示 message。
import { COMMON_MESSAGES } from '@/lib/messages';

export const MAX_QTY = 10;
export const MAX_MERGE_LINES = 50;
export const FREE_SHIPPING_THRESHOLD = 1000;
export const SHIPPING_FEE = 80;

export const CART_MESSAGES = {
  maxQty: `每個規格最多 ${MAX_QTY} 件`,
  minQty: '數量至少 1',
  stockShort: (stock: number) => `庫存不足，剩 ${stock} 件`,
  soldOut: '這個規格已售完',
  offShelf: '這個商品已下架',
  variantNotFound: '找不到這個規格',
  notInCart: '購物車裡沒有這個商品',
  badRequest: COMMON_MESSAGES.badRequest,
  guestEstimate: '訪客的金額是用加入購物車時的價格估算的，登入後會用最新價格重新計算。',
  /** R12（v1.5）：購物車頁的到店自取提示，只是文字、金額照宅配算 */
  pickupNoShipping: '到店自取不用運費',
} as const;

export type RuleError = { status: 400 | 404 | 409; message: string };

export type CartTotals = {
  itemsAmount: number;
  /** 契約 Cart.shippingFee 是 enum [0, 80] */
  shippingFee: 0 | typeof SHIPPING_FEE;
  totalAmount: number;
  freeShippingGap: number;
};

/** 數量格式：不是整數 → 資料格式不正確；< 1 → 數量至少 1；> 10 → 每個規格最多 10 件 */
export function checkQuantity(qty: number): RuleError | null {
  if (!Number.isInteger(qty)) return { status: 400, message: CART_MESSAGES.badRequest };
  if (qty < 1) return { status: 400, message: CART_MESSAGES.minQty };
  if (qty > MAX_QTY) return { status: 400, message: CART_MESSAGES.maxQty };
  return null;
}

/**
 * 數量格式之後的共用順序（規格存不存在由 service 先判斷）：
 * 下架 → 售完（庫存 0，不管數量）→ 上限 → 庫存（N = 目前庫存，R3）。
 */
function checkTarget(total: number, stock: number, onSale: boolean): RuleError | null {
  if (!onSale) return { status: 400, message: CART_MESSAGES.offShelf };
  if (stock <= 0) return { status: 409, message: CART_MESSAGES.soldOut };
  if (total > MAX_QTY) return { status: 400, message: CART_MESSAGES.maxQty };
  if (total > stock) return { status: 409, message: CART_MESSAGES.stockShort(stock) };
  return null;
}

/** 加入（R1～R4）：existing 是購物車裡已有的數量（伺服器要用鎖住後讀到的值），adding 是這次的數量 */
export function checkAdd(input: { existing: number; adding: number; stock: number; onSale: boolean }): RuleError | null {
  return checkQuantity(input.adding) ?? checkTarget(input.existing + input.adding, input.stock, input.onSale);
}

/** 改數量（R2～R4、AC-13、AC-14、AC-16）：直接設成 quantity */
export function checkSetQuantity(input: { quantity: number; stock: number; onSale: boolean }): RuleError | null {
  return checkQuantity(input.quantity) ?? checkTarget(input.quantity, input.stock, input.onSale);
}

/** 會員購物車的一行能不能買（R11）：null = 可購買；否則是要顯示的原因 */
export function lineIssue(line: { onSale: boolean; deleted: boolean; stock: number; quantity: number }): string | null {
  if (!line.onSale || line.deleted) return CART_MESSAGES.offShelf;
  if (line.stock <= 0) return CART_MESSAGES.soldOut;
  if (line.quantity > line.stock) return CART_MESSAGES.stockShort(line.stock);
  return null;
}

/**
 * 畫面用：從契約 CartItem 的欄位推不能買的原因（R11、AC-19；plan §3.2）。
 * 契約只給 available、stock、quantity，所以 available 是 false、庫存 > 0、數量沒超過庫存 → 一定是下架或規格已刪除。
 * 已下架而且庫存 0 的行會顯示「售完」：兩個都是真的原因，這一版接受（tasks.md 2026-12-15）。
 */
export function cartItemIssue(item: { available: boolean; stock: number; quantity: number }): string | null {
  if (item.available) return null;
  if (item.stock <= 0) return CART_MESSAGES.soldOut;
  if (item.quantity > item.stock) return CART_MESSAGES.stockShort(item.stock);
  return CART_MESSAGES.offShelf;
}

/** 金額（R5、R11）：只加總 available 的行；沒有可購買的金額時不收運費 */
export function calcTotals(lines: readonly { price: number; quantity: number; available: boolean }[]): CartTotals {
  const itemsAmount = lines.reduce((sum, l) => (l.available ? sum + l.price * l.quantity : sum), 0);
  const shippingFee = itemsAmount === 0 || itemsAmount >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const freeShippingGap = itemsAmount > 0 && itemsAmount < FREE_SHIPPING_THRESHOLD ? FREE_SHIPPING_THRESHOLD - itemsAmount : 0;
  return { itemsAmount, shippingFee, totalAmount: itemsAmount + shippingFee, freeShippingGap };
}

/** 合併後的數量（R7、AC-10、AC-18）：min(相加, 10, 目前庫存)；資料庫原本超過庫存也會被調低 */
export function mergedQuantity(input: { existing: number; incoming: number; stock: number }): number {
  return Math.min(input.existing + input.incoming, MAX_QTY, input.stock);
}

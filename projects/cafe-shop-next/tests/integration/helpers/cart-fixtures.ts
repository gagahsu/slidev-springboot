// 購物車測試資料（003 plan §2）：會員、商品與規格（指定價格、庫存、上下架、已刪除）、購物車行。
// 直接寫資料庫，不經過 API。
import { createUser, type UserInput } from './auth-fixtures';
import { createCategory, createProduct, type VariantInput } from './catalog-fixtures';
import { prisma } from './db';

let seq = 0;

/** 建一個會員（USER） */
export function createCartUser(input: UserInput = {}) {
  return createUser(input);
}

export type CartProductInput = {
  name?: string;
  status?: 'ON_SALE' | 'OFF_SHELF';
  imageUrl?: string | null;
  /** 沒給就是一個 300 元、庫存 10 的規格 */
  variants?: VariantInput[];
  /** 沒給就建一個新分類 */
  categoryId?: number;
};

/** 建一個商品與規格；回傳商品和它的規格（含已刪除的，依建立順序） */
export async function createCartProduct(input: CartProductInput = {}) {
  const n = ++seq;
  const categoryId = input.categoryId ?? (await createCategory(`購物車分類${n}`)).id;
  const product = await createProduct({
    categoryId,
    name: input.name ?? `購物車商品${n}`,
    status: input.status,
    imageUrl: input.imageUrl,
    variants: input.variants,
  });
  const variants = await prisma.productVariant.findMany({ where: { productId: product.id }, orderBy: { id: 'asc' } });
  return { product, variants };
}

/** 直接放一行進購物車；createdAt 可指定（測排序） */
export function createCartItem(input: { userId: number; variantId: number; quantity: number; createdAt?: Date }) {
  return prisma.cartItem.create({ data: input });
}

/** 這位會員的購物車行（依 id），只取 variantId、quantity：拿來確認「購物車不變」 */
export async function cartRows(userId: number) {
  const rows = await prisma.cartItem.findMany({ where: { userId }, orderBy: { id: 'asc' } });
  return rows.map((r) => ({ variantId: r.variantId, quantity: r.quantity }));
}

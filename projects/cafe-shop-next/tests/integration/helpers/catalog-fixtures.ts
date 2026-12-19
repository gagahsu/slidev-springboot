// 商品測試資料：建分類、商品、規格。
// minPrice 照 002 R4 算（沒被刪除的規格裡最便宜的，不管庫存）——正式環境由 006 的商品 service 在同一個交易裡重算。
import { prisma } from './db';

let skuSeq = 0;

export async function createCategory(name: string, sortOrder = 0) {
  return prisma.category.create({ data: { name, sortOrder } });
}

export type VariantInput = {
  name?: string;
  price: number;
  stock?: number;
  sortOrder?: number;
  /** true = 已刪除（deletedAt 有值） */
  deleted?: boolean;
};

export type ProductInput = {
  categoryId: number;
  name: string;
  status?: 'ON_SALE' | 'OFF_SHELF';
  sortOrder?: number;
  createdAt?: Date;
  description?: string | null;
  imageUrl?: string | null;
  /** 至少一個規格（006 R2）；沒給就是一個 300 元、庫存 10 的規格 */
  variants?: VariantInput[];
};

export async function createProduct(input: ProductInput) {
  const variants = input.variants ?? [{ price: 300, stock: 10 }];
  const alive = variants.filter((v) => !v.deleted);
  if (alive.length === 0) throw new Error('測試資料：商品至少要有一個沒被刪除的規格（006 R2）');
  const minPrice = Math.min(...alive.map((v) => v.price));
  return prisma.product.create({
    data: {
      categoryId: input.categoryId,
      name: input.name,
      status: input.status ?? 'ON_SALE',
      sortOrder: input.sortOrder ?? 0,
      createdAt: input.createdAt,
      description: input.description ?? null,
      imageUrl: input.imageUrl ?? null,
      minPrice,
      variants: {
        create: variants.map((v, i) => ({
          name: v.name ?? `規格${i + 1}`,
          sku: `TEST-${++skuSeq}`,
          price: v.price,
          stock: v.stock ?? 10,
          sortOrder: v.sortOrder ?? i,
          deletedAt: v.deleted ? new Date() : null,
        })),
      },
    },
  });
}

/** 建 n 個上架商品，名稱 `${prefix}01`、`${prefix}02`…，sortOrder 依序 */
export async function createManyProducts(categoryId: number, n: number, prefix = '商品') {
  const out = [];
  for (let i = 1; i <= n; i++) {
    out.push(await createProduct({ categoryId, name: `${prefix}${String(i).padStart(2, '0')}`, sortOrder: i }));
  }
  return out;
}

// 商品與分類（002）的商業規則。route.ts 和頁面都呼叫這裡，不直接用 Prisma（constitution §2）。
import { prisma } from '@/lib/db';
import { BizError } from '@/lib/http';
import type { Prisma } from '@/lib/generated/prisma/client';
import type { Category, ProductDetail, ProductListItem, ProductPage } from '@/lib/types';
import type { ProductListQuery, ProductSort } from '@/lib/validation/catalog';

/**
 * 分類列表，依 sortOrder、id 排（R5）。沒有快取；頁面與 API 用 lib/cache/categories.ts 的 getCachedCategories()。
 * 只回 id、name、sortOrder（契約的 Category），不回 createdAt 等欄位。
 */
export async function listCategories(): Promise<Category[]> {
  return prisma.category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: { id: true, name: true, sortOrder: true },
  });
}

// 每種排序都加 id 當第二排序，換頁時順序才穩定（plan §3.1）
const ORDER_BY: Record<ProductSort | 'default', Prisma.ProductOrderByWithRelationInput[]> = {
  'price,asc': [{ minPrice: 'asc' }, { id: 'asc' }],
  'price,desc': [{ minPrice: 'desc' }, { id: 'asc' }],
  'createdAt,desc': [{ createdAt: 'desc' }, { id: 'desc' }],
  default: [{ sortOrder: 'asc' }, { id: 'asc' }],
};

const listSelect = {
  id: true,
  categoryId: true,
  name: true,
  description: true,
  imageUrl: true,
  status: true,
  minPrice: true,
  category: { select: { name: true } },
  // 只看沒被刪除的規格（R4）
  variants: { where: { deletedAt: null }, select: { stock: true } },
} satisfies Prisma.ProductSelect;

type ListRow = Prisma.ProductGetPayload<{ select: typeof listSelect }>;

function toListItem(row: ListRow): ProductListItem {
  return {
    id: row.id,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    name: row.name,
    description: row.description,
    // 起始價 = 沒被刪除的規格裡最便宜的，不管庫存（R4；minPrice 由 006 改規格時重算）
    price: row.minPrice,
    imageUrl: row.imageUrl,
    status: row.status,
    soldOut: row.variants.every((v) => v.stock === 0),
  };
}

/**
 * Prisma 的 contains 會變成 ILIKE '%keyword%'，不會跳脫 keyword 裡的 % 和 _（plan §5 風險，T3 測試確認過）。
 * PostgreSQL 的 LIKE 預設用反斜線跳脫，所以先跳脫 \、%、_，讓它們都當一般字元。
 */
function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** 上架商品列表（R1～R4）。query 要先用 parseProductListQuery 整理過。 */
export async function listProducts(query: ProductListQuery): Promise<ProductPage> {
  const { categoryId, keyword, sort, page, size } = query;
  const where: Prisma.ProductWhereInput = {
    status: 'ON_SALE',
    ...(categoryId !== undefined && { categoryId }),
    ...(keyword !== undefined && { name: { contains: escapeLike(keyword), mode: 'insensitive' } }),
  };

  // count 與 findMany 放同一個交易，拿到同一個快照
  const [totalElements, rows] = await prisma.$transaction([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: ORDER_BY[sort ?? 'default'],
      skip: page * size,
      take: size,
      select: listSelect,
    }),
  ]);

  return {
    content: rows.map(toListItem),
    page,
    size,
    totalElements,
    totalPages: Math.ceil(totalElements / size),
  };
}

const PRODUCT_NOT_FOUND = '找不到這個商品';
/** PostgreSQL integer 的上限；超過就不可能是存在的 id（也避免 Prisma 丟錯變成 500） */
const MAX_INT4 = 2_147_483_647;

const detailSelect = {
  id: true,
  categoryId: true,
  name: true,
  description: true,
  imageUrl: true,
  status: true,
  sortOrder: true,
  minPrice: true,
  category: { select: { name: true } },
  // 只列沒被刪除的規格，依 sortOrder、id 排（R4）
  variants: {
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: { id: true, name: true, sku: true, price: true, stock: true },
  },
} satisfies Prisma.ProductSelect;

type DetailRow = Prisma.ProductGetPayload<{ select: typeof detailSelect }>;

function toDetail(row: DetailRow): ProductDetail {
  return {
    id: row.id,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    name: row.name,
    description: row.description,
    price: row.minPrice,
    imageUrl: row.imageUrl,
    status: row.status,
    sortOrder: row.sortOrder,
    variants: row.variants.map((v) => ({ id: v.id, name: v.name, sku: v.sku, price: v.price, stock: v.stock })),
  };
}

/** 網址上的 id → 正整數；不合理就 undefined */
function parseId(raw: string): number | undefined {
  if (!/^\d+$/.test(raw)) return undefined;
  const n = Number(raw);
  return n >= 1 && n <= MAX_INT4 ? n : undefined;
}

/**
 * 上架商品明細（R1、R4；plan §3.3）。id 是網址上的字串。
 * id 不是正整數、找不到、下架 → 一律 404 找不到這個商品（AC-06）。
 */
export async function getProduct(id: string): Promise<ProductDetail> {
  const productId = parseId(id);
  if (productId === undefined) throw new BizError(404, PRODUCT_NOT_FOUND);

  const row = await prisma.product.findFirst({
    where: { id: productId, status: 'ON_SALE' },
    select: detailSelect,
  });
  if (!row) throw new BizError(404, PRODUCT_NOT_FOUND);
  return toDetail(row);
}

// 商品列表的查詢參數（plan §3.2；002 R2、R3）。
// 規格要求「給錯不報錯」：zod 在這裡用來「整理」，不合理的值一律回到預設值，不丟錯誤。
// API（app/api/products/route.ts）和列表頁（searchParams）都用 parseProductListQuery。
import { z } from 'zod';

export const PRODUCT_SORTS = ['price,asc', 'price,desc', 'createdAt,desc'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const DEFAULT_PAGE = 0;
export const DEFAULT_SIZE = 12;
export const MAX_SIZE = 50;

/** 只接受十進位整數字串（不接受 1.5、1e2、abc、空字串） */
const intString = z
  .string()
  .trim()
  .regex(/^-?\d+$/)
  .transform(Number);

export const productListQuery = z.object({
  // 不是正整數 → 不篩選
  categoryId: intString.pipe(z.number().int().positive()).optional().catch(undefined),
  // 去掉前後空白；只有空白 → 不篩選
  keyword: z
    .string()
    .trim()
    .transform((s) => (s === '' ? undefined : s))
    .optional()
    .catch(undefined),
  // 不在三個值裡 → undefined（用店家設定的順序，AC-04）
  sort: z.enum(PRODUCT_SORTS).optional().catch(undefined),
  // 沒給或不合理 → 0
  page: intString.pipe(z.number().int().min(0)).catch(DEFAULT_PAGE),
  // 沒給或不合理 → 12；超過 50 → 50（AC-05）
  size: intString
    .pipe(z.number().int().min(1))
    .transform((n) => Math.min(n, MAX_SIZE))
    .catch(DEFAULT_SIZE),
});

export type ProductListQuery = {
  categoryId?: number;
  keyword?: string;
  sort?: ProductSort;
  page: number;
  size: number;
};

type RawParams = URLSearchParams | Record<string, string | string[] | undefined>;

const KEYS = ['categoryId', 'keyword', 'sort', 'page', 'size'] as const;

/** 把網址參數整理成列表查詢條件；永遠不丟錯誤。值是陣列（?page=1&page=2）時取第一個。 */
export function parseProductListQuery(input: RawParams): ProductListQuery {
  const raw: Record<string, string | undefined> = {};
  for (const key of KEYS) {
    const v = input instanceof URLSearchParams ? (input.get(key) ?? undefined) : input[key];
    raw[key] = Array.isArray(v) ? v[0] : v;
  }
  const { categoryId, keyword, sort, page, size } = productListQuery.parse(raw);
  return { categoryId, keyword, sort, page, size };
}

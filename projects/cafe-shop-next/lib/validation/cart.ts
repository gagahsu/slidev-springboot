// 購物車 API 的請求檢查（003 規格錯誤訊息表、R7；plan §3.6）。
// - 一次只回第一個錯誤：handle() 取 issues[0]。
// - quantity 不是整數或沒給 → 資料格式不正確；< 1 → 數量至少 1；> 10 → 每個規格最多 10 件（跟 rules.ts 的 checkQuantity 同一套訊息）。
// - z.object 會丟掉多餘欄位（價格等），不報錯（constitution §3：不相信瀏覽器送來的金額）。
// - 網址的 variantId 不合格時訊息是「找不到這個規格」；handle() 對 ZodError 一律回 400，
//   所以 route 要用 safeParse 自己轉成 BizError(404)（T5）。
// - merge 只擋整包格式（items 不是陣列、沒給、超過 50 行）；個別壞掉的行原封不動交給 service 略過（R7、AC-20）。
import { z } from 'zod';
import { CART_MESSAGES, MAX_MERGE_LINES, MAX_QTY } from '@/lib/cart/rules';

/** PostgreSQL integer 的上限：超過的 id 不可能存在，也不能拿去查（Prisma 會丟錯 → 500） */
export const PG_INT_MAX = 2_147_483_647;

const bad = { error: CART_MESSAGES.badRequest };

const quantity = z
  .number(bad)
  .int(bad)
  .min(1, { error: CART_MESSAGES.minQty })
  .max(MAX_QTY, { error: CART_MESSAGES.maxQty });

/** PUT /api/cart/items/{variantId} 的 body */
export const quantityBody = z.object({ quantity }, bad);
export type QuantityBody = z.output<typeof quantityBody>;

/** POST /api/cart/items 的 body；variantId 不是正整數 → 資料格式不正確（請求格式不對） */
export const cartItemRequest = z.object(
  {
    variantId: z.number(bad).int(bad).min(1, bad).max(PG_INT_MAX, bad),
    quantity,
  },
  bad,
);
export type CartItemInput = z.output<typeof cartItemRequest>;

/** 網址的 variantId：只接受十進位正整數字串（不接受 0、-1、1.5、1e2、前後空白） */
export const variantIdParam = z
  .string({ error: CART_MESSAGES.variantNotFound })
  .regex(/^[1-9]\d*$/, { error: CART_MESSAGES.variantNotFound })
  .transform(Number)
  .refine((n) => n <= PG_INT_MAX, { error: CART_MESSAGES.variantNotFound });

/** POST /api/cart/merge 的 body：items 是陣列、最多 50 行；每一行不在這裡檢查 */
export const mergeBody = z.object(
  {
    items: z.array(z.unknown(), bad).max(MAX_MERGE_LINES, bad),
  },
  bad,
);
export type MergeBody = z.output<typeof mergeBody>;

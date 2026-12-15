// 購物車（003）的商業規則。route.ts 和頁面都呼叫這裡，不直接用 Prisma（constitution §2）。
// 規則（上限、庫存、可購買、金額）一律呼叫 lib/cart/rules.ts，跟瀏覽器的訪客購物車共用同一份（plan §3.1）。
import { prisma } from '@/lib/db';
import {
  CART_MESSAGES,
  MAX_QTY,
  calcTotals,
  checkAdd,
  checkQuantity,
  checkSetQuantity,
  lineIssue,
  mergedQuantity,
  type RuleError,
} from '@/lib/cart/rules';
import type { Prisma } from '@/lib/generated/prisma/client';
import { BizError } from '@/lib/http';
import type { Cart, CartItem } from '@/lib/types';
import { PG_INT_MAX, type CartItemInput } from '@/lib/validation/cart';

const cartItemSelect = {
  variantId: true,
  quantity: true,
  variant: {
    select: {
      name: true,
      price: true,
      stock: true,
      deletedAt: true,
      product: { select: { id: true, name: true, imageUrl: true, status: true } },
    },
  },
} satisfies Prisma.CartItemSelect;

type CartRow = Prisma.CartItemGetPayload<{ select: typeof cartItemSelect }>;

/** 資料庫的一行 → 契約的 CartItem；價格用目前售價（R6），available 照 R11 */
function toCartItem(row: CartRow): CartItem {
  const { variant } = row;
  const issue = lineIssue({
    onSale: variant.product.status === 'ON_SALE',
    deleted: variant.deletedAt !== null,
    stock: variant.stock,
    quantity: row.quantity,
  });
  return {
    variantId: row.variantId,
    productId: variant.product.id,
    productName: variant.product.name,
    variantName: variant.name,
    imageUrl: variant.product.imageUrl,
    price: variant.price,
    stock: variant.stock,
    quantity: row.quantity,
    subtotal: variant.price * row.quantity,
    available: issue === null,
  };
}

/**
 * 這位會員的購物車（R5、R6、R11；plan §3.5）。
 * 不能買的行（下架、規格已刪除、售完、數量超過庫存）照樣回傳，但不算進金額。依加入順序排。
 */
export async function getCart(userId: number): Promise<Cart> {
  const rows = await prisma.cartItem.findMany({
    where: { userId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: cartItemSelect,
  });
  const items = rows.map(toCartItem);
  return { items, ...calcTotals(items) };
}

/**
 * 購物車寫入用的 advisory lock 命名空間（plan §3.4）：pg_advisory_xact_lock(CART_LOCK_NS, userId)。
 * 固定的整數，避免跟以後別的 advisory lock 撞號。
 */
const CART_LOCK_NS = 3003;

/** 在交易裡排隊：同一位會員的購物車寫入一次一個；鎖跟著交易結束自動放掉 */
async function lockCart(tx: Prisma.TransactionClient, userId: number): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CART_LOCK_NS}::int, ${userId}::int)`;
}

/** 不符合規則 → BizError（service 層統一轉，訊息來自 rules.ts） */
function throwIf(err: RuleError | null): void {
  if (err) throw new BizError(err.status, err.message);
}

/**
 * 加入購物車（R1～R4、AC-01～AC-05、AC-17；plan §3.1、§3.4）。
 * 鎖住這位會員的購物車後，重新讀規格與購物車裡已有的數量再檢查，所以兩個分頁同時加入也不會超過上限或庫存。
 * 規格不存在或已刪除 → 404；其他照 checkAdd 的順序（下架 → 售完 → 上限 → 庫存）。
 */
export async function addItem(userId: number, input: CartItemInput): Promise<Cart> {
  const { variantId, quantity } = input;
  throwIf(checkQuantity(quantity));

  await prisma.$transaction(async (tx) => {
    await lockCart(tx, userId);

    const variant = await tx.productVariant.findUnique({
      where: { id: variantId },
      select: { stock: true, deletedAt: true, product: { select: { status: true } } },
    });
    if (!variant || variant.deletedAt !== null) throw new BizError(404, CART_MESSAGES.variantNotFound);

    const existing = await tx.cartItem.findUnique({
      where: { userId_variantId: { userId, variantId } },
      select: { quantity: true },
    });
    const current = existing?.quantity ?? 0;
    throwIf(checkAdd({ existing: current, adding: quantity, stock: variant.stock, onSale: variant.product.status === 'ON_SALE' }));

    await tx.cartItem.upsert({
      where: { userId_variantId: { userId, variantId } },
      create: { userId, variantId, quantity },
      update: { quantity: current + quantity },
    });
  });

  return getCart(userId);
}

/**
 * 改數量（R2～R4、R11；AC-13、AC-16、AC-19；plan §3.1、§3.4）。
 * 鎖住這位會員的購物車後重新讀這一行與規格：購物車裡沒有 → 404 購物車裡沒有這個商品；
 * 規格已刪除 → 404 找不到這個規格；其他照 checkSetQuantity（下架 → 售完 → 上限 → 庫存）。
 * 庫存不足的行改到庫存以內就會通過，GET 時變回 available: true。
 */
export async function setQuantity(userId: number, variantId: number, quantity: number): Promise<Cart> {
  throwIf(checkQuantity(quantity));

  await prisma.$transaction(async (tx) => {
    await lockCart(tx, userId);

    const row = await tx.cartItem.findUnique({
      where: { userId_variantId: { userId, variantId } },
      select: {
        id: true,
        variant: { select: { stock: true, deletedAt: true, product: { select: { status: true } } } },
      },
    });
    if (!row) throw new BizError(404, CART_MESSAGES.notInCart);
    if (row.variant.deletedAt !== null) throw new BizError(404, CART_MESSAGES.variantNotFound);
    throwIf(checkSetQuantity({ quantity, stock: row.variant.stock, onSale: row.variant.product.status === 'ON_SALE' }));

    await tx.cartItem.update({ where: { id: row.id }, data: { quantity } });
  });

  return getCart(userId);
}

/**
 * 刪除（R4：已下架的也可以刪）。不在購物車裡也成功；只刪這位會員自己的行（constitution §4）。
 * 刪除不會讓數量超過上限或庫存，所以不用排隊。
 */
export async function removeItem(userId: number, variantId: number): Promise<Cart> {
  await prisma.cartItem.deleteMany({ where: { userId, variantId } });
  return getCart(userId);
}

function isPositiveInt(n: unknown, max: number): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= max;
}

/**
 * 整理瀏覽器送來的行（R7、plan §3.3）：variantId、quantity 不是正整數的行略過；數量大於 10 當 10；
 * 同一個 variantId 出現兩次先相加（相加後超過 10 由 mergedQuantity 調整）。
 */
function normalizeMergeLines(items: readonly unknown[]): Map<number, number> {
  const lines = new Map<number, number>();
  for (const item of items) {
    if (typeof item !== 'object' || item === null) continue;
    const { variantId, quantity } = item as { variantId?: unknown; quantity?: unknown };
    if (!isPositiveInt(variantId, PG_INT_MAX) || !isPositiveInt(quantity, Number.MAX_SAFE_INTEGER)) continue;
    lines.set(variantId, (lines.get(variantId) ?? 0) + Math.min(quantity, MAX_QTY));
  }
  return lines;
}

/**
 * 登入後合併瀏覽器的購物車（R7；AC-09～AC-11、AC-18、AC-20；plan §3.3、§3.4）。
 * 整包格式（items 是陣列、最多 50 行）由 route 的 zod 擋；這裡個別壞掉的行略過，不報錯。
 * 鎖住這位會員的購物車後，一次查出規格與現有的行：
 * - 不可販售（不存在、已刪除、下架、庫存 0）→ 略過，資料庫原本那一行不動（AC-11）
 * - 其他 → min(資料庫的 + 瀏覽器的, 10, 庫存)（AC-09、AC-10、AC-18）
 * 只收 variantId、quantity；金額一律用資料庫的價格（constitution §3）。
 */
export async function mergeCart(userId: number, items: readonly unknown[]): Promise<Cart> {
  const lines = normalizeMergeLines(items);

  if (lines.size > 0) {
    await prisma.$transaction(async (tx) => {
      await lockCart(tx, userId);

      const variantIds = [...lines.keys()];
      // 互動式交易只有一條連線，依序查
      const variants = await tx.productVariant.findMany({
        where: { id: { in: variantIds } },
        select: { id: true, stock: true, deletedAt: true, product: { select: { status: true } } },
      });
      const existingRows = await tx.cartItem.findMany({
        where: { userId, variantId: { in: variantIds } },
        select: { variantId: true, quantity: true },
      });
      const existing = new Map(existingRows.map((r) => [r.variantId, r.quantity]));

      // 依瀏覽器送來的順序寫入，新加的行在購物車裡的順序跟瀏覽器一樣
      const byId = new Map(variants.map((v) => [v.id, v]));
      for (const [variantId, incoming] of lines) {
        const variant = byId.get(variantId);
        if (!variant) continue;
        // 「可販售」= 買 1 件沒有問題（不是已刪除、下架、庫存 0），跟 R11 同一套規則
        const issue = lineIssue({ onSale: variant.product.status === 'ON_SALE', deleted: variant.deletedAt !== null, stock: variant.stock, quantity: 1 });
        if (issue !== null) continue;

        const quantity = mergedQuantity({ existing: existing.get(variantId) ?? 0, incoming, stock: variant.stock });
        await tx.cartItem.upsert({
          where: { userId_variantId: { userId, variantId } },
          create: { userId, variantId, quantity },
          update: { quantity },
        });
      }
    });
  }

  return getCart(userId);
}

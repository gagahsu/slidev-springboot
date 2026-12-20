// 訂單測試資料（004 plan §2）：直接寫資料庫，不經過下單 API。
// 用在查訂單、取消、逾時取消的測試：可以指定狀態、createdAt（測 30 分鐘）、明細。
// 不會扣庫存：要測「庫存加回」時，用 stockOf() 記下建單前後的庫存自己比。
import type { FulfillmentMethod, OrderStatus } from '@/lib/generated/prisma/enums';
import { SHIPPING_FEE, FREE_SHIPPING_THRESHOLD } from '@/lib/cart/rules';
import { prisma } from './db';

let seq = 0;

export type OrderItemInput = {
  variantId: number;
  quantity: number;
  /** 沒給就用規格目前的售價 */
  unitPrice?: number;
  /** 沒給就用商品、規格目前的名稱 */
  productName?: string;
  variantName?: string;
};

export type OrderInput = {
  userId: number;
  items: OrderItemInput[];
  status?: OrderStatus;
  createdAt?: Date;
  /** 沒給就是 CS + 261214 + 6 碼流水號（每次不同） */
  orderNo?: string;
  receiverName?: string;
  receiverPhone?: string;
  receiverAddress?: string;
  note?: string | null;
  cancelReason?: string | null;
  cancelledAt?: Date | null;
  paidAt?: Date | null;
  /**
   * 取貨方式（004 v2.0）；沒給是 DELIVERY，既有的呼叫照舊是宅配。
   * PICKUP：運費 0（004 R2）、地址沒給就是 ''（ADR-003）。
   */
  fulfillmentMethod?: FulfillmentMethod;
};

/** 建一張訂單與明細；宅配的金額照 003 R5 算（滿 1000 免運），自取運費 0 */
export async function createTestOrder(input: OrderInput) {
  const n = ++seq;
  const items = await Promise.all(
    input.items.map(async (it) => {
      const v = await prisma.productVariant.findUniqueOrThrow({
        where: { id: it.variantId },
        include: { product: true },
      });
      const unitPrice = it.unitPrice ?? v.price;
      return {
        productId: v.productId,
        variantId: v.id,
        productName: it.productName ?? v.product.name,
        variantName: it.variantName ?? v.name,
        unitPrice,
        quantity: it.quantity,
        subtotal: unitPrice * it.quantity,
      };
    }),
  );
  const itemsAmount = items.reduce((sum, it) => sum + it.subtotal, 0);
  const fulfillmentMethod = input.fulfillmentMethod ?? 'DELIVERY';
  const isPickup = fulfillmentMethod === 'PICKUP';
  const shippingFee = isPickup || itemsAmount >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const status = input.status ?? 'PENDING_PAYMENT';
  return prisma.order.create({
    data: {
      orderNo: input.orderNo ?? `CS261214${String(n).padStart(6, '0')}`,
      userId: input.userId,
      status,
      itemsAmount,
      shippingFee,
      totalAmount: itemsAmount + shippingFee,
      receiverName: input.receiverName ?? '王小明',
      receiverPhone: input.receiverPhone ?? '0912345678',
      receiverAddress: input.receiverAddress ?? (isPickup ? '' : '台北市中正區忠孝西路一段 1 號'),
      fulfillmentMethod,
      note: input.note ?? null,
      cancelReason: input.cancelReason ?? null,
      cancelledAt: input.cancelledAt ?? (status === 'CANCELLED' ? new Date() : null),
      paidAt: input.paidAt ?? (status === 'PENDING_PAYMENT' || status === 'CANCELLED' ? null : new Date()),
      createdAt: input.createdAt,
      items: { create: items },
    },
    include: { items: { orderBy: { id: 'asc' } } },
  });
}

/** 幾分鐘前（測 30 分鐘逾時）；now 沒給就是現在 */
export function minutesAgo(minutes: number, now: Date = new Date()): Date {
  return new Date(now.getTime() - minutes * 60_000);
}

/** 規格目前的庫存 */
export async function stockOf(variantId: number): Promise<number> {
  const v = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId }, select: { stock: true } });
  return v.stock;
}

/** 這位會員的訂單數（不給 userId 就是全部） */
export function orderCount(userId?: number): Promise<number> {
  return prisma.order.count({ where: userId === undefined ? {} : { userId } });
}

/** 用訂單編號讀訂單與明細（明細依 id） */
export function findOrder(orderNo: string) {
  return prisma.order.findUnique({ where: { orderNo }, include: { items: { orderBy: { id: 'asc' } } } });
}

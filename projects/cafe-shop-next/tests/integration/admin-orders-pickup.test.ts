// 006 T20 到店自取的訂單操作（規格 v3.1 R4、R4a；AC-07、AC-39、AC-40、AC-42、AC-43、AC-50、AC-53；plan §12.2）。
// 006 T21 管理員取消可取貨的自取訂單（規格 v3.1 R5；AC-44、AC-45；plan §12.2）。
// 一律呼叫真的 action（權限 → zod → service），cookies() 照 001 的做法模擬；next/cache 用 vi.mock 換掉（同 admin-orders.test.ts）。
// 訂單用 createTestOrder 直接建（不扣庫存）：明細 450 × 2。預期訊息直接寫規格的字串，不引用常數。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signToken } from '@/lib/auth/token';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import { createCartProduct } from './helpers/cart-fixtures';
import { createTestOrder, stockOf } from './helpers/order-fixtures';

let sessionCookie: string | undefined;

const nextCache = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'session' && sessionCookie ? { name, value: sessionCookie } : undefined),
  }),
}));
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: async () => {},
}));
vi.mock('next/cache', () => ({ refresh: nextCache.refresh, updateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));

import {
  cancelOrderAction,
  completeOrderAction,
  markPickedUpAction,
  markReadyForPickupAction,
  shipOrderAction,
  updateTrackingNoAction,
} from '@/app/admin/_actions/orders';
import { getOrder } from '@/lib/services/orders';
import { getAdminOrder, listAdminOrders } from '@/lib/services/admin-orders';
import { parseAdminOrderListQuery } from '@/lib/validation/admin';
import type { FulfillmentMethod, OrderStatus } from '@/lib/generated/prisma/enums';

const FORBIDDEN = { code: 403, message: '沒有權限', data: null };
const err = (code: number, message: string) => ({ code, message, data: null });

function form(f: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(f)) fd.append(k, v);
  return fd;
}

/** 一張訂單：耶加雪菲 半磅 450 × 2；SHIPPED、COMPLETED 補上出貨時間（宅配另外補物流單號） */
async function seedOrder(method: FulfillmentMethod, status: OrderStatus) {
  const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 10 }] });
  const customer = await createUser();
  const created = await createTestOrder({
    userId: customer.id,
    items: [{ variantId: variants[0].id, quantity: 2 }],
    status,
    fulfillmentMethod: method,
  });
  if (status === 'SHIPPED' || status === 'COMPLETED') {
    await prisma.order.update({
      where: { id: created.id },
      data: {
        trackingNo: method === 'DELIVERY' ? 'OLD-0001' : null,
        shippedAt: new Date('2026-12-14T02:00:00Z'),
        completedAt: status === 'COMPLETED' ? new Date('2026-12-15T02:00:00Z') : null,
      },
    });
  }
  return { orderNo: created.orderNo, orderId: created.id, customer, variantId: variants[0].id };
}

const readOrder = (orderNo: string) => prisma.order.findUniqueOrThrow({ where: { orderNo } });

beforeEach(async () => {
  await resetDb();
  nextCache.refresh.mockClear();
  sessionCookie = await signToken(await createUser({ role: 'ADMIN' }));
});

describe('可以取貨了（R4a）', () => {
  it('AC-39 自取 PAID 按可以取貨了 → SHIPPED、記下 shippedAt、物流單號仍是空的；後台和客人都顯示可取貨', async () => {
    const { orderNo, customer } = await seedOrder('PICKUP', 'PAID');
    const before = Date.now();

    const res = await markReadyForPickupAction(null, form({ orderNo }));

    expect(res).toMatchObject({ code: 200, message: 'OK', data: { orderNo, status: 'SHIPPED', statusLabel: '可取貨', trackingNo: null } });
    const o = await readOrder(orderNo);
    expect([o.status, o.trackingNo, o.trackingNoUpdatedAt, o.completedAt]).toEqual(['SHIPPED', null, null, null]);
    expect(o.shippedAt!.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(o.shippedAt!.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    expect((await getOrder(customer.id, orderNo)).statusLabel).toBe('可取貨');
    expect(nextCache.refresh).toHaveBeenCalledTimes(1);
  });

  it('AC-40 自取 PENDING_PAYMENT → 409 只有已付款的訂單可以通知取貨；宅配 PAID → 409 只有到店自取的訂單可以通知取貨；兩張都不變', async () => {
    const pending = await seedOrder('PICKUP', 'PENDING_PAYMENT');
    const delivery = await seedOrder('DELIVERY', 'PAID');
    const before = await prisma.order.findMany({ orderBy: { id: 'asc' } });

    expect(await markReadyForPickupAction(null, form({ orderNo: pending.orderNo }))).toEqual(err(409, '只有已付款的訂單可以通知取貨'));
    expect(await markReadyForPickupAction(null, form({ orderNo: delivery.orderNo }))).toEqual(err(409, '只有到店自取的訂單可以通知取貨'));
    expect(await prisma.order.findMany({ orderBy: { id: 'asc' } })).toEqual(before);
  });

  it('AC-40 自取的 SHIPPED、COMPLETED、CANCELLED 按可以取貨了 → 409 只有已付款的訂單可以通知取貨，訂單不變', async () => {
    for (const status of ['SHIPPED', 'COMPLETED', 'CANCELLED'] as const) {
      const { orderNo } = await seedOrder('PICKUP', status);
      const before = await readOrder(orderNo);

      expect(await markReadyForPickupAction(null, form({ orderNo })), status).toEqual(err(409, '只有已付款的訂單可以通知取貨'));
      expect(await readOrder(orderNo), status).toEqual(before);
    }
  });

  it('AC-53 不存在的 CS261220000000 按可以取貨了 → 404 找不到這張訂單', async () => {
    expect(await markReadyForPickupAction(null, form({ orderNo: 'CS261220000000' }))).toEqual(err(404, '找不到這張訂單'));
  });
});

describe('已取貨（R4a）', () => {
  it('AC-42 自取 PAID 按已取貨 → 409 只有可取貨的訂單可以標記已取貨，訂單不變', async () => {
    const { orderNo } = await seedOrder('PICKUP', 'PAID');
    const before = await readOrder(orderNo);

    expect(await markPickedUpAction(null, form({ orderNo }))).toEqual(err(409, '只有可取貨的訂單可以標記已取貨'));
    expect(await readOrder(orderNo)).toEqual(before);
  });

  it('AC-42 自取 SHIPPED 按已取貨 → COMPLETED、記下 completedAt、顯示已取貨（客人也是）', async () => {
    const { orderNo, customer } = await seedOrder('PICKUP', 'SHIPPED');
    const before = Date.now();

    const res = await markPickedUpAction(null, form({ orderNo }));

    expect(res).toMatchObject({ code: 200, message: 'OK', data: { orderNo, status: 'COMPLETED', statusLabel: '已取貨' } });
    const o = await readOrder(orderNo);
    expect(o.status).toBe('COMPLETED');
    expect(o.shippedAt).toEqual(new Date('2026-12-14T02:00:00Z'));
    expect(o.completedAt!.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(o.completedAt!.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    expect((await getOrder(customer.id, orderNo)).statusLabel).toBe('已取貨');
  });

  it('AC-42 自取 PENDING_PAYMENT、COMPLETED、CANCELLED 按已取貨 → 409 只有可取貨的訂單可以標記已取貨，訂單不變', async () => {
    for (const status of ['PENDING_PAYMENT', 'COMPLETED', 'CANCELLED'] as const) {
      const { orderNo } = await seedOrder('PICKUP', status);
      const before = await readOrder(orderNo);

      expect(await markPickedUpAction(null, form({ orderNo })), status).toEqual(err(409, '只有可取貨的訂單可以標記已取貨'));
      expect(await readOrder(orderNo), status).toEqual(before);
    }
  });

  it('AC-53 訂單編號 abc 按已取貨 → 400 資料格式不正確；不存在的訂單 → 404', async () => {
    expect(await markPickedUpAction(null, form({ orderNo: 'abc' }))).toEqual(err(400, '資料格式不正確'));
    expect(await markPickedUpAction(null, form({}))).toEqual(err(400, '資料格式不正確'));
    expect(await markPickedUpAction(null, form({ orderNo: 'CS261220000000' }))).toEqual(err(404, '找不到這張訂單'));
  });
});

describe('自取訂單不能出貨、不能改物流單號（R4a）', () => {
  it('AC-43 自取 PAID 送出貨（ABC-123）→ 409 到店自取的訂單不用出貨，仍是 PAID、沒有物流單號', async () => {
    const { orderNo } = await seedOrder('PICKUP', 'PAID');
    const before = await readOrder(orderNo);

    expect(await shipOrderAction(null, form({ orderNo, trackingNo: 'ABC-123' }))).toEqual(err(409, '到店自取的訂單不用出貨'));
    const o = await readOrder(orderNo);
    expect([o.status, o.trackingNo, o.shippedAt]).toEqual(['PAID', null, null]);
    expect(o).toEqual(before);
  });

  it('AC-43 自取 SHIPPED 改物流單號 → 409 到店自取的訂單沒有物流單號，訂單不變', async () => {
    const { orderNo } = await seedOrder('PICKUP', 'SHIPPED');
    const before = await readOrder(orderNo);

    expect(await updateTrackingNoAction(null, form({ orderNo, trackingNo: 'ABC-123' }))).toEqual(err(409, '到店自取的訂單沒有物流單號'));
    expect(await readOrder(orderNo)).toEqual(before);
  });

  it('AC-43 先看取貨方式再看狀態：自取 PENDING_PAYMENT 出貨、自取 PAID 改物流單號 → 取貨方式那句', async () => {
    const pending = await seedOrder('PICKUP', 'PENDING_PAYMENT');
    const paid = await seedOrder('PICKUP', 'PAID');

    expect(await shipOrderAction(null, form({ orderNo: pending.orderNo, trackingNo: 'ABC-123' }))).toEqual(err(409, '到店自取的訂單不用出貨'));
    expect(await updateTrackingNoAction(null, form({ orderNo: paid.orderNo, trackingNo: 'ABC-123' }))).toEqual(err(409, '到店自取的訂單沒有物流單號'));
  });

  it('AC-53 自取 PAID 出貨、物流單號只有空白 → 400 請填寫物流單號（欄位先檢查），訂單不變', async () => {
    const { orderNo } = await seedOrder('PICKUP', 'PAID');
    const before = await readOrder(orderNo);

    expect(await shipOrderAction(null, form({ orderNo, trackingNo: '   ' }))).toEqual(err(400, '請填寫物流單號'));
    expect(await readOrder(orderNo)).toEqual(before);
  });
});

describe('完成、已取貨按錯取貨方式（R4a v3.1）', () => {
  it('AC-50 自取 SHIPPED／PAID 按完成 → 409 到店自取的訂單請按「已取貨」；宅配 SHIPPED／PAID 按已取貨 → 409 只有到店自取的訂單可以標記已取貨；四張都不變', async () => {
    const pickupShipped = await seedOrder('PICKUP', 'SHIPPED');
    const pickupPaid = await seedOrder('PICKUP', 'PAID');
    const deliveryShipped = await seedOrder('DELIVERY', 'SHIPPED');
    const deliveryPaid = await seedOrder('DELIVERY', 'PAID');
    const before = await prisma.order.findMany({ orderBy: { id: 'asc' } });

    expect(await completeOrderAction(null, form({ orderNo: pickupShipped.orderNo }))).toEqual(err(409, '到店自取的訂單請按「已取貨」'));
    expect(await completeOrderAction(null, form({ orderNo: pickupPaid.orderNo }))).toEqual(err(409, '到店自取的訂單請按「已取貨」'));
    expect(await markPickedUpAction(null, form({ orderNo: deliveryShipped.orderNo }))).toEqual(err(409, '只有到店自取的訂單可以標記已取貨'));
    expect(await markPickedUpAction(null, form({ orderNo: deliveryPaid.orderNo }))).toEqual(err(409, '只有到店自取的訂單可以標記已取貨'));

    const after = await prisma.order.findMany({ orderBy: { id: 'asc' } });
    expect(after).toEqual(before);
    expect(after.map((o) => o.completedAt)).toEqual([null, null, null, null]);
  });
});

describe('AC-07 不是 ADMIN 呼叫自取的 action → 403 沒有權限，訂單不變', () => {
  it.each([
    ['沒登入', null],
    ['USER', 'USER'],
  ] as const)('AC-07 %s 呼叫可以取貨了、已取貨 → 403', async (_label, role) => {
    sessionCookie = role === null ? undefined : await signToken(await createUser({ role }));
    const paid = await seedOrder('PICKUP', 'PAID');
    const shipped = await seedOrder('PICKUP', 'SHIPPED');
    const before = await prisma.order.findMany({ orderBy: { id: 'asc' } });

    expect(await markReadyForPickupAction(null, form({ orderNo: paid.orderNo }))).toEqual(FORBIDDEN);
    expect(await markPickedUpAction(null, form({ orderNo: shipped.orderNo }))).toEqual(FORBIDDEN);
    expect(await prisma.order.findMany({ orderBy: { id: 'asc' } })).toEqual(before);
    expect(nextCache.refresh).not.toHaveBeenCalled();
  });
});

describe('管理員取消自取訂單（R5 v3.0／v3.1）', () => {
  it('AC-44 取消自取 SHIPPED（450 × 2），原因「超過 7 天未取」→ CANCELLED、原因加後綴、庫存加回 2；客人讀到同一個原因；明細警告、列表標需人工處理', async () => {
    const { orderNo, orderId, customer, variantId } = await seedOrder('PICKUP', 'SHIPPED');
    await prisma.payment.create({
      data: { orderId, merchantTradeNo: 'CS2612140000000001', amount: 900, status: 'PAID', paymentDate: new Date('2026-12-14T01:00:00Z') },
    });

    const res = await cancelOrderAction(null, form({ orderNo, reason: '超過 7 天未取' }));

    expect(res).toMatchObject({ code: 200, data: { orderNo, status: 'CANCELLED', cancelReason: '超過 7 天未取（已付款，我們會盡快退款給您）' } });
    const o = await readOrder(orderNo);
    expect([o.status, o.cancelReason]).toEqual(['CANCELLED', '超過 7 天未取（已付款，我們會盡快退款給您）']);
    expect(o.cancelledAt).not.toBeNull();
    expect(o.paidAt).not.toBeNull(); // 取消不清掉 paidAt（R6 (1) 靠它判斷）
    expect(await stockOf(variantId)).toBe(12);

    const seen = await getOrder(customer.id, orderNo);
    expect([seen.status, seen.cancelReason]).toEqual(['CANCELLED', '超過 7 天未取（已付款，我們會盡快退款給您）']);

    expect((await getAdminOrder(orderNo)).warnings).toEqual(['已付款後取消，請到綠界後台退款']);
    const list = await listAdminOrders(parseAdminOrderListQuery({ q: orderNo }));
    expect(list.content).toHaveLength(1);
    expect(list.content[0].needsManualHandling).toBe(true);
    expect(nextCache.refresh).toHaveBeenCalledTimes(1);
  });

  it('AC-45 取消自取 COMPLETED → 409 只有待付款、已付款或可取貨的訂單可以取消；取消宅配 SHIPPED → 409 只有待付款或已付款的訂單可以取消；兩張都不變、庫存不變', async () => {
    const pickupDone = await seedOrder('PICKUP', 'COMPLETED');
    const deliveryShipped = await seedOrder('DELIVERY', 'SHIPPED');
    const before = await prisma.order.findMany({ orderBy: { id: 'asc' } });

    expect(await cancelOrderAction(null, form({ orderNo: pickupDone.orderNo, reason: '缺貨' }))).toEqual(
      err(409, '只有待付款、已付款或可取貨的訂單可以取消'),
    );
    expect(await cancelOrderAction(null, form({ orderNo: deliveryShipped.orderNo, reason: '缺貨' }))).toEqual(
      err(409, '只有待付款或已付款的訂單可以取消'),
    );
    expect(await prisma.order.findMany({ orderBy: { id: 'asc' } })).toEqual(before);
    expect(await stockOf(pickupDone.variantId)).toBe(10);
    expect(await stockOf(deliveryShipped.variantId)).toBe(10);
    expect(nextCache.refresh).not.toHaveBeenCalled();
  });

  it('AC-45 自取 CANCELLED 再取消 → 409 只有待付款、已付款或可取貨的訂單可以取消，庫存不會再加回', async () => {
    const { orderNo, variantId } = await seedOrder('PICKUP', 'CANCELLED');
    const before = await readOrder(orderNo);

    expect(await cancelOrderAction(null, form({ orderNo, reason: '缺貨' }))).toEqual(err(409, '只有待付款、已付款或可取貨的訂單可以取消'));
    expect(await readOrder(orderNo)).toEqual(before);
    expect(await stockOf(variantId)).toBe(10);
  });

  it('AC-45 自取 PENDING_PAYMENT 取消，原因「客人來電」→ CANCELLED、沒有後綴、庫存加回（同 AC-18）', async () => {
    const { orderNo, variantId } = await seedOrder('PICKUP', 'PENDING_PAYMENT');

    expect(await cancelOrderAction(null, form({ orderNo, reason: '客人來電' }))).toMatchObject({
      code: 200,
      data: { status: 'CANCELLED', cancelReason: '客人來電' },
    });
    const o = await readOrder(orderNo);
    expect([o.status, o.cancelReason, o.paidAt]).toEqual(['CANCELLED', '客人來電', null]);
    expect(await stockOf(variantId)).toBe(12);
  });

  it('AC-45 自取 PAID 取消，原因「缺貨」→ CANCELLED、加後綴、庫存加回（同 AC-05）', async () => {
    const { orderNo, variantId } = await seedOrder('PICKUP', 'PAID');

    expect(await cancelOrderAction(null, form({ orderNo, reason: '缺貨' }))).toMatchObject({
      code: 200,
      data: { status: 'CANCELLED', cancelReason: '缺貨（已付款，我們會盡快退款給您）' },
    });
    const o = await readOrder(orderNo);
    expect([o.status, o.cancelReason]).toEqual(['CANCELLED', '缺貨（已付款，我們會盡快退款給您）']);
    expect(await stockOf(variantId)).toBe(12);
  });
});

// 006 T8 訂單：出貨、改物流單號、完成、取消（規格 R4、R5、R2d；AC-03～AC-05、AC-07、AC-16～AC-19、AC-31、AC-34；plan §3.4.1～§3.4.3）。
// 一律呼叫真的 action（權限 → zod → service），cookies() 照 001 的做法模擬（plan §3.7.6）；next/cache 用 vi.mock 換掉。
// 訂單用 createTestOrder 直接建（不扣庫存）：庫存 10、明細 450 × 2，取消後應該是 12。
// 預期訊息直接寫規格的字串，不引用常數。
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

import { cancelOrderAction, completeOrderAction, shipOrderAction, updateTrackingNoAction } from '@/app/admin/_actions/orders';
import { getOrder } from '@/lib/services/orders';
import type { OrderStatus } from '@/lib/generated/prisma/enums';

const FORBIDDEN = { code: 403, message: '沒有權限', data: null };
const err = (code: number, message: string) => ({ code, message, data: null });
const PAID_SUFFIX = '（已付款，我們會盡快退款給您）';
const NOT_EXIST = 'CS261214999999';

function form(f: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(f)) fd.append(k, v);
  return fd;
}

/** 一張訂單：耶加雪菲 半磅 450 × 2，規格庫存 10（建單不扣庫存）；SHIPPED、COMPLETED 補上物流單號與出貨時間 */
async function seedOrder(status: OrderStatus) {
  const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 10 }] });
  const customer = await createUser();
  const created = await createTestOrder({ userId: customer.id, items: [{ variantId: variants[0].id, quantity: 2 }], status });
  if (status === 'SHIPPED' || status === 'COMPLETED') {
    await prisma.order.update({
      where: { id: created.id },
      data: {
        trackingNo: 'OLD-0001',
        shippedAt: new Date('2026-12-14T02:00:00Z'),
        completedAt: status === 'COMPLETED' ? new Date('2026-12-15T02:00:00Z') : null,
      },
    });
  }
  return { orderNo: created.orderNo, customer, variantId: variants[0].id };
}

const readOrder = (orderNo: string) => prisma.order.findUniqueOrThrow({ where: { orderNo } });

async function loginAdmin() {
  sessionCookie = await signToken(await createUser({ role: 'ADMIN' }));
}

beforeEach(async () => {
  await resetDb();
  sessionCookie = undefined;
  nextCache.refresh.mockClear();
  await loginAdmin();
});

describe('出貨（R4）', () => {
  it('AC-03 出貨 PENDING_PAYMENT 的訂單 → 409 只有已付款的訂單可以出貨，訂單不變', async () => {
    const { orderNo } = await seedOrder('PENDING_PAYMENT');

    expect(await shipOrderAction(null, form({ orderNo, trackingNo: 'TW123456' }))).toEqual(err(409, '只有已付款的訂單可以出貨'));
    const o = await readOrder(orderNo);
    expect([o.status, o.trackingNo, o.shippedAt]).toEqual(['PENDING_PAYMENT', null, null]);
  });

  it('AC-03 已出貨、已完成、已取消的訂單也不能出貨 → 409，物流單號不變', async () => {
    for (const status of ['SHIPPED', 'COMPLETED', 'CANCELLED'] as const) {
      const { orderNo } = await seedOrder(status);
      const before = await readOrder(orderNo);

      expect(await shipOrderAction(null, form({ orderNo, trackingNo: 'TW999' })), status).toEqual(err(409, '只有已付款的訂單可以出貨'));
      expect(await readOrder(orderNo), status).toEqual(before);
    }
  });

  it('AC-04 出貨 PAID 訂單並填物流單號 → SHIPPED，記下物流單號與出貨時間', async () => {
    const { orderNo } = await seedOrder('PAID');
    const before = Date.now();

    const res = await shipOrderAction(null, form({ orderNo, trackingNo: '  TW-123456  ' }));

    expect(res).toMatchObject({ code: 200, message: 'OK', data: { orderNo, status: 'SHIPPED', statusLabel: '已出貨', trackingNo: 'TW-123456' } });
    const o = await readOrder(orderNo);
    expect([o.status, o.trackingNo, o.trackingNoUpdatedAt]).toEqual(['SHIPPED', 'TW-123456', null]);
    expect(o.shippedAt!.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(o.shippedAt!.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    expect(nextCache.refresh).toHaveBeenCalledTimes(1);
  });

  it('AC-17 物流單號是空字串、只有空白、沒給 → 400 請填寫物流單號，訂單仍是 PAID', async () => {
    const { orderNo } = await seedOrder('PAID');

    expect(await shipOrderAction(null, form({ orderNo, trackingNo: '' }))).toEqual(err(400, '請填寫物流單號'));
    expect(await shipOrderAction(null, form({ orderNo, trackingNo: '   ' }))).toEqual(err(400, '請填寫物流單號'));
    expect(await shipOrderAction(null, form({ orderNo }))).toEqual(err(400, '請填寫物流單號'));
    const o = await readOrder(orderNo);
    expect([o.status, o.trackingNo, o.shippedAt]).toEqual(['PAID', null, null]);
  });

  it('R2d 物流單號剛好 30 個字元可以；31 個、有空格或中文 → 400 物流單號要是 1 到 30 個英文、數字或「-」', async () => {
    const invalid = err(400, '物流單號要是 1 到 30 個英文、數字或「-」');
    const { orderNo } = await seedOrder('PAID');

    expect(await shipOrderAction(null, form({ orderNo, trackingNo: 'A'.repeat(31) }))).toEqual(invalid);
    expect(await shipOrderAction(null, form({ orderNo, trackingNo: 'TW 123' }))).toEqual(invalid);
    expect(await shipOrderAction(null, form({ orderNo, trackingNo: '黑貓123' }))).toEqual(invalid);
    expect((await readOrder(orderNo)).status).toBe('PAID');

    expect((await shipOrderAction(null, form({ orderNo, trackingNo: 'a'.repeat(30) })))?.code).toBe(200);
    expect((await readOrder(orderNo)).trackingNo).toBe('a'.repeat(30));
  });
});

describe('完成（R4）', () => {
  it('AC-16 完成 PAID 訂單 → 409 只有已出貨的訂單可以完成，訂單不變', async () => {
    const { orderNo } = await seedOrder('PAID');
    const before = await readOrder(orderNo);

    expect(await completeOrderAction(null, form({ orderNo }))).toEqual(err(409, '只有已出貨的訂單可以完成'));
    expect(await readOrder(orderNo)).toEqual(before);
  });

  it('AC-16 完成 SHIPPED 訂單 → COMPLETED，記下完成時間；物流單號、出貨時間不變', async () => {
    const { orderNo } = await seedOrder('SHIPPED');
    const before = Date.now();

    const res = await completeOrderAction(null, form({ orderNo }));

    expect(res).toMatchObject({ code: 200, data: { orderNo, status: 'COMPLETED', statusLabel: '已完成', trackingNo: 'OLD-0001' } });
    const o = await readOrder(orderNo);
    expect([o.status, o.trackingNo, o.shippedAt]).toEqual(['COMPLETED', 'OLD-0001', new Date('2026-12-14T02:00:00Z')]);
    expect(o.completedAt!.getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it('AC-16 已完成、已取消、待付款的訂單按完成 → 409', async () => {
    for (const status of ['COMPLETED', 'CANCELLED', 'PENDING_PAYMENT'] as const) {
      const { orderNo } = await seedOrder(status);
      const before = await readOrder(orderNo);

      expect(await completeOrderAction(null, form({ orderNo })), status).toEqual(err(409, '只有已出貨的訂單可以完成'));
      expect(await readOrder(orderNo), status).toEqual(before);
    }
  });
});

describe('修改物流單號（R4 v2.0）', () => {
  it('AC-31 修改 SHIPPED 訂單的物流單號 → 改成新的、記下修改時間；出貨時間不變、仍是 SHIPPED', async () => {
    const { orderNo } = await seedOrder('SHIPPED');
    const before = Date.now();

    const res = await updateTrackingNoAction(null, form({ orderNo, trackingNo: 'NEW-0002' }));

    expect(res).toMatchObject({ code: 200, data: { orderNo, status: 'SHIPPED', trackingNo: 'NEW-0002' } });
    const o = await readOrder(orderNo);
    expect([o.status, o.trackingNo, o.shippedAt]).toEqual(['SHIPPED', 'NEW-0002', new Date('2026-12-14T02:00:00Z')]);
    expect(o.trackingNoUpdatedAt!.getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it('AC-31 修改 COMPLETED 訂單的物流單號 → 409 只有已出貨的訂單可以修改物流單號，訂單不變', async () => {
    const { orderNo } = await seedOrder('COMPLETED');
    const before = await readOrder(orderNo);

    expect(await updateTrackingNoAction(null, form({ orderNo, trackingNo: 'NEW-0002' }))).toEqual(err(409, '只有已出貨的訂單可以修改物流單號'));
    expect(await readOrder(orderNo)).toEqual(before);
  });

  it('AC-31 待付款、已付款、已取消的訂單改物流單號 → 409，訂單不變', async () => {
    for (const status of ['PENDING_PAYMENT', 'PAID', 'CANCELLED'] as const) {
      const { orderNo } = await seedOrder(status);
      const before = await readOrder(orderNo);

      expect(await updateTrackingNoAction(null, form({ orderNo, trackingNo: 'NEW-0002' })), status).toEqual(
        err(409, '只有已出貨的訂單可以修改物流單號'),
      );
      expect(await readOrder(orderNo), status).toEqual(before);
    }
  });

  it('AC-17 修改時物流單號只有空白 → 400 請填寫物流單號，單號不變', async () => {
    const { orderNo } = await seedOrder('SHIPPED');

    expect(await updateTrackingNoAction(null, form({ orderNo, trackingNo: '   ' }))).toEqual(err(400, '請填寫物流單號'));
    const o = await readOrder(orderNo);
    expect([o.trackingNo, o.trackingNoUpdatedAt]).toEqual(['OLD-0001', null]);
  });
});

describe('管理員取消（R5）', () => {
  it('AC-05 取消 PAID 訂單（450 × 2），原因「缺貨」→ CANCELLED、原因加後綴、庫存加回 2；客人讀到同一個原因', async () => {
    const { orderNo, customer, variantId } = await seedOrder('PAID');

    const res = await cancelOrderAction(null, form({ orderNo, reason: '缺貨' }));

    expect(res).toMatchObject({ code: 200, data: { orderNo, status: 'CANCELLED', cancelReason: `缺貨${PAID_SUFFIX}` } });
    const o = await readOrder(orderNo);
    expect([o.status, o.cancelReason]).toEqual(['CANCELLED', '缺貨（已付款，我們會盡快退款給您）']);
    expect(o.cancelledAt).not.toBeNull();
    expect(o.paidAt).not.toBeNull(); // 取消不清掉 paidAt（R6 (1) 靠它判斷，plan §3.4.4）
    expect(await stockOf(variantId)).toBe(12);

    const seen = await getOrder(customer.id, orderNo);
    expect([seen.status, seen.statusLabel, seen.cancelReason]).toEqual(['CANCELLED', '已取消', '缺貨（已付款，我們會盡快退款給您）']);
  });

  it('AC-18 取消 PENDING_PAYMENT 訂單，原因「客人來電」→ CANCELLED、原因沒有後綴、庫存加回', async () => {
    const { orderNo, variantId } = await seedOrder('PENDING_PAYMENT');

    expect(await cancelOrderAction(null, form({ orderNo, reason: '  客人來電  ' }))).toMatchObject({
      code: 200,
      data: { status: 'CANCELLED', cancelReason: '客人來電' },
    });
    const o = await readOrder(orderNo);
    expect([o.status, o.cancelReason, o.paidAt]).toEqual(['CANCELLED', '客人來電', null]);
    expect(await stockOf(variantId)).toBe(12);
  });

  it('AC-18 原因只有空白、空字串、沒給 → 400 請填寫取消原因，訂單和庫存不變', async () => {
    const { orderNo, variantId } = await seedOrder('PENDING_PAYMENT');
    const required = err(400, '請填寫取消原因');

    expect(await cancelOrderAction(null, form({ orderNo, reason: '   ' }))).toEqual(required);
    expect(await cancelOrderAction(null, form({ orderNo, reason: '' }))).toEqual(required);
    expect(await cancelOrderAction(null, form({ orderNo }))).toEqual(required);
    expect((await readOrder(orderNo)).status).toBe('PENDING_PAYMENT');
    expect(await stockOf(variantId)).toBe(10);
  });

  it('AC-19 取消 SHIPPED 訂單 → 409 只有待付款或已付款的訂單可以取消，庫存不變', async () => {
    const { orderNo, variantId } = await seedOrder('SHIPPED');
    const before = await readOrder(orderNo);

    expect(await cancelOrderAction(null, form({ orderNo, reason: '缺貨' }))).toEqual(err(409, '只有待付款或已付款的訂單可以取消'));
    expect(await readOrder(orderNo)).toEqual(before);
    expect(await stockOf(variantId)).toBe(10);
  });

  it('AC-19 已完成、已取消的訂單按取消 → 409，庫存不會再加回一次', async () => {
    for (const status of ['COMPLETED', 'CANCELLED'] as const) {
      const { orderNo, variantId } = await seedOrder(status);
      const before = await readOrder(orderNo);

      expect(await cancelOrderAction(null, form({ orderNo, reason: '缺貨' })), status).toEqual(err(409, '只有待付款或已付款的訂單可以取消'));
      expect(await readOrder(orderNo), status).toEqual(before);
      expect(await stockOf(variantId), status).toBe(10);
    }
  });

  it('AC-34 取消原因剛好 100 字可以（emoji 算 1 字）；101 字 → 400 取消原因最多 100 字', async () => {
    const tooLong = err(400, '取消原因最多 100 字');
    const a = await seedOrder('PENDING_PAYMENT');

    expect(await cancelOrderAction(null, form({ orderNo: a.orderNo, reason: '缺'.repeat(101) }))).toEqual(tooLong);
    expect(await cancelOrderAction(null, form({ orderNo: a.orderNo, reason: '☕'.repeat(101) }))).toEqual(tooLong);
    expect((await readOrder(a.orderNo)).status).toBe('PENDING_PAYMENT');

    expect((await cancelOrderAction(null, form({ orderNo: a.orderNo, reason: '☕'.repeat(100) })))?.code).toBe(200);
    expect((await readOrder(a.orderNo)).cancelReason).toBe('☕'.repeat(100));

    // 已付款：100 字 + 後綴也存得進去（原因上限不含後綴，R2d）
    const b = await seedOrder('PAID');
    expect((await cancelOrderAction(null, form({ orderNo: b.orderNo, reason: '缺'.repeat(100) })))?.code).toBe(200);
    expect((await readOrder(b.orderNo)).cancelReason).toBe(`${'缺'.repeat(100)}${PAID_SUFFIX}`);
  });
});

describe('找不到、格式不對', () => {
  it('R4、R5 不存在的訂單 → 404 找不到這張訂單（四個操作都一樣）', async () => {
    const notFound = err(404, '找不到這張訂單');

    expect(await shipOrderAction(null, form({ orderNo: NOT_EXIST, trackingNo: 'TW1' }))).toEqual(notFound);
    expect(await updateTrackingNoAction(null, form({ orderNo: NOT_EXIST, trackingNo: 'TW1' }))).toEqual(notFound);
    expect(await completeOrderAction(null, form({ orderNo: NOT_EXIST }))).toEqual(notFound);
    expect(await cancelOrderAction(null, form({ orderNo: NOT_EXIST, reason: '缺貨' }))).toEqual(notFound);
  });

  it('R2d 隱藏欄位的訂單編號不是 CS + 12 碼數字、沒給 → 400 資料格式不正確（正常畫面送不出來）', async () => {
    const bad = err(400, '資料格式不正確');
    const { orderNo } = await seedOrder('PAID');

    expect(await shipOrderAction(null, form({ orderNo: 'CS123', trackingNo: 'TW1' }))).toEqual(bad);
    expect(await shipOrderAction(null, form({ trackingNo: 'TW1' }))).toEqual(bad);
    expect(await completeOrderAction(null, form({ orderNo: `${orderNo}\u0000` }))).toEqual(bad);
    expect(await cancelOrderAction(null, form({ orderNo: 'x', reason: '缺貨' }))).toEqual(bad);
    expect(await updateTrackingNoAction(null, form({ orderNo: '', trackingNo: 'TW1' }))).toEqual(bad);
    expect((await readOrder(orderNo)).status).toBe('PAID');
  });

  it('R5 取消原因含 NUL 字元 → 400 資料格式不正確', async () => {
    const { orderNo } = await seedOrder('PAID');

    expect(await cancelOrderAction(null, form({ orderNo, reason: '缺\u0000貨' }))).toEqual(err(400, '資料格式不正確'));
    expect((await readOrder(orderNo)).status).toBe('PAID');
  });
});

describe('AC-07 不是 ADMIN 呼叫訂單的 action → 403 沒有權限，訂單和庫存不變', () => {
  it.each([
    ['沒登入', null],
    ['USER', 'USER'],
  ] as const)('AC-07 %s 呼叫出貨、改物流單號、完成、取消 → 403', async (_label, role) => {
    sessionCookie = role === null ? undefined : await signToken(await createUser({ role }));
    const paid = await seedOrder('PAID');
    const shipped = await seedOrder('SHIPPED');
    const pending = await seedOrder('PENDING_PAYMENT');
    const before = await prisma.order.findMany({ orderBy: { id: 'asc' } });

    expect(await shipOrderAction(null, form({ orderNo: paid.orderNo, trackingNo: 'TW1' }))).toEqual(FORBIDDEN);
    expect(await updateTrackingNoAction(null, form({ orderNo: shipped.orderNo, trackingNo: 'TW1' }))).toEqual(FORBIDDEN);
    expect(await completeOrderAction(null, form({ orderNo: shipped.orderNo }))).toEqual(FORBIDDEN);
    expect(await cancelOrderAction(null, form({ orderNo: paid.orderNo, reason: '缺貨' }))).toEqual(FORBIDDEN);
    expect(await cancelOrderAction(null, form({ orderNo: pending.orderNo, reason: '缺貨' }))).toEqual(FORBIDDEN);

    expect(await prisma.order.findMany({ orderBy: { id: 'asc' } })).toEqual(before);
    expect([await stockOf(paid.variantId), await stockOf(shipped.variantId), await stockOf(pending.variantId)]).toEqual([10, 10, 10]);
    expect(nextCache.refresh).not.toHaveBeenCalled();
  });
});

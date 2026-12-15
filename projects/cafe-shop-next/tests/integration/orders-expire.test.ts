// 逾時取消（004 R8；AC-11；plan §3.4.2、§3.4.3）。
// 直接呼叫 expireOverdueOrders(now, limit)，用固定的 now 測 30 分鐘的邊界（plan §4：測試直接呼叫 service）。
// 預期的原因、狀態直接寫規格的值，不引用常數。
// 測試訂單由 createTestOrder 直接寫入（不扣庫存），所以「加回庫存」用建單前的庫存 + 數量來比。
import { beforeEach, describe, expect, it } from 'vitest';
import { cancelByCustomer, expireOverdueOrders } from '@/lib/services/orders';
import { resetDb, prisma } from './helpers/db';
import { createCartProduct, createCartUser } from './helpers/cart-fixtures';
import { createTestOrder, findOrder, minutesAgo, stockOf } from './helpers/order-fixtures';

const NOW = new Date('2026-12-15T06:00:00.000Z');

type User = Awaited<ReturnType<typeof createCartUser>>;

let user: User;
let variantA: number;
let variantB: number;

beforeEach(async () => {
  await resetDb();
  user = await createCartUser();
  const { variants } = await createCartProduct({
    name: '耶加雪菲',
    variants: [
      { name: '半磅', price: 450, stock: 10 },
      { name: '一磅', price: 800, stock: 5 },
    ],
  });
  variantA = variants[0].id;
  variantB = variants[1].id;
});

describe('expireOverdueOrders 逾時取消', () => {
  it('AC-11 待付款超過 30 分鐘（31 分鐘）→ 已取消、原因「付款逾時，系統自動取消」、庫存加回', async () => {
    const o = await createTestOrder({
      userId: user.id,
      items: [
        { variantId: variantB, quantity: 3 },
        { variantId: variantA, quantity: 2 },
      ],
      createdAt: minutesAgo(31, NOW),
    });

    expect(await expireOverdueOrders(NOW, 200)).toEqual({ cancelled: 1 });

    const saved = await findOrder(o.orderNo);
    expect(saved!.status).toBe('CANCELLED');
    expect(saved!.cancelReason).toBe('付款逾時，系統自動取消');
    expect(saved!.cancelledAt).toEqual(NOW);
    expect(await stockOf(variantA)).toBe(12);
    expect(await stockOf(variantB)).toBe(8);
  });

  it('AC-11 30:00.001 → 取消（超過才算）', async () => {
    const o = await createTestOrder({
      userId: user.id,
      items: [{ variantId: variantA, quantity: 1 }],
      createdAt: new Date(NOW.getTime() - 30 * 60_000 - 1),
    });

    expect(await expireOverdueOrders(NOW, 200)).toEqual({ cancelled: 1 });
    expect((await findOrder(o.orderNo))!.status).toBe('CANCELLED');
    expect(await stockOf(variantA)).toBe(11);
  });

  it('AC-11 29 分鐘、剛好 30 分鐘的待付款不動，庫存不變', async () => {
    const o29 = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }], createdAt: minutesAgo(29, NOW) });
    const o30 = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 2 }], createdAt: minutesAgo(30, NOW) });

    expect(await expireOverdueOrders(NOW, 200)).toEqual({ cancelled: 0 });
    for (const o of [o29, o30]) {
      const saved = await findOrder(o.orderNo);
      expect(saved!.status).toBe('PENDING_PAYMENT');
      expect(saved!.cancelReason).toBeNull();
      expect(saved!.cancelledAt).toBeNull();
    }
    expect(await stockOf(variantA)).toBe(10);
  });

  it('AC-11 已付款、已出貨、已完成、已取消的舊訂單不動，庫存不變', async () => {
    const created = [];
    for (const status of ['PAID', 'SHIPPED', 'COMPLETED', 'CANCELLED'] as const) {
      created.push(
        await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }], status, createdAt: minutesAgo(120, NOW) }),
      );
    }

    expect(await expireOverdueOrders(NOW, 200)).toEqual({ cancelled: 0 });
    for (const o of created) {
      const saved = await findOrder(o.orderNo);
      expect(saved!.status).toBe(o.status);
      expect(saved!.cancelReason).toBe(o.cancelReason);
    }
    expect(await stockOf(variantA)).toBe(10);
  });

  it('AC-11 已經取消過的再跑一次 → 不再加回庫存', async () => {
    await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 2 }], createdAt: minutesAgo(31, NOW) });

    expect(await expireOverdueOrders(NOW, 200)).toEqual({ cancelled: 1 });
    expect(await expireOverdueOrders(new Date(NOW.getTime() + 60_000), 200)).toEqual({ cancelled: 0 });
    expect(await stockOf(variantA)).toBe(12);
  });

  it('AC-11 同時跑兩次 → 只取消一次、庫存只加回一次', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 2 }], createdAt: minutesAgo(31, NOW) });

    const results = await Promise.all([expireOverdueOrders(NOW, 200), expireOverdueOrders(NOW, 200)]);
    expect(results.map((r) => r.cancelled).sort()).toEqual([0, 1]);
    expect((await findOrder(o.orderNo))!.status).toBe('CANCELLED');
    expect(await stockOf(variantA)).toBe(12);
  });

  it('AC-11 排程和客人取消同時 → 只取消一次、庫存只加回一次', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 2 }], createdAt: minutesAgo(31, NOW) });

    const [expired, customer] = await Promise.all([
      expireOverdueOrders(NOW, 200),
      cancelByCustomer(user.id, o.orderNo).then(
        () => 'ok' as const,
        (e: unknown) => e,
      ),
    ]);

    const saved = await findOrder(o.orderNo);
    expect(saved!.status).toBe('CANCELLED');
    expect(await stockOf(variantA)).toBe(12);
    if (expired.cancelled === 1) {
      // 排程先：客人那邊 409，原因是排程的
      expect(customer).toMatchObject({ status: 409, message: '只有待付款的訂單可以取消' });
      expect(saved!.cancelReason).toBe('付款逾時，系統自動取消');
    } else {
      // 客人先：排程 count = 0
      expect(expired.cancelled).toBe(0);
      expect(customer).toBe('ok');
      expect(saved!.cancelReason).toBe('客人取消');
    }
  });

  it('AC-11 超過 200 張 → 只處理最舊的 200 張，剩下的下一次處理', async () => {
    // 201 張逾時訂單：第 i 張是 (31 + i) 分鐘前，i = 200 最舊、i = 0 最新
    const rows = [];
    for (let i = 0; i <= 200; i++) {
      rows.push(await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }], createdAt: minutesAgo(31 + i, NOW) }));
    }
    const newest = rows[0];

    expect(await expireOverdueOrders(NOW, 200)).toEqual({ cancelled: 200 });
    expect((await findOrder(newest.orderNo))!.status).toBe('PENDING_PAYMENT');
    expect(await prisma.order.count({ where: { status: 'CANCELLED' } })).toBe(200);
    expect(await stockOf(variantA)).toBe(210);

    expect(await expireOverdueOrders(new Date(NOW.getTime() + 60_000), 200)).toEqual({ cancelled: 1 });
    expect((await findOrder(newest.orderNo))!.status).toBe('CANCELLED');
    expect(await stockOf(variantA)).toBe(211);
  }, 60_000);
});

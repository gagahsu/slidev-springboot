// 006 T8 訂單操作同時發生（規格 R4、R5；AC-20；plan §3.4.1～§3.4.3）。
// 出貨、改物流單號、完成用「狀態還是 X 才改」的條件式更新；管理員取消先 SELECT … FOR UPDATE 鎖訂單，再呼叫 004 的 cancelOrderTx。
// 並行的測試用 Promise.all 同時跑，重複 20 次（每次重設資料），單數輪、雙數輪輪流讓其中一邊晚 0～9 毫秒，兩種順序都會碰到。
// 另外有兩個「先鎖住訂單、等一下才 commit」的測試，把順序固定下來（只用 Promise.all 時，某些順序可能 20 輪都碰不到）。
// 直接呼叫 service（權限、zod 在 admin-orders.test.ts 測）。預期訊息直接寫規格的字串，不引用常數。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import { createCartProduct } from './helpers/cart-fixtures';
import { createTestOrder, stockOf } from './helpers/order-fixtures';

vi.mock('next/cache', () => ({ refresh: () => {}, updateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));

import {
  cancelByAdmin,
  completeOrder,
  getAdminOrder,
  markPickedUp,
  markReadyForPickup,
  shipOrder,
  updateTrackingNo,
} from '@/lib/services/admin-orders';
import { expireOverdueOrders } from '@/lib/services/orders';
import { BizError } from '@/lib/http';
import type { OrderStatus } from '@/lib/generated/prisma/enums';

const ROUNDS = 20;
const SHIP_NOT_PAID = { status: 409, message: '只有已付款的訂單可以出貨' };
const CANCEL_NOT_ALLOWED = { status: 409, message: '只有待付款或已付款的訂單可以取消' };
const TRACKING_NOT_SHIPPED = { status: 409, message: '只有已出貨的訂單可以修改物流單號' };
const PAID_SUFFIX = '（已付款，我們會盡快退款給您）';

type Outcome = 'ok' | { status: number; message: string };

async function outcome(p: Promise<unknown>): Promise<Outcome> {
  try {
    await p;
    return 'ok';
  } catch (e) {
    if (e instanceof BizError) return { status: e.status, message: e.message };
    throw e;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const later = <T>(ms: number, fn: () => Promise<T>) => sleep(ms).then(fn);

/** 一張訂單：450 × 2，規格庫存 10（建單不扣庫存）；createdAt 可指定（測逾時取消） */
async function seedOrder(status: OrderStatus, createdAt?: Date) {
  const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 10 }] });
  const customer = await createUser();
  const o = await createTestOrder({ userId: customer.id, items: [{ variantId: variants[0].id, quantity: 2 }], status, createdAt });
  if (status === 'SHIPPED') {
    await prisma.order.update({ where: { id: o.id }, data: { trackingNo: 'OLD-0001', shippedAt: new Date('2026-12-14T02:00:00Z') } });
  }
  return { id: o.id, orderNo: o.orderNo, variantId: variants[0].id };
}

const readOrder = (orderNo: string) => prisma.order.findUniqueOrThrow({ where: { orderNo } });

/**
 * 另一個交易先鎖住訂單列、做 change、等 holdMs 才 commit（模擬「付款通知、另一個管理員正在處理」）。
 * locked：鎖已經拿到、change 已經做完（還沒 commit）；done：commit 完。
 */
function holdOrderLock(orderId: number, change: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<unknown>, holdMs = 300) {
  let markLocked!: () => void;
  const locked = new Promise<void>((r) => (markLocked = r));
  const done = prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
      await change(tx);
      markLocked();
      await sleep(holdMs);
    },
    { maxWait: 5000, timeout: 10000 },
  );
  return { locked, done };
}

beforeEach(async () => {
  await resetDb();
});

describe('AC-20 兩個管理員同時出貨同一張 PAID 訂單', () => {
  it(`AC-20 物流單號不同，重複 ${ROUNDS} 次 → 一個成功、一個 409 只有已付款的訂單可以出貨；只記下成功那一個的單號`, async () => {
    for (let round = 0; round < ROUNDS; round++) {
      await resetDb();
      const { orderNo } = await seedOrder('PAID');

      const results = await Promise.all([
        outcome(shipOrder({ orderNo, trackingNo: 'AAA-1' })),
        outcome(later(round % 10, () => shipOrder({ orderNo, trackingNo: 'BBB-2' }))),
      ]);
      const o = await readOrder(orderNo);

      expect(results.filter((r) => r === 'ok'), `第 ${round + 1} 輪`).toHaveLength(1);
      expect(results.filter((r) => r !== 'ok'), `第 ${round + 1} 輪`).toEqual([SHIP_NOT_PAID]);
      expect(o.status).toBe('SHIPPED');
      expect(o.trackingNo, `第 ${round + 1} 輪：單號是成功那一個的`).toBe(results[0] === 'ok' ? 'AAA-1' : 'BBB-2');
    }
  });

  it('AC-20 另一個管理員正在出貨（鎖住訂單、改成已出貨）時出貨 → 等前一個 commit 後 409，單號是前一個的', async () => {
    const { id, orderNo } = await seedOrder('PAID');
    const other = holdOrderLock(id, (tx) =>
      tx.order.updateMany({ where: { id, status: 'PAID' }, data: { status: 'SHIPPED', trackingNo: 'FIRST-1', shippedAt: new Date() } }),
    );
    await other.locked;

    const [ship] = await Promise.all([outcome(shipOrder({ orderNo, trackingNo: 'SECOND-2' })), other.done]);

    expect(ship).toEqual(SHIP_NOT_PAID);
    expect((await readOrder(orderNo)).trackingNo).toBe('FIRST-1');
  });
});

describe('出貨和取消同時', () => {
  it(`R4、R5 同一張 PAID 訂單同時出貨和取消，重複 ${ROUNDS} 次 → 只有一個成功；庫存只在取消成功時加回`, async () => {
    const seen = { ship: 0, cancel: 0 };
    for (let round = 0; round < ROUNDS; round++) {
      await resetDb();
      const { orderNo, variantId } = await seedOrder('PAID');

      // 單數輪晚一點出貨、雙數輪晚一點取消：兩種順序都會碰到
      const [ship, cancel] = await Promise.all([
        outcome(later(round % 2 ? round % 10 : 0, () => shipOrder({ orderNo, trackingNo: 'TW-1' }))),
        outcome(later(round % 2 ? 0 : round % 10, () => cancelByAdmin({ orderNo, reason: '缺貨' }))),
      ]);
      const o = await readOrder(orderNo);
      const stock = await stockOf(variantId);

      if (ship === 'ok') {
        expect(cancel, `第 ${round + 1} 輪：出貨先`).toEqual(CANCEL_NOT_ALLOWED);
        expect([o.status, o.trackingNo, o.cancelReason, stock]).toEqual(['SHIPPED', 'TW-1', null, 10]);
        seen.ship++;
      } else {
        expect([ship, cancel], `第 ${round + 1} 輪：取消先`).toEqual([SHIP_NOT_PAID, 'ok']);
        expect([o.status, o.trackingNo, o.cancelReason, stock]).toEqual(['CANCELLED', null, `缺貨${PAID_SUFFIX}`, 12]);
        seen.cancel++;
      }
    }
    console.info(`出貨和取消同時 ${ROUNDS} 輪：出貨先 ×${seen.ship}、取消先 ×${seen.cancel}`);
  });
});

describe('管理員取消和逾時排程同時', () => {
  it(`R5 待付款、已逾時的訂單，管理員取消和 004 expireOverdueOrders 同時，重複 ${ROUNDS} 次 → 只取消一次、庫存只加回一次`, async () => {
    const now = new Date('2026-12-15T02:00:00Z');
    const seen = { admin: 0, cron: 0 };
    for (let round = 0; round < ROUNDS; round++) {
      await resetDb();
      const { orderNo, variantId } = await seedOrder('PENDING_PAYMENT', new Date(now.getTime() - 31 * 60_000));

      const [admin, expired] = await Promise.all([
        outcome(later(round % 2 ? round % 10 : 0, () => cancelByAdmin({ orderNo, reason: '客人來電' }))),
        later(round % 2 ? 0 : round % 10, () => expireOverdueOrders(now, 10)),
      ]);
      seen[admin === 'ok' ? 'admin' : 'cron']++;
      const o = await readOrder(orderNo);

      expect(o.status).toBe('CANCELLED');
      expect(await stockOf(variantId), `第 ${round + 1} 輪：庫存只加回一次`).toBe(12);
      if (admin === 'ok') {
        expect([expired, o.cancelReason], `第 ${round + 1} 輪：管理員先`).toEqual([{ cancelled: 0 }, '客人來電']);
      } else {
        expect([admin, expired, o.cancelReason], `第 ${round + 1} 輪：排程先`).toEqual([
          CANCEL_NOT_ALLOWED,
          { cancelled: 1 },
          '付款逾時，系統自動取消',
        ]);
      }
    }
    console.info(`管理員取消和逾時排程同時 ${ROUNDS} 輪：管理員先 ×${seen.admin}、排程先 ×${seen.cron}`);
  });

  it('R5 付款通知正在處理（鎖住訂單、改成已付款）時管理員取消 → 等付款處理完，取消到的是已付款的訂單：原因有後綴、庫存加回', async () => {
    // 模擬 005 applyPaymentResult：鎖住訂單 → 待付款改成已付款、寫 paidAt → 一段時間後才 commit
    const { id, orderNo, variantId } = await seedOrder('PENDING_PAYMENT');
    const payment = holdOrderLock(id, (tx) =>
      tx.order.updateMany({ where: { id, status: 'PENDING_PAYMENT' }, data: { status: 'PAID', paidAt: new Date() } }),
    );
    await payment.locked;

    const [admin] = await Promise.all([outcome(cancelByAdmin({ orderNo, reason: '缺貨' })), payment.done]);
    const o = await readOrder(orderNo);

    expect(admin).toBe('ok');
    expect([o.status, o.cancelReason]).toEqual(['CANCELLED', `缺貨${PAID_SUFFIX}`]);
    expect(o.paidAt).not.toBeNull();
    expect(await stockOf(variantId)).toBe(12);
  });
});

describe('改物流單號和完成同時', () => {
  it(`R4 同一張 SHIPPED 訂單同時改物流單號和完成，重複 ${ROUNDS} 次 → 完成一定成功；改單號不是成功就是 409、單號沒變`, async () => {
    const seen = { tracking: 0, complete: 0 };
    for (let round = 0; round < ROUNDS; round++) {
      await resetDb();
      const { orderNo } = await seedOrder('SHIPPED');

      const [tracking, complete] = await Promise.all([
        outcome(later(round % 2 ? round % 10 : 0, () => updateTrackingNo({ orderNo, trackingNo: 'NEW-0002' }))),
        outcome(later(round % 2 ? 0 : round % 10, () => completeOrder({ orderNo }))),
      ]);
      seen[tracking === 'ok' ? 'tracking' : 'complete']++;
      const o = await readOrder(orderNo);

      expect(complete, `第 ${round + 1} 輪`).toBe('ok');
      expect(o.status).toBe('COMPLETED');
      if (tracking === 'ok') {
        expect([o.trackingNo, o.trackingNoUpdatedAt === null], `第 ${round + 1} 輪：改單號先`).toEqual(['NEW-0002', false]);
      } else {
        expect(tracking, `第 ${round + 1} 輪：完成先`).toEqual(TRACKING_NOT_SHIPPED);
        expect([o.trackingNo, o.trackingNoUpdatedAt], `第 ${round + 1} 輪：完成先，單號不能被改`).toEqual(['OLD-0001', null]);
      }
    }
    console.info(`改物流單號和完成同時 ${ROUNDS} 輪：改單號先 ×${seen.tracking}、完成先 ×${seen.complete}`);
  });

  it('R4 完成正在處理（鎖住訂單、改成已完成）時改物流單號 → 等完成 commit 後 409，不會變成「已完成但單號被改」', async () => {
    const { id, orderNo } = await seedOrder('SHIPPED');
    const completing = holdOrderLock(id, (tx) =>
      tx.order.updateMany({ where: { id, status: 'SHIPPED' }, data: { status: 'COMPLETED', completedAt: new Date() } }),
    );
    await completing.locked;

    const [tracking] = await Promise.all([outcome(updateTrackingNo({ orderNo, trackingNo: 'NEW-0002' })), completing.done]);
    const o = await readOrder(orderNo);

    expect(tracking).toEqual(TRACKING_NOT_SHIPPED);
    expect([o.status, o.trackingNo, o.trackingNoUpdatedAt]).toEqual(['COMPLETED', 'OLD-0001', null]);
  });
});

// ---------------------------------------------------------------------------
// 006 T22 自取訂單的同時操作（規格 v3.1 R4a、R5；AC-41、AC-51、AC-52；plan §12.2）。
// 「可以取貨了」「已取貨」是一句條件式更新；取消先 FOR UPDATE 鎖訂單。做法同上：重複 20 輪、輪流讓一邊晚 0～9 毫秒。
// 規格的例子：明細 450 元 × 2、規格庫存 8（建單不扣庫存）。

const READY_NOT_PAID = { status: 409, message: '只有已付款的訂單可以通知取貨' };
const PICKED_UP_NOT_READY = { status: 409, message: '只有可取貨的訂單可以標記已取貨' };
const PICKUP_CANCEL_NOT_ALLOWED = { status: 409, message: '只有待付款、已付款或可取貨的訂單可以取消' };

/** 自取訂單：450 × 2，規格庫存 8；SHIPPED（可取貨）補上可取貨時間、沒有物流單號 */
async function seedPickupOrder(status: OrderStatus) {
  const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 8 }] });
  const customer = await createUser();
  const o = await createTestOrder({
    userId: customer.id,
    items: [{ variantId: variants[0].id, quantity: 2 }],
    status,
    fulfillmentMethod: 'PICKUP',
  });
  if (status === 'SHIPPED') {
    await prisma.order.update({ where: { id: o.id }, data: { shippedAt: new Date('2026-12-14T02:00:00Z') } });
  }
  return { orderNo: o.orderNo, variantId: variants[0].id };
}

type Settled<T> = { ok: true; value: T } | { ok: false; error: { status: number; message: string } };

/** 跟 outcome() 一樣，成功時另外留下 service 的回傳值 */
async function settle<T>(p: Promise<T>): Promise<Settled<T>> {
  try {
    return { ok: true, value: await p };
  } catch (e) {
    if (e instanceof BizError) return { ok: false, error: { status: e.status, message: e.message } };
    throw e;
  }
}

describe('AC-41 兩個管理員同時對同一張自取 PAID 訂單按「可以取貨了」', () => {
  it(`AC-41 重複 ${ROUNDS} 次 → 一個成功、一個 409 只有已付款的訂單可以通知取貨；可取貨時間只寫一次`, async () => {
    const seen = { first: 0, second: 0 };
    for (let round = 0; round < ROUNDS; round++) {
      await resetDb();
      const { orderNo, variantId } = await seedPickupOrder('PAID');

      const results = await Promise.all([
        settle(later(round % 2 ? round % 10 : 0, () => markReadyForPickup({ orderNo }))),
        settle(later(round % 2 ? 0 : round % 10, () => markReadyForPickup({ orderNo }))),
      ]);
      const winners = results.flatMap((r) => (r.ok ? [r.value] : []));
      const errors = results.flatMap((r) => (r.ok ? [] : [r.error]));

      expect(winners, `第 ${round + 1} 輪`).toHaveLength(1);
      expect(errors, `第 ${round + 1} 輪`).toEqual([READY_NOT_PAID]);
      seen[results[0].ok ? 'first' : 'second']++;

      const o = await readOrder(orderNo);
      expect([o.status, o.trackingNo, o.shippedAt === null]).toEqual(['SHIPPED', null, false]);
      // 可取貨時間只寫一次：資料庫裡的就是成功那一個寫的（失敗那一個沒有蓋掉）
      expect((await getAdminOrder(orderNo)).shippedAt, `第 ${round + 1} 輪：可取貨時間是成功那一個的`).toBe(winners[0].shippedAt);
      expect(await stockOf(variantId)).toBe(8);
    }
    console.info(`AC-41 兩個「可以取貨了」同時 ${ROUNDS} 輪：第一個成功 ×${seen.first}、第二個成功 ×${seen.second}`);
  });
});

describe('AC-51 自取可取貨的訂單：取消和「已取貨」同時', () => {
  it(`AC-51 重複 ${ROUNDS} 次 → 只會是規格的兩種結果之一；庫存 10 或 8，不會是 12、也不會「已取貨但庫存 10」`, async () => {
    const seen = { cancel: 0, pickedUp: 0 };
    for (let round = 0; round < ROUNDS; round++) {
      await resetDb();
      const { orderNo, variantId } = await seedPickupOrder('SHIPPED');

      const [cancel, pickedUp] = await Promise.all([
        outcome(later(round % 2 ? round % 10 : 0, () => cancelByAdmin({ orderNo, reason: '客人不要了' }))),
        outcome(later(round % 2 ? 0 : round % 10, () => markPickedUp({ orderNo }))),
      ]);
      const o = await readOrder(orderNo);
      const stock = await stockOf(variantId);

      if (cancel === 'ok') {
        expect(pickedUp, `第 ${round + 1} 輪：取消先`).toEqual(PICKED_UP_NOT_READY);
        expect([o.status, o.cancelReason, o.completedAt, stock]).toEqual(['CANCELLED', `客人不要了${PAID_SUFFIX}`, null, 10]);
        seen.cancel++;
      } else {
        expect([cancel, pickedUp], `第 ${round + 1} 輪：已取貨先`).toEqual([PICKUP_CANCEL_NOT_ALLOWED, 'ok']);
        expect([o.status, o.cancelReason, o.completedAt === null, stock]).toEqual(['COMPLETED', null, false, 8]);
        seen.pickedUp++;
      }
    }
    console.info(`AC-51 取消和已取貨同時 ${ROUNDS} 輪：取消先 ×${seen.cancel}、已取貨先 ×${seen.pickedUp}`);
  });
});

describe('AC-52 自取已付款的訂單：取消和「可以取貨了」同時', () => {
  it(`AC-52 重複 ${ROUNDS} 次 → 一定是 CANCELLED、原因有後綴、庫存 10（只加回一次）；「可以取貨了」是成功或 409`, async () => {
    const seen = { readyFirst: 0, cancelFirst: 0 };
    for (let round = 0; round < ROUNDS; round++) {
      await resetDb();
      const { orderNo, variantId } = await seedPickupOrder('PAID');

      const [cancel, ready] = await Promise.all([
        outcome(later(round % 2 ? round % 10 : 0, () => cancelByAdmin({ orderNo, reason: '缺貨' }))),
        outcome(later(round % 2 ? 0 : round % 10, () => markReadyForPickup({ orderNo }))),
      ]);
      const o = await readOrder(orderNo);

      expect(cancel, `第 ${round + 1} 輪：取消一定成功`).toBe('ok');
      expect([o.status, o.cancelReason], `第 ${round + 1} 輪`).toEqual(['CANCELLED', `缺貨${PAID_SUFFIX}`]);
      expect(await stockOf(variantId), `第 ${round + 1} 輪：庫存只加回一次`).toBe(10);
      if (ready === 'ok') {
        seen.readyFirst++;
      } else {
        expect(ready, `第 ${round + 1} 輪：取消先`).toEqual(READY_NOT_PAID);
        seen.cancelFirst++;
      }
    }
    console.info(`AC-52 取消和可以取貨了同時 ${ROUNDS} 輪：可以取貨了先 ×${seen.readyFirst}、取消先 ×${seen.cancelFirst}`);
  });
});

describe('兩個管理員同時對同一張自取可取貨的訂單按「已取貨」', () => {
  it(`R4a 重複 ${ROUNDS} 次 → 一個成功、一個 409 只有可取貨的訂單可以標記已取貨`, async () => {
    for (let round = 0; round < ROUNDS; round++) {
      await resetDb();
      const { orderNo, variantId } = await seedPickupOrder('SHIPPED');

      const results = await Promise.all([
        outcome(later(round % 2 ? round % 10 : 0, () => markPickedUp({ orderNo }))),
        outcome(later(round % 2 ? 0 : round % 10, () => markPickedUp({ orderNo }))),
      ]);
      const o = await readOrder(orderNo);

      expect(results.filter((r) => r === 'ok'), `第 ${round + 1} 輪`).toHaveLength(1);
      expect(results.filter((r) => r !== 'ok'), `第 ${round + 1} 輪`).toEqual([PICKED_UP_NOT_READY]);
      expect([o.status, o.completedAt === null]).toEqual(['COMPLETED', false]);
      expect(await stockOf(variantId)).toBe(8);
    }
  });
});

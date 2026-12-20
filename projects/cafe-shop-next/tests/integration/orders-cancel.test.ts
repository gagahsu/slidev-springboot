// POST /api/orders/{orderNo}/cancel：客人取消（004 R7、R9；AC-07～AC-09；plan §3.4.2、§3.7）
// 直接呼叫 route 的 POST，不開伺服器；每個回應都用 expectContract 檢查符合 openapi.yaml。
// 預期訊息、原因、中文狀態直接寫規格的值，不引用常數。
// 測試訂單由 createTestOrder 直接寫入（不扣庫存），所以「加回庫存」用建單前的庫存 + 數量來比。
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/orders/[orderNo]/cancel/route';
import { signToken } from '@/lib/auth/token';
import { expectContract } from '../helpers/contract';
import { cancelOrderTx } from '@/lib/services/orders';
import { prisma, resetDb } from './helpers/db';
import { bearer } from './helpers/auth-fixtures';
import { createCartProduct, createCartUser } from './helpers/cart-fixtures';
import { createTestOrder, findOrder, stockOf } from './helpers/order-fixtures';
import type { AppResponse, OrderDetail } from '@/lib/types';

const SITE = 'http://localhost:3000';
const PATH = '/api/orders/{orderNo}/cancel';

type User = Awaited<ReturnType<typeof createCartUser>>;
type Opts = { authorization?: string; cookie?: string; origin?: string };

function cancel(orderNo: string, { authorization, cookie, origin }: Opts = {}) {
  const headers = new Headers();
  if (authorization) headers.set('authorization', authorization);
  if (cookie) headers.set('cookie', `session=${cookie}`);
  if (origin) headers.set('origin', origin);
  return POST(new NextRequest(`${SITE}/api/orders/${encodeURIComponent(orderNo)}/cancel`, { method: 'POST', headers }), {
    params: Promise.resolve({ orderNo }),
  });
}

async function cancelOk(u: User, orderNo: string): Promise<OrderDetail> {
  const json = await expectContract<AppResponse<OrderDetail>>(await cancel(orderNo, { authorization: await bearer(u) }), 'post', PATH, 200);
  return json.data!;
}

async function expectError(orderNo: string, status: number, message: string, opts: Opts) {
  const json = await expectContract(await cancel(orderNo, opts), 'post', PATH, status);
  expect(json).toEqual({ code: status, message, data: null });
}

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

describe('POST /api/orders/{orderNo}/cancel 客人取消', () => {
  it('AC-07 待付款 → CANCELLED、原因「客人取消」、cancelledAt 有值、庫存加回', async () => {
    const o = await createTestOrder({
      userId: user.id,
      items: [
        { variantId: variantB, quantity: 3 },
        { variantId: variantA, quantity: 2 },
      ],
    });

    const data = await cancelOk(user, o.orderNo);
    expect(data.orderNo).toBe(o.orderNo);
    expect(data.status).toBe('CANCELLED');
    expect(data.statusLabel).toBe('已取消');
    expect(data.cancelReason).toBe('客人取消');
    expect(data.cancelledAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
    expect(data.payments).toBeNull();
    expect(data.warning).toBeNull();
    // 005 R11：沒有付款紀錄
    expect(data).toHaveProperty('lastPaymentStatus', null);

    const saved = await findOrder(o.orderNo);
    expect(saved!.status).toBe('CANCELLED');
    expect(saved!.cancelReason).toBe('客人取消');
    expect(saved!.cancelledAt).not.toBeNull();
    expect(await stockOf(variantA)).toBe(12);
    expect(await stockOf(variantB)).toBe(8);
  });

  it('AC-07 已逾時但排程還沒跑到的待付款訂單 → 照樣取消，原因「客人取消」', async () => {
    const o = await createTestOrder({
      userId: user.id,
      items: [{ variantId: variantA, quantity: 1 }],
      createdAt: new Date(Date.now() - 31 * 60_000),
    });

    const data = await cancelOk(user, o.orderNo);
    expect(data.status).toBe('CANCELLED');
    expect(data.cancelReason).toBe('客人取消');
    expect(await stockOf(variantA)).toBe(11);
  });

  it('AC-08 已付款 → 409 只有待付款的訂單可以取消，狀態、庫存不變', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 2 }], status: 'PAID' });

    await expectError(o.orderNo, 409, '只有待付款的訂單可以取消', { authorization: await bearer(user) });
    const saved = await findOrder(o.orderNo);
    expect(saved!.status).toBe('PAID');
    expect(saved!.cancelReason).toBeNull();
    expect(saved!.cancelledAt).toBeNull();
    expect(await stockOf(variantA)).toBe(10);
  });

  it('AC-08 已出貨、已完成、已取消 → 409，庫存不變', async () => {
    for (const status of ['SHIPPED', 'COMPLETED', 'CANCELLED'] as const) {
      const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }], status });
      await expectError(o.orderNo, 409, '只有待付款的訂單可以取消', { authorization: await bearer(user) });
      expect((await findOrder(o.orderNo))!.status).toBe(status);
    }
    expect(await stockOf(variantA)).toBe(10);
  });

  it('AC-09 別人的訂單 → 404 找不到這張訂單，而且沒有被改', async () => {
    const other = await createCartUser();
    const o = await createTestOrder({ userId: other.id, items: [{ variantId: variantA, quantity: 2 }] });

    await expectError(o.orderNo, 404, '找不到這張訂單', { authorization: await bearer(user) });
    const saved = await findOrder(o.orderNo);
    expect(saved!.status).toBe('PENDING_PAYMENT');
    expect(saved!.cancelledAt).toBeNull();
    expect(await stockOf(variantA)).toBe(10);
  });

  it('AC-09 不存在的、格式不對的 → 404 找不到這張訂單', async () => {
    const auth = { authorization: await bearer(user) };
    await expectError('CS261214999999', 404, '找不到這張訂單', auth);
    await expectError('abc', 404, '找不到這張訂單', auth);
    await expectError('CS2612141234567', 404, '找不到這張訂單', auth);
  });

  it('同一張同時取消兩次 → 一個 200、一個 409，庫存只加回一次', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 2 }] });
    const auth = { authorization: await bearer(user) };

    const responses = await Promise.all([cancel(o.orderNo, auth), cancel(o.orderNo, auth)]);
    const statuses = responses.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409]);
    for (const res of responses) {
      await expectContract(res, 'post', PATH, res.status);
    }
    expect(await stockOf(variantA)).toBe(12);
    expect((await findOrder(o.orderNo))!.status).toBe('CANCELLED');
  });
});

// 004 v2.0 到店自取（AC-31）：客人取消自取訂單跟宅配一樣，只有待付款可以取消
describe('到店自取：客人取消', () => {
  it('AC-31 自取的待付款 → 照 AC-07 取消成功：CANCELLED、原因「客人取消」、庫存加回', async () => {
    const o = await createTestOrder({
      userId: user.id,
      fulfillmentMethod: 'PICKUP',
      items: [
        { variantId: variantB, quantity: 3 },
        { variantId: variantA, quantity: 2 },
      ],
    });

    const data = await cancelOk(user, o.orderNo);
    expect(data.orderNo).toBe(o.orderNo);
    expect(data.status).toBe('CANCELLED');
    expect(data.statusLabel).toBe('已取消');
    expect(data.fulfillmentMethod).toBe('PICKUP');
    expect(data.cancelReason).toBe('客人取消');
    expect(data.cancelledAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);

    const saved = await findOrder(o.orderNo);
    expect(saved!.status).toBe('CANCELLED');
    expect(saved!.fulfillmentMethod).toBe('PICKUP');
    expect(saved!.cancelReason).toBe('客人取消');
    expect(saved!.cancelledAt).not.toBeNull();
    expect(await stockOf(variantA)).toBe(12);
    expect(await stockOf(variantB)).toBe(8);
  });

  it('AC-31 自取的已付款、可取貨 → 409 只有待付款的訂單可以取消，訂單和庫存不變', async () => {
    const auth = { authorization: await bearer(user) };
    for (const status of ['PAID', 'SHIPPED'] as const) {
      const o = await createTestOrder({
        userId: user.id,
        status,
        fulfillmentMethod: 'PICKUP',
        items: [{ variantId: variantA, quantity: 2 }],
      });
      const before = await findOrder(o.orderNo);

      await expectError(o.orderNo, 409, '只有待付款的訂單可以取消', auth);
      expect(await findOrder(o.orderNo)).toEqual(before);
    }
    expect(await stockOf(variantA)).toBe(10);
  });
});

// 004 v2.0 到店自取（AC-27、R18；plan §8.5）：cancelOrderTx 的第 6 個參數 method，給 006 管理員取消可取貨的自取訂單用
describe('cancelOrderTx 的取貨方式（給 006 用）', () => {
  const REASON = '客人不要了';

  it('AC-27 自取 SHIPPED、method = PICKUP → 取消成功，所有品項依 variantId 加回庫存（R18：規格已刪除、商品下架也加回）', async () => {
    // 另一個商品：之後下架
    const { product: offShelf, variants: offVariants } = await createCartProduct({
      name: '曼特寧',
      variants: [{ name: '半磅', price: 400, stock: 7 }],
    });
    const variantC = offVariants[0].id;
    const o = await createTestOrder({
      userId: user.id,
      status: 'SHIPPED',
      fulfillmentMethod: 'PICKUP',
      items: [
        { variantId: variantB, quantity: 3 },
        { variantId: variantC, quantity: 1 },
        { variantId: variantA, quantity: 2 },
      ],
    });
    // 建單之後：規格 B 被軟刪除、商品 C 下架
    await prisma.productVariant.update({ where: { id: variantB }, data: { deletedAt: new Date() } });
    await prisma.product.update({ where: { id: offShelf.id }, data: { status: 'OFF_SHELF' } });

    const ok = await prisma.$transaction((tx) => cancelOrderTx(tx, o.id, ['SHIPPED'], REASON, new Date(), 'PICKUP'));

    expect(ok).toBe(true);
    const saved = await findOrder(o.orderNo);
    expect(saved!.status).toBe('CANCELLED');
    expect(saved!.cancelReason).toBe(REASON);
    expect(saved!.cancelledAt).not.toBeNull();
    expect(await stockOf(variantA)).toBe(12);
    expect(await stockOf(variantB)).toBe(8);
    expect(await stockOf(variantC)).toBe(8);
  });

  it('AC-27 [SHIPPED] 不給 method（照宅配的圖）→ 丟錯，訂單和庫存不變', async () => {
    const o = await createTestOrder({
      userId: user.id,
      status: 'SHIPPED',
      fulfillmentMethod: 'PICKUP',
      items: [{ variantId: variantA, quantity: 2 }],
    });
    const before = await findOrder(o.orderNo);

    await expect(prisma.$transaction((tx) => cancelOrderTx(tx, o.id, ['SHIPPED'], REASON))).rejects.toThrow();

    expect(await findOrder(o.orderNo)).toEqual(before);
    expect(await stockOf(variantA)).toBe(10);
  });

  it('AC-27 宅配訂單、method = PICKUP → 回 false，訂單和庫存不變', async () => {
    const o = await createTestOrder({
      userId: user.id,
      status: 'SHIPPED',
      items: [{ variantId: variantA, quantity: 2 }],
    });
    const before = await findOrder(o.orderNo);

    const ok = await prisma.$transaction((tx) => cancelOrderTx(tx, o.id, ['SHIPPED'], REASON, new Date(), 'PICKUP'));

    expect(ok).toBe(false);
    expect(await findOrder(o.orderNo)).toEqual(before);
    expect(await stockOf(variantA)).toBe(10);
  });
});

describe('登入與 CSRF', () => {
  it('不帶 token → 401 請先登入，訂單沒被改', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    await expectError(o.orderNo, 401, '請先登入', {});
    expect((await findOrder(o.orderNo))!.status).toBe('PENDING_PAYMENT');
  });

  it('cookie 登入沒帶本站 Origin → 403 沒有權限，訂單沒被改、庫存不變', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    const cookie = await signToken(user);

    await expectError(o.orderNo, 403, '沒有權限', { cookie });
    await expectError(o.orderNo, 403, '沒有權限', { cookie, origin: 'https://evil.example' });
    expect((await findOrder(o.orderNo))!.status).toBe('PENDING_PAYMENT');
    expect(await stockOf(variantA)).toBe(10);
  });

  it('cookie 登入、帶本站 Origin → 200', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    const res = await cancel(o.orderNo, { cookie: await signToken(user), origin: SITE });
    await expectContract(res, 'post', PATH, 200);
    expect((await findOrder(o.orderNo))!.status).toBe('CANCELLED');
  });
});

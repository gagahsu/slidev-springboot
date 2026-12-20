// GET /api/orders、GET /api/orders/{orderNo}：我的訂單、明細（004 R9、R11；AC-09、AC-16；plan §3.7）
// 直接呼叫 route 的 GET，不開伺服器；每個回應都用 expectContract 檢查符合 openapi.yaml。
// 預期訊息、中文狀態直接寫規格的值，不引用常數。
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as listGET } from '@/app/api/orders/route';
import { GET as detailGET } from '@/app/api/orders/[orderNo]/route';
import { signToken } from '@/lib/auth/token';
import { expectContract } from '../helpers/contract';
import { prisma, resetDb } from './helpers/db';
import { bearer } from './helpers/auth-fixtures';
import { createCartProduct, createCartUser } from './helpers/cart-fixtures';
import { createTestOrder } from './helpers/order-fixtures';
import type { AppResponse, OrderDetail, OrderSummary } from '@/lib/types';

const SITE = 'http://localhost:3000';
const LIST_PATH = '/api/orders';
const DETAIL_PATH = '/api/orders/{orderNo}';

type User = Awaited<ReturnType<typeof createCartUser>>;
type Auth = { authorization?: string; cookie?: string };

function headersOf({ authorization, cookie }: Auth): Headers {
  const headers = new Headers();
  if (authorization) headers.set('authorization', authorization);
  if (cookie) headers.set('cookie', `session=${cookie}`);
  return headers;
}

function list(auth: Auth) {
  return listGET(new NextRequest(`${SITE}${LIST_PATH}`, { headers: headersOf(auth) }));
}

function detail(orderNo: string, auth: Auth) {
  return detailGET(new NextRequest(`${SITE}/api/orders/${encodeURIComponent(orderNo)}`, { headers: headersOf(auth) }), {
    params: Promise.resolve({ orderNo }),
  });
}

async function listOk(u: User): Promise<OrderSummary[]> {
  const json = await expectContract<AppResponse<OrderSummary[]>>(await list({ authorization: await bearer(u) }), 'get', LIST_PATH, 200);
  return json.data!;
}

async function detailOk(u: User, orderNo: string): Promise<OrderDetail> {
  const json = await expectContract<AppResponse<OrderDetail>>(
    await detail(orderNo, { authorization: await bearer(u) }),
    'get',
    DETAIL_PATH,
    200,
  );
  return json.data!;
}

async function expectNotFound(u: User, orderNo: string) {
  const json = await expectContract(await detail(orderNo, { authorization: await bearer(u) }), 'get', DETAIL_PATH, 404);
  expect(json).toEqual({ code: 404, message: '找不到這張訂單', data: null });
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
      { name: '一磅', price: 800, stock: 10 },
    ],
  });
  variantA = variants[0].id;
  variantB = variants[1].id;
});

describe('GET /api/orders 我的訂單', () => {
  it('新的在前、全部回傳（不分頁）、只有自己的', async () => {
    const other = await createCartUser();
    const base = Date.UTC(2026, 11, 14, 6, 0, 0);
    const created = [];
    for (let i = 0; i < 25; i++) {
      created.push(
        await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }], createdAt: new Date(base + i * 60_000) }),
      );
    }
    await createTestOrder({ userId: other.id, items: [{ variantId: variantA, quantity: 1 }] });

    const rows = await listOk(user);
    expect(rows).toHaveLength(25);
    expect(rows.map((r) => r.orderNo)).toEqual(created.map((o) => o.orderNo).reverse());
  });

  it('createdAt 一樣時，後建的在前', async () => {
    const at = new Date(Date.UTC(2026, 11, 14, 6, 0, 0));
    const first = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }], createdAt: at });
    const second = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }], createdAt: at });

    expect((await listOk(user)).map((r) => r.orderNo)).toEqual([second.orderNo, first.orderNo]);
  });

  it('R11 itemCount 是數量加總，不是明細行數（×2、×3 → 5）', async () => {
    await createTestOrder({
      userId: user.id,
      items: [
        { variantId: variantA, quantity: 2 },
        { variantId: variantB, quantity: 3 },
      ],
    });

    const [row] = await listOk(user);
    expect(row.itemCount).toBe(5);
  });

  it('AC-16 statusLabel 是規格 §4 的中文；時間是台北本地時間格式', async () => {
    // UTC 06:05 = 台北 14:05
    const o = await createTestOrder({
      userId: user.id,
      items: [{ variantId: variantA, quantity: 2 }],
      receiverName: '王小明',
      createdAt: new Date(Date.UTC(2026, 11, 14, 6, 5, 0)),
    });

    expect(await listOk(user)).toEqual([
      {
        orderNo: o.orderNo,
        status: 'PENDING_PAYMENT',
        statusLabel: '待付款',
        fulfillmentMethod: 'DELIVERY',
        totalAmount: 980,
        itemCount: 2,
        receiverName: '王小明',
        createdAt: '2026-12-14T14:05:00',
      },
    ]);
  });

  it('AC-16 五個狀態的中文', async () => {
    const statuses = ['PENDING_PAYMENT', 'PAID', 'SHIPPED', 'COMPLETED', 'CANCELLED'] as const;
    const base = Date.UTC(2026, 11, 14, 6, 0, 0);
    for (const [i, status] of statuses.entries()) {
      await createTestOrder({ userId: user.id, status, items: [{ variantId: variantA, quantity: 1 }], createdAt: new Date(base + i * 60_000) });
    }

    const rows = await listOk(user);
    expect(rows.map((r) => [r.status, r.statusLabel])).toEqual([
      ['CANCELLED', '已取消'],
      ['COMPLETED', '已完成'],
      ['SHIPPED', '已出貨'],
      ['PAID', '已付款'],
      ['PENDING_PAYMENT', '待付款'],
    ]);
  });

  it('沒有訂單 → 空陣列', async () => {
    expect(await listOk(user)).toEqual([]);
  });

  it('沒登入 → 401 請先登入', async () => {
    const json = await expectContract(await list({}), 'get', LIST_PATH, 401);
    expect(json).toEqual({ code: 401, message: '請先登入', data: null });
  });

  it('cookie 登入的 GET 不用 Origin', async () => {
    await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    const res = await list({ cookie: await signToken(user) });
    const json = await expectContract<AppResponse<OrderSummary[]>>(res, 'get', LIST_PATH, 200);
    expect(json.data).toHaveLength(1);
  });
});

describe('GET /api/orders/{orderNo} 訂單明細', () => {
  it('AC-16 明細：快照、金額、statusLabel 中文、台北時間；payments、warning 是 null', async () => {
    const o = await createTestOrder({
      userId: user.id,
      items: [
        { variantId: variantA, quantity: 2 },
        { variantId: variantB, quantity: 1, productName: '舊名稱', variantName: '舊規格', unitPrice: 700 },
      ],
      receiverName: '王小明',
      receiverPhone: '0912345678',
      receiverAddress: '台北市中正區忠孝西路一段 1 號',
      note: '請放管理室',
      createdAt: new Date(Date.UTC(2026, 11, 14, 15, 59, 30)), // 台北 12-14 23:59:30
    });

    const d = await detailOk(user, o.orderNo);
    expect(d).toEqual({
      orderNo: o.orderNo,
      status: 'PENDING_PAYMENT',
      statusLabel: '待付款',
      fulfillmentMethod: 'DELIVERY',
      itemsAmount: 1600,
      shippingFee: 0,
      totalAmount: 1600,
      receiverName: '王小明',
      receiverPhone: '0912345678',
      receiverAddress: '台北市中正區忠孝西路一段 1 號',
      note: '請放管理室',
      trackingNo: null,
      createdAt: '2026-12-14T23:59:30',
      paidAt: null,
      shippedAt: null,
      completedAt: null,
      cancelledAt: null,
      cancelReason: null,
      items: [
        {
          productId: o.items[0].productId,
          variantId: variantA,
          productName: '耶加雪菲',
          variantName: '半磅',
          unitPrice: 450,
          quantity: 2,
          subtotal: 900,
        },
        {
          productId: o.items[1].productId,
          variantId: variantB,
          productName: '舊名稱',
          variantName: '舊規格',
          unitPrice: 700,
          quantity: 1,
          subtotal: 700,
        },
      ],
      lastPaymentStatus: null,
      payments: null,
      warning: null,
    });
  });

  it('AC-16 已取消的訂單：statusLabel 已取消、cancelledAt 是台北時間', async () => {
    const o = await createTestOrder({
      userId: user.id,
      status: 'CANCELLED',
      cancelReason: '客人取消',
      cancelledAt: new Date(Date.UTC(2026, 11, 14, 16, 0, 0)), // 台北 12-15 00:00
      items: [{ variantId: variantA, quantity: 1 }],
    });

    const d = await detailOk(user, o.orderNo);
    expect(d.statusLabel).toBe('已取消');
    expect(d.cancelReason).toBe('客人取消');
    expect(d.cancelledAt).toBe('2026-12-15T00:00:00');
    expect(d.payments).toBeNull();
    expect(d.warning).toBeNull();
  });

  it('R11 沒有付款紀錄 → lastPaymentStatus 是 null', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });

    const d = await detailOk(user, o.orderNo);
    expect(d).toHaveProperty('lastPaymentStatus', null);
  });

  it('R11 兩筆付款（先 FAILED、後 PENDING）→ lastPaymentStatus 是最新一筆的 PENDING；payments、warning 還是 null', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    const base = Date.UTC(2026, 11, 14, 6, 0, 0);
    await prisma.payment.create({
      data: { orderId: o.id, merchantTradeNo: 'CS2612141400000001', amount: o.totalAmount, status: 'FAILED', createdAt: new Date(base) },
    });
    await prisma.payment.create({
      data: { orderId: o.id, merchantTradeNo: 'CS2612141401000002', amount: o.totalAmount, status: 'PENDING', createdAt: new Date(base + 60_000) },
    });

    const d = await detailOk(user, o.orderNo);
    expect(d.lastPaymentStatus).toBe('PENDING');
    expect(d.payments).toBeNull();
    expect(d.warning).toBeNull();
  });

  it('R11 建立時間一樣 → id 大的（後建的）算最新一筆', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    const at = new Date(Date.UTC(2026, 11, 14, 6, 0, 0));
    await prisma.payment.create({ data: { orderId: o.id, merchantTradeNo: 'CS2612141400000001', amount: o.totalAmount, status: 'PENDING', createdAt: at } });
    await prisma.payment.create({ data: { orderId: o.id, merchantTradeNo: 'CS2612141400000002', amount: o.totalAmount, status: 'FAILED', createdAt: at } });

    expect((await detailOk(user, o.orderNo)).lastPaymentStatus).toBe('FAILED');
  });

  it('AC-09 查別人的訂單 → 404 找不到這張訂單', async () => {
    const other = await createCartUser();
    const o = await createTestOrder({ userId: other.id, items: [{ variantId: variantA, quantity: 1 }] });

    await expectNotFound(user, o.orderNo);
  });

  it('AC-09 不存在的訂單 → 404 找不到這張訂單', async () => {
    await expectNotFound(user, 'CS261214999999');
  });

  it('AC-09 訂單編號格式不對 → 404 找不到這張訂單（不透露格式）', async () => {
    for (const orderNo of ['abc', 'CS26121400421', 'CS2612140042170', 'cs261214004217', "CS261214004217' OR 1=1"]) {
      await expectNotFound(user, orderNo);
    }
  });

  it('沒登入 → 401 請先登入', async () => {
    const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 1 }] });
    const json = await expectContract(await detail(o.orderNo, {}), 'get', DETAIL_PATH, 401);
    expect(json).toEqual({ code: 401, message: '請先登入', data: null });
  });
});

// 004 v2.0 到店自取（AC-26、AC-30；plan §8.3、§8.5）
describe('到店自取：取貨方式與狀態中文', () => {
  it('AC-26 自取的 SHIPPED／COMPLETED → 可取貨／已取貨，其他三個跟宅配一樣（列表、明細）', async () => {
    const statuses = ['PENDING_PAYMENT', 'PAID', 'SHIPPED', 'COMPLETED', 'CANCELLED'] as const;
    const base = Date.UTC(2026, 11, 14, 6, 0, 0);
    const orders = [];
    for (const [i, status] of statuses.entries()) {
      orders.push(
        await createTestOrder({
          userId: user.id,
          status,
          fulfillmentMethod: 'PICKUP',
          items: [{ variantId: variantA, quantity: 1 }],
          createdAt: new Date(base + i * 60_000),
        }),
      );
    }

    const rows = await listOk(user);
    expect(rows.map((r) => [r.status, r.fulfillmentMethod, r.statusLabel])).toEqual([
      ['CANCELLED', 'PICKUP', '已取消'],
      ['COMPLETED', 'PICKUP', '已取貨'],
      ['SHIPPED', 'PICKUP', '可取貨'],
      ['PAID', 'PICKUP', '已付款'],
      ['PENDING_PAYMENT', 'PICKUP', '待付款'],
    ]);

    const details = [];
    for (const o of orders) details.push(await detailOk(user, o.orderNo));
    expect(details.map((d) => [d.status, d.fulfillmentMethod, d.statusLabel])).toEqual([
      ['PENDING_PAYMENT', 'PICKUP', '待付款'],
      ['PAID', 'PICKUP', '已付款'],
      ['SHIPPED', 'PICKUP', '可取貨'],
      ['COMPLETED', 'PICKUP', '已取貨'],
      ['CANCELLED', 'PICKUP', '已取消'],
    ]);
  });

  it('AC-26 宅配的 SHIPPED／COMPLETED 照舊是 已出貨／已完成（列表、明細）', async () => {
    const base = Date.UTC(2026, 11, 14, 6, 0, 0);
    const shipped = await createTestOrder({
      userId: user.id,
      status: 'SHIPPED',
      fulfillmentMethod: 'DELIVERY',
      items: [{ variantId: variantA, quantity: 1 }],
      createdAt: new Date(base),
    });
    const completed = await createTestOrder({
      userId: user.id,
      status: 'COMPLETED',
      items: [{ variantId: variantA, quantity: 1 }],
      createdAt: new Date(base + 60_000),
    });

    const rows = await listOk(user);
    expect(rows.map((r) => [r.status, r.fulfillmentMethod, r.statusLabel])).toEqual([
      ['COMPLETED', 'DELIVERY', '已完成'],
      ['SHIPPED', 'DELIVERY', '已出貨'],
    ]);
    const s = await detailOk(user, shipped.orderNo);
    expect([s.fulfillmentMethod, s.statusLabel]).toEqual(['DELIVERY', '已出貨']);
    const c = await detailOk(user, completed.orderNo);
    expect([c.fulfillmentMethod, c.statusLabel]).toEqual(['DELIVERY', '已完成']);
  });

  it('AC-30 用 SQL 建的舊訂單（不指定取貨方式）→ 列表、明細都是 DELIVERY，地址、運費、狀態文字跟以前一樣', async () => {
    // 模擬 v2.0 上線前就有的訂單：已出貨、小計 900 + 運費 80；台北 2026-12-14 14:05 建立
    await prisma.$executeRaw`
      INSERT INTO "orders" ("order_no", "user_id", "status", "items_amount", "shipping_fee", "total_amount",
        "receiver_name", "receiver_phone", "receiver_address", "tracking_no",
        "paid_at", "shipped_at", "created_at", "updated_at")
      VALUES ('CS261214000001', ${user.id}, 'SHIPPED', 900, 80, 980,
        '王小明', '0912345678', '台北市中正區忠孝西路一段 1 號', 'TW-123',
        '2026-12-14T06:10:00Z', '2026-12-15T02:00:00Z', '2026-12-14T06:05:00Z', now())`;
    const order = await prisma.order.findUniqueOrThrow({ where: { orderNo: 'CS261214000001' } });
    const v = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantA } });
    await prisma.orderItem.create({
      data: {
        orderId: order.id,
        productId: v.productId,
        variantId: variantA,
        productName: '耶加雪菲',
        variantName: '半磅',
        unitPrice: 450,
        quantity: 2,
        subtotal: 900,
      },
    });

    expect(await listOk(user)).toEqual([
      {
        orderNo: 'CS261214000001',
        status: 'SHIPPED',
        statusLabel: '已出貨',
        fulfillmentMethod: 'DELIVERY',
        totalAmount: 980,
        itemCount: 2,
        receiverName: '王小明',
        createdAt: '2026-12-14T14:05:00',
      },
    ]);

    const d = await detailOk(user, 'CS261214000001');
    expect(d).toMatchObject({
      orderNo: 'CS261214000001',
      status: 'SHIPPED',
      statusLabel: '已出貨',
      fulfillmentMethod: 'DELIVERY',
      itemsAmount: 900,
      shippingFee: 80,
      totalAmount: 980,
      receiverName: '王小明',
      receiverPhone: '0912345678',
      receiverAddress: '台北市中正區忠孝西路一段 1 號',
      trackingNo: 'TW-123',
      createdAt: '2026-12-14T14:05:00',
      paidAt: '2026-12-14T14:10:00',
      shippedAt: '2026-12-15T10:00:00',
      completedAt: null,
      cancelledAt: null,
    });
  });
});

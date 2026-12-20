// 006 T9 訂單列表、訂單明細的付款紀錄與警告（規格 R6、R10；AC-08、AC-22、AC-35；plan §3.4.4）。
// 列表的 `需人工處理` 在 SQL 裡算；明細的警告用 paymentWarnings()（lib/ecpay/warnings.ts）。兩邊對同一組資料要一致。
// 付款紀錄直接建（不用等 005 T8）；AC-22 用 T8 的 cancelByAdmin 取消。預期訊息直接寫規格的字串，不引用常數。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import { createCartProduct } from './helpers/cart-fixtures';
import { createTestOrder } from './helpers/order-fixtures';

vi.mock('next/cache', () => ({ refresh: () => {}, updateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));

import { cancelByAdmin, getAdminOrder, listAdminOrders } from '@/lib/services/admin-orders';
import { BizError } from '@/lib/http';
import { parseAdminOrderListQuery } from '@/lib/validation/admin';
import type { OrderStatus, PaymentStatus } from '@/lib/generated/prisma/enums';

const W1 = '已付款後取消，請到綠界後台退款';
const W2 = '訂單已取消但收到付款，請人工處理（退款）';
const W3 = (n: number) => `這張訂單收到 ${n} 筆付款，請人工處理（退款重複的付款）`;

let variantId: number;
let userId: number;
let tradeSeq = 0;

beforeEach(async () => {
  await resetDb();
  const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 100 }] });
  variantId = variants[0].id;
  userId = (await createUser()).id;
});

type Seed = {
  status?: OrderStatus;
  orderNo?: string;
  receiverName?: string;
  createdAt?: Date;
  paidAt?: Date | null;
  fulfillmentMethod?: 'DELIVERY' | 'PICKUP';
};

function seedOrder(s: Seed = {}) {
  return createTestOrder({ userId, items: [{ variantId, quantity: 2 }], ...s });
}

/** 付款紀錄（直接建）；createdAt 可指定（明細依建立時間排） */
function seedPayment(orderId: number, status: PaymentStatus, extra: { createdAt?: Date; rtnCode?: number; rtnMsg?: string; simulatePaid?: boolean } = {}) {
  return prisma.payment.create({
    data: {
      orderId,
      merchantTradeNo: `CS261214000000${String(++tradeSeq).padStart(4, '0')}`,
      amount: 980,
      status,
      paymentDate: status === 'PAID' ? new Date('2026-12-14T03:00:00Z') : null,
      ...extra,
    },
  });
}

const page = (q: Record<string, string> = {}) => listAdminOrders(parseAdminOrderListQuery(q));

describe('R10 訂單列表', () => {
  it('AC-35 有 25 張訂單 → 第一頁 20 張、新的在前；第二頁 5 張', async () => {
    const base = Date.parse('2026-12-01T00:00:00Z');
    for (let i = 1; i <= 25; i++) {
      await seedOrder({ orderNo: `CS2612010000${String(i).padStart(2, '0')}`, createdAt: new Date(base + i * 60_000) });
    }

    const first = await page();
    expect(first.content).toHaveLength(20);
    expect([first.page, first.size, first.totalElements, first.totalPages]).toEqual([0, 20, 25, 2]);
    expect(first.content.map((o) => o.orderNo)).toEqual(
      Array.from({ length: 20 }, (_, i) => `CS2612010000${String(25 - i).padStart(2, '0')}`),
    );

    const second = await page({ page: '1' });
    expect(second.content.map((o) => o.orderNo)).toEqual(['CS261201000005', 'CS261201000004', 'CS261201000003', 'CS261201000002', 'CS261201000001']);
  });

  it('R10 一列有訂單編號、下單時間（台北）、收件人、金額、狀態（中文）', async () => {
    await seedOrder({ orderNo: 'CS261201000001', receiverName: '王小明', status: 'PAID', createdAt: new Date('2026-12-01T07:30:00Z') });

    expect((await page()).content).toEqual([
      {
        orderNo: 'CS261201000001',
        createdAt: '2026-12-01T15:30:00',
        receiverName: '王小明',
        totalAmount: 980,
        status: 'PAID',
        statusLabel: '已付款',
        needsManualHandling: false,
        fulfillmentMethod: 'DELIVERY',
      },
    ]);
  });

  it('AC-35 篩選「已付款」→ 只有 PAID', async () => {
    for (const status of ['PENDING_PAYMENT', 'PAID', 'SHIPPED', 'PAID', 'CANCELLED', 'COMPLETED'] as const) await seedOrder({ status });

    const paid = await page({ status: 'PAID' });
    expect(paid.content.map((o) => o.status)).toEqual(['PAID', 'PAID']);
    expect(paid.totalElements).toBe(2);
  });

  it('AC-35 搜尋收件人「王」→ 只有收件人含「王」的', async () => {
    await seedOrder({ receiverName: '王小明' });
    await seedOrder({ receiverName: '陳大文' });
    await seedOrder({ receiverName: '老王' });

    expect((await page({ q: '王' })).content.map((o) => o.receiverName).sort()).toEqual(['王小明', '老王']);
  });

  it('R10 搜尋訂單編號的一段 → 只有那一張；搜尋前後的空白不算', async () => {
    await seedOrder({ orderNo: 'CS261201123456' });
    await seedOrder({ orderNo: 'CS261202000001' });

    expect((await page({ q: ' 123456 ' })).content.map((o) => o.orderNo)).toEqual(['CS261201123456']);
    expect((await page({ q: 'cs261202' })).content.map((o) => o.orderNo)).toEqual(['CS261202000001']);
  });

  it('R10 搜尋字串裡的 % 和 _ 當一般字元', async () => {
    await seedOrder({ receiverName: '王小明' });

    expect((await page({ q: '%' })).content).toEqual([]);
    expect((await page({ q: '_' })).content).toEqual([]);
  });

  it('R10 篩選和搜尋可以一起用', async () => {
    await seedOrder({ receiverName: '王小明', status: 'PAID' });
    await seedOrder({ receiverName: '王大明', status: 'SHIPPED' });
    await seedOrder({ receiverName: '陳大文', status: 'PAID' });

    expect((await page({ status: 'PAID', q: '王' })).content.map((o) => o.receiverName)).toEqual(['王小明']);
  });

  it('R10 網址參數給錯不報錯：頁碼不是整數、狀態不是五種之一 → 第一頁、不篩選', () => {
    expect(parseAdminOrderListQuery({ page: 'abc', status: 'XXX', q: '   ' })).toEqual({ page: 0 });
    expect(parseAdminOrderListQuery({ page: '-1' })).toEqual({ page: 0 });
    expect(parseAdminOrderListQuery(new URLSearchParams('page=2&status=SHIPPED&q=王'))).toEqual({ page: 2, status: 'SHIPPED', q: '王' });
    expect(parseAdminOrderListQuery({ page: ['3', '4'], status: ['PAID'] })).toEqual({ page: 3, status: 'PAID' });
  });
});

describe('R6 訂單明細的付款紀錄', () => {
  it('R6 列出所有付款紀錄（依建立時間）：編號、金額、狀態、綠界的代碼與訊息、是否模擬、付款時間', async () => {
    const o = await seedOrder({ status: 'PAID' });
    await seedPayment(o.id, 'PAID', { createdAt: new Date('2026-12-14T02:05:00Z'), rtnCode: 1, rtnMsg: '交易成功' });
    await seedPayment(o.id, 'FAILED', { createdAt: new Date('2026-12-14T02:00:00Z'), rtnCode: 10100058, rtnMsg: '付款失敗' });
    await seedPayment(o.id, 'PENDING', { createdAt: new Date('2026-12-14T02:10:00Z'), simulatePaid: true });

    const detail = await getAdminOrder(o.orderNo);

    expect(detail.payments).toEqual([
      expect.objectContaining({ amount: 980, status: 'FAILED', rtnCode: 10100058, rtnMsg: '付款失敗', simulatePaid: false, paymentDate: null }),
      expect.objectContaining({ status: 'PAID', rtnCode: 1, rtnMsg: '交易成功', simulatePaid: false, paymentDate: '2026-12-14T11:00:00' }),
      expect.objectContaining({ status: 'PENDING', rtnCode: null, rtnMsg: null, simulatePaid: true, paymentDate: null }),
    ]);
    expect(detail.payments.map((p) => p.createdAt)).toEqual(['2026-12-14T10:00:00', '2026-12-14T10:05:00', '2026-12-14T10:10:00']);
    expect(detail.payments[0]).toEqual({
      id: expect.any(Number),
      merchantTradeNo: expect.stringMatching(/^CS\d+$/),
      amount: 980,
      status: 'FAILED',
      rtnCode: 10100058,
      rtnMsg: '付款失敗',
      simulatePaid: false,
      paymentDate: null,
      createdAt: '2026-12-14T10:00:00',
    });
  });

  it('R4 不存在的訂單 → 404 找不到這張訂單', async () => {
    await expect(getAdminOrder('CS261214999999')).rejects.toEqual(new BizError(404, '找不到這張訂單'));
  });
});

describe('R6 警告與列表的 需人工處理（明細和列表用同一組資料）', () => {
  /** 這張訂單在列表上的標記 */
  async function flagOf(orderNo: string) {
    const all = await listAdminOrders(parseAdminOrderListQuery({ q: orderNo }));
    expect(all.content).toHaveLength(1);
    return all.content[0].needsManualHandling;
  }

  it('AC-08 兩筆 PAID 付款 → 明細顯示「這張訂單收到 2 筆付款，請人工處理（退款重複的付款）」，列表標需人工處理', async () => {
    const o = await seedOrder({ status: 'PAID' });
    await seedPayment(o.id, 'PAID');
    await seedPayment(o.id, 'PAID');

    expect((await getAdminOrder(o.orderNo)).warnings).toEqual([W3(2)]);
    expect(await flagOf(o.orderNo)).toBe(true);
  });

  it('AC-22 管理員取消 PAID 訂單 → 明細只有「已付款後取消，請到綠界後台退款」，列表標需人工處理', async () => {
    const o = await seedOrder({ status: 'PAID' });
    await seedPayment(o.id, 'PAID');
    await cancelByAdmin({ orderNo: o.orderNo, reason: '缺貨' });

    const detail = await getAdminOrder(o.orderNo);
    expect(detail.warnings).toEqual([W1]);
    expect(detail.warnings).not.toContain(W2);
    expect(await flagOf(o.orderNo)).toBe(true);
  });

  it('R6 (2) 取消時還沒付款（paidAt 是 null）、之後收到一筆 PAID → 明細是「訂單已取消但收到付款」，列表也標', async () => {
    const o = await seedOrder({ status: 'CANCELLED', paidAt: null });
    await seedPayment(o.id, 'PAID');

    expect((await getAdminOrder(o.orderNo)).warnings).toEqual([W2]);
    expect(await flagOf(o.orderNo)).toBe(true);
  });

  it('R6 沒有問題的訂單 → 沒有警告、列表不標', async () => {
    const normal = await seedOrder({ status: 'PAID' });
    await seedPayment(normal.id, 'PAID');
    const cancelledUnpaid = await seedOrder({ status: 'CANCELLED', paidAt: null });
    await seedPayment(cancelledUnpaid.id, 'FAILED');
    const pending = await seedOrder({ status: 'PENDING_PAYMENT' });
    await seedPayment(pending.id, 'PENDING');
    const shipped = await seedOrder({ status: 'SHIPPED' });

    for (const o of [normal, cancelledUnpaid, pending, shipped]) {
      expect((await getAdminOrder(o.orderNo)).warnings, o.status).toEqual([]);
      expect(await flagOf(o.orderNo), o.status).toBe(false);
    }
  });

  it('R6 各種組合：列表的 需人工處理 跟明細有沒有警告一致', async () => {
    const cases: { status: OrderStatus; paidAt: Date | null; payments: PaymentStatus[] }[] = [
      { status: 'PAID', paidAt: new Date(), payments: ['PAID'] },
      { status: 'PAID', paidAt: new Date(), payments: ['PAID', 'PAID'] },
      { status: 'PAID', paidAt: new Date(), payments: ['FAILED', 'PAID'] },
      { status: 'SHIPPED', paidAt: new Date(), payments: ['PAID', 'PAID', 'PAID'] },
      { status: 'COMPLETED', paidAt: new Date(), payments: ['PAID'] },
      { status: 'CANCELLED', paidAt: new Date(), payments: [] },
      { status: 'CANCELLED', paidAt: new Date(), payments: ['PAID'] },
      { status: 'CANCELLED', paidAt: new Date(), payments: ['PAID', 'PAID'] },
      { status: 'CANCELLED', paidAt: null, payments: [] },
      { status: 'CANCELLED', paidAt: null, payments: ['PENDING', 'FAILED'] },
      { status: 'CANCELLED', paidAt: null, payments: ['PAID'] },
      { status: 'CANCELLED', paidAt: null, payments: ['PAID', 'PAID'] },
      { status: 'PENDING_PAYMENT', paidAt: null, payments: ['PENDING'] },
    ];
    const orderNos: string[] = [];
    for (const c of cases) {
      const o = await seedOrder({ status: c.status, paidAt: c.paidAt });
      for (const p of c.payments) await seedPayment(o.id, p);
      orderNos.push(o.orderNo);
    }

    const list = await page();
    const flagByNo = new Map(list.content.map((o) => [o.orderNo, o.needsManualHandling]));
    const summary = [];
    for (const [i, orderNo] of orderNos.entries()) {
      const warnings = (await getAdminOrder(orderNo)).warnings;
      expect(flagByNo.get(orderNo), JSON.stringify(cases[i])).toBe(warnings.length > 0);
      summary.push(warnings);
    }
    // 照規格 R6 逐一核對（不是只比兩邊一致）
    expect(summary).toEqual([[], [W3(2)], [], [W3(3)], [], [W1], [W1], [W1, W3(2)], [], [], [W2], [W2, W3(2)], []]);
  });
});

// 006 T23（規格 v3.0 R10；AC-46）：列表多取貨方式、依取貨方式顯示狀態文字、可以用取貨方式篩選。
describe('R10 v3.0 訂單列表的取貨方式', () => {
  async function seedMixed() {
    await seedOrder({ orderNo: 'CS261220000001', status: 'PAID', createdAt: new Date('2026-12-20T01:00:00Z') });
    await seedOrder({ orderNo: 'CS261220000002', status: 'SHIPPED', createdAt: new Date('2026-12-20T02:00:00Z') });
    await seedOrder({ orderNo: 'CS261220000003', status: 'COMPLETED', receiverName: '王大同', createdAt: new Date('2026-12-20T03:00:00Z') });
    await seedOrder({ orderNo: 'CS261220000004', status: 'PAID', fulfillmentMethod: 'PICKUP', receiverName: '王小美', createdAt: new Date('2026-12-20T04:00:00Z') });
    await seedOrder({ orderNo: 'CS261220000005', status: 'SHIPPED', fulfillmentMethod: 'PICKUP', receiverName: '林小華', createdAt: new Date('2026-12-20T05:00:00Z') });
  }

  it('AC-46 3 張宅配、2 張自取（1 張 SHIPPED）→ 每一列都有取貨方式；自取 SHIPPED 是 可取貨、宅配 SHIPPED 還是 已出貨', async () => {
    await seedMixed();

    const rows = (await page()).content.map((o) => [o.orderNo, o.fulfillmentMethod, o.statusLabel]);

    expect(rows).toEqual([
      ['CS261220000005', 'PICKUP', '可取貨'],
      ['CS261220000004', 'PICKUP', '已付款'],
      ['CS261220000003', 'DELIVERY', '已完成'],
      ['CS261220000002', 'DELIVERY', '已出貨'],
      ['CS261220000001', 'DELIVERY', '已付款'],
    ]);
  });

  it('AC-46 篩選「到店自取」→ 只有 2 張自取；篩選「宅配」→ 3 張宅配', async () => {
    await seedMixed();

    const pickup = await page({ method: 'PICKUP' });
    expect(pickup.content.map((o) => o.orderNo)).toEqual(['CS261220000005', 'CS261220000004']);
    expect(pickup.totalElements).toBe(2);
    expect((await page({ method: 'DELIVERY' })).totalElements).toBe(3);
  });

  it('AC-46 網址的取貨方式是 abc、小寫 pickup、空的 → 不報錯、不篩選，5 張都列出', async () => {
    await seedMixed();

    for (const method of ['abc', 'pickup', '']) {
      expect((await page({ method })).totalElements, method).toBe(5);
    }
  });

  it('R10 取貨方式 + 狀態 + 搜尋一起用', async () => {
    await seedMixed();

    expect((await page({ method: 'PICKUP', status: 'SHIPPED' })).content.map((o) => o.orderNo)).toEqual(['CS261220000005']);
    expect((await page({ method: 'PICKUP', q: '王' })).content.map((o) => o.orderNo)).toEqual(['CS261220000004']);
    expect((await page({ method: 'DELIVERY', status: 'COMPLETED', q: '王' })).content.map((o) => o.orderNo)).toEqual(['CS261220000003']);
  });

  it('R4a 明細有取貨方式；自取 COMPLETED 的狀態文字是 已取貨', async () => {
    const o = await seedOrder({ status: 'COMPLETED', fulfillmentMethod: 'PICKUP' });
    const d = await seedOrder({ status: 'COMPLETED' });

    expect(await getAdminOrder(o.orderNo)).toMatchObject({ fulfillmentMethod: 'PICKUP', statusLabel: '已取貨' });
    expect(await getAdminOrder(d.orderNo)).toMatchObject({ fulfillmentMethod: 'DELIVERY', statusLabel: '已完成' });
  });
});


// 006 T10 報表與營運摘要（規格 R7、R8；AC-06、AC-23～AC-25、AC-37；plan §3.6）。
// 「哪一天」一律台北時間：台北的一天 = UTC 前一天 16:00 到當天 16:00（不含尾）。
// 訂單用 createTestOrder 直接建，付款時間、狀態、單價自己給（金額照 003 R5：未滿 1000 加運費 80）。
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import { createCategory, createProduct } from './helpers/catalog-fixtures';
import { createTestOrder } from './helpers/order-fixtures';

import { dashboard, salesReport } from '@/lib/services/admin-reports';
import { cancelByAdmin } from '@/lib/services/admin-orders';
import { reportRange } from '@/lib/validation/admin';
import type { OrderStatus } from '@/lib/generated/prisma/enums';

let userId: number;
let categoryId: number;

beforeEach(async () => {
  await resetDb();
  userId = (await createUser()).id;
  categoryId = (await createCategory('咖啡豆')).id;
});

/** 一個商品（一個規格）；回傳商品 id 和規格 id */
async function seedProduct(name: string, price = 450, catId = categoryId) {
  const p = await createProduct({ categoryId: catId, name, variants: [{ name: '半磅', price, stock: 100 }] });
  const v = await prisma.productVariant.findFirstOrThrow({ where: { productId: p.id } });
  return { productId: p.id, variantId: v.id };
}

type Line = { variantId: number; quantity: number; unitPrice?: number };

/** 一張訂單：付款時間、狀態自己給；沒給 paidAt 的 PAID／SHIPPED／COMPLETED 用現在 */
function seedOrder(items: Line[], status: OrderStatus, paidAt: Date | null, createdAt?: Date, fulfillmentMethod?: 'DELIVERY' | 'PICKUP') {
  return createTestOrder({ userId, items, status, paidAt, createdAt: createdAt ?? paidAt ?? undefined, fulfillmentMethod });
}

/** 台北時間 → Date（`2026-12-01T23:59:59` 是台北的 12-01 23:59:59） */
const taipei = (local: string) => new Date(`${local}+08:00`);
const range = (from: string, to: string) => salesReport({ from, to });

describe('R7 營業額', () => {
  it('AC-23 區間 12-01～12-01：12-01 23:59:59 付款 980、12-02 00:00:00 付款 500、12-01 付款後被管理員取消的 450、12-01 下單沒付款的 300 → 營業額 980；已付款後取消 1 張 450 元', async () => {
    const { variantId } = await seedProduct('耶加雪菲');
    await seedOrder([{ variantId, quantity: 2, unitPrice: 450 }], 'PAID', taipei('2026-12-01T23:59:59')); // 900 + 80
    await seedOrder([{ variantId, quantity: 1, unitPrice: 420 }], 'PAID', taipei('2026-12-02T00:00:00')); // 420 + 80
    const c = await seedOrder([{ variantId, quantity: 1, unitPrice: 370 }], 'PAID', taipei('2026-12-01T10:00:00')); // 370 + 80
    await cancelByAdmin({ orderNo: c.orderNo, reason: '缺貨' });
    await seedOrder([{ variantId, quantity: 1, unitPrice: 220 }], 'PENDING_PAYMENT', null, taipei('2026-12-01T12:00:00')); // 220 + 80

    const r = await range('2026-12-01', '2026-12-01');

    expect([r.from, r.to, r.revenue, r.orderCount]).toEqual(['2026-12-01', '2026-12-01', 980, 1]);
    expect(r.cancelledAfterPaid).toEqual({ count: 1, amount: 450 });
    expect(r.daily).toEqual([{ date: '2026-12-01', revenue: 980 }]);
  });

  it('AC-06 營業額 = 付款時間在同區間的 PAID／SHIPPED／COMPLETED 訂單 total_amount 加總（含運費）；已取消、待付款、區間外的不算', async () => {
    const { variantId } = await seedProduct('耶加雪菲');
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'PAID', taipei('2026-12-03T09:00:00')); // 530
    await seedOrder([{ variantId, quantity: 3, unitPrice: 450 }], 'SHIPPED', taipei('2026-12-04T09:00:00')); // 1350（免運）
    await seedOrder([{ variantId, quantity: 2, unitPrice: 300 }], 'COMPLETED', taipei('2026-12-05T23:00:00')); // 680
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'CANCELLED', taipei('2026-12-04T10:00:00')); // 已付款後取消
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'PENDING_PAYMENT', null, taipei('2026-12-04T10:00:00'));
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'PAID', taipei('2026-12-06T00:00:00')); // 區間外
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'COMPLETED', taipei('2026-12-02T23:59:59')); // 區間外

    const r = await range('2026-12-03', '2026-12-05');

    const expected = await prisma.order.aggregate({
      _sum: { totalAmount: true },
      where: { status: { in: ['PAID', 'SHIPPED', 'COMPLETED'] }, paidAt: { gte: taipei('2026-12-03T00:00:00'), lt: taipei('2026-12-06T00:00:00') } },
    });
    expect(r.revenue).toBe(expected._sum.totalAmount);
    expect([r.revenue, r.orderCount]).toEqual([530 + 1350 + 680, 3]);
    expect(r.cancelledAfterPaid).toEqual({ count: 1, amount: 530 });
  });

  it('R7 每日營業額依台北的付款日分組（UTC 16:00 是台北的隔天 00:00），日期由舊到新', async () => {
    const { variantId } = await seedProduct('耶加雪菲');
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'PAID', new Date('2026-12-01T15:59:59Z')); // 台北 12-01，530
    await seedOrder([{ variantId, quantity: 1, unitPrice: 420 }], 'SHIPPED', new Date('2026-12-01T16:00:00Z')); // 台北 12-02，500
    await seedOrder([{ variantId, quantity: 3, unitPrice: 450 }], 'COMPLETED', new Date('2026-12-02T03:00:00Z')); // 台北 12-02，1350

    const r = await range('2026-12-01', '2026-12-03');

    expect(r.daily).toEqual([
      { date: '2026-12-01', revenue: 530 },
      { date: '2026-12-02', revenue: 1850 },
    ]);
    expect(r.revenue).toBe(2380);
  });

  it('R7 區間裡沒有訂單 → 都是 0、空的清單', async () => {
    expect(await range('2026-12-01', '2026-12-31')).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
      revenue: 0,
      orderCount: 0,
      daily: [],
      categories: [],
      topProducts: [],
      cancelledAfterPaid: { count: 0, amount: 0 },
    });
  });

  it('AC-37 沒給區間 → 今天往前 30 天（含今天）：第 30 天前的 00:00 算、再前一秒不算', async () => {
    const now = new Date('2026-12-15T02:00:00Z'); // 台北 12-15 10:00
    const { variantId } = await seedProduct('耶加雪菲');
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'PAID', taipei('2026-11-16T00:00:00')); // 530，算
    await seedOrder([{ variantId, quantity: 1, unitPrice: 420 }], 'PAID', taipei('2026-11-15T23:59:59')); // 500，不算
    await seedOrder([{ variantId, quantity: 3, unitPrice: 450 }], 'PAID', taipei('2026-12-15T09:00:00')); // 1350，算

    const r = await salesReport(reportRange(now).parse({}));

    expect([r.from, r.to]).toEqual(['2026-11-16', '2026-12-15']);
    expect(r.revenue).toBe(530 + 1350);
  });
});

describe('R7 分類銷售額', () => {
  it('AC-24 區間內只有一張訂單：「咖啡豆」規格 450 × 2、運費 80 → 咖啡豆分類 900；營業額 980', async () => {
    const { variantId } = await seedProduct('耶加雪菲', 450);
    await seedOrder([{ variantId, quantity: 2 }], 'PAID', taipei('2026-12-01T10:00:00'));

    const r = await range('2026-12-01', '2026-12-01');

    expect(r.categories).toEqual([{ categoryId, categoryName: '咖啡豆', amount: 900 }]);
    expect(r.revenue).toBe(980);
  });

  it('R7 一張訂單有兩個分類的商品 → 各自加總；已取消、待付款的不算', async () => {
    const gear = await createCategory('器材');
    const bean = await seedProduct('耶加雪菲', 450);
    const kettle = await seedProduct('手沖壺', 800, gear.id);
    await seedOrder(
      [
        { variantId: bean.variantId, quantity: 1 },
        { variantId: kettle.variantId, quantity: 1 },
      ],
      'SHIPPED',
      taipei('2026-12-01T10:00:00'),
    ); // 1250（免運）
    await seedOrder([{ variantId: kettle.variantId, quantity: 5 }], 'CANCELLED', taipei('2026-12-01T11:00:00'));
    await seedOrder([{ variantId: bean.variantId, quantity: 5 }], 'PENDING_PAYMENT', null, taipei('2026-12-01T11:00:00'));

    const r = await range('2026-12-01', '2026-12-01');

    expect(r.categories).toEqual(
      expect.arrayContaining([
        { categoryId, categoryName: '咖啡豆', amount: 450 },
        { categoryId: gear.id, categoryName: '器材', amount: 800 },
      ]),
    );
    expect(r.categories).toHaveLength(2);
    expect(r.revenue).toBe(1250);
  });

  it('R7 商品改分類後，報表用新的分類（目前的分類）', async () => {
    const gear = await createCategory('器材');
    const { productId, variantId } = await seedProduct('耶加雪菲', 450);
    await seedOrder([{ variantId, quantity: 2 }], 'PAID', taipei('2026-12-01T10:00:00'));
    await prisma.product.update({ where: { id: productId }, data: { categoryId: gear.id } });

    expect((await range('2026-12-01', '2026-12-01')).categories).toEqual([{ categoryId: gear.id, categoryName: '器材', amount: 900 }]);
  });
});

describe('R7 商品排行', () => {
  it('R7 依件數排、件數一樣比金額、再一樣依商品編號小的在前；只取前 10 名；名稱用目前的名稱', async () => {
    // [名稱, 件數, 單價]；建立的順序 = 商品編號由小到大
    const spec: [string, number, number][] = [
      ['P01', 1, 100],
      ['P02', 5, 100], // 分兩張訂單：2 + 3
      ['P03', 5, 200],
      ['P04', 4, 100],
      ['P05', 4, 100],
      ['P06', 3, 100],
      ['P07', 3, 300],
      ['P08', 2, 100],
      ['P09', 2, 100],
      ['P10', 2, 100],
      ['P11', 1, 500],
      ['P12', 1, 100],
    ];
    const ids = new Map<string, { productId: number; variantId: number }>();
    for (const [name, qty, price] of spec) {
      const p = await seedProduct(name, price);
      ids.set(name, p);
      const paidAt = taipei('2026-12-01T10:00:00');
      if (name === 'P02') {
        await seedOrder([{ variantId: p.variantId, quantity: 2 }], 'PAID', paidAt);
        await seedOrder([{ variantId: p.variantId, quantity: 3 }], 'COMPLETED', paidAt);
      } else {
        await seedOrder([{ variantId: p.variantId, quantity: qty }], 'SHIPPED', paidAt);
      }
    }
    // 不算的：已付款後取消、待付款、區間外
    await seedOrder([{ variantId: ids.get('P12')!.variantId, quantity: 9 }], 'CANCELLED', taipei('2026-12-01T11:00:00'));
    await seedOrder([{ variantId: ids.get('P01')!.variantId, quantity: 9 }], 'PENDING_PAYMENT', null, taipei('2026-12-01T11:00:00'));
    await seedOrder([{ variantId: ids.get('P12')!.variantId, quantity: 9 }], 'PAID', taipei('2026-12-02T10:00:00'));
    // 商品改名：排行用目前的名稱
    await prisma.product.update({ where: { id: ids.get('P03')!.productId }, data: { name: 'P03 新包裝' } });

    const r = await range('2026-12-01', '2026-12-01');

    expect(r.topProducts.map((p) => [p.productName, p.quantity, p.amount])).toEqual([
      ['P03 新包裝', 5, 1000],
      ['P02', 5, 500],
      ['P04', 4, 400],
      ['P05', 4, 400],
      ['P07', 3, 900],
      ['P06', 3, 300],
      ['P08', 2, 200],
      ['P09', 2, 200],
      ['P10', 2, 200],
      ['P11', 1, 500],
    ]);
    expect(r.topProducts[0].productId).toBe(ids.get('P03')!.productId);
  });
});

describe('R8 營運摘要', () => {
  const now = new Date('2026-12-15T02:00:00Z'); // 台北 12-15 10:00

  it('AC-25 今天付款 980、500（PAID）；昨天付款 1 張 PAID；今天下單還沒付款 1 張 → 今日營業額 1480、今日訂單數 2、待出貨 3', async () => {
    const { variantId } = await seedProduct('耶加雪菲');
    await seedOrder([{ variantId, quantity: 2, unitPrice: 450 }], 'PAID', taipei('2026-12-15T09:00:00')); // 980
    await seedOrder([{ variantId, quantity: 1, unitPrice: 420 }], 'PAID', taipei('2026-12-15T00:00:00')); // 500
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'PAID', taipei('2026-12-14T12:00:00')); // 昨天
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'PENDING_PAYMENT', null, taipei('2026-12-15T09:30:00'));

    const d = await dashboard(now);

    expect([d.today, d.todayRevenue, d.todayOrderCount, d.pendingShipment]).toEqual(['2026-12-15', 1480, 2, 3]);
  });

  it('R8 今日營業額含今天付款、已出貨或已完成的；已付款後取消的不算；待出貨只算目前 PAID 的', async () => {
    const { variantId } = await seedProduct('耶加雪菲');
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'SHIPPED', taipei('2026-12-15T08:00:00')); // 530
    await seedOrder([{ variantId, quantity: 1, unitPrice: 420 }], 'COMPLETED', taipei('2026-12-15T08:30:00')); // 500
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'CANCELLED', taipei('2026-12-15T09:00:00'));
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'PAID', taipei('2026-12-10T09:00:00')); // 待出貨

    const d = await dashboard(now);

    expect([d.todayRevenue, d.todayOrderCount, d.pendingShipment]).toEqual([1030, 2, 1]);
  });

  it('R8 近 7 天營業額 = 今天和前 6 天（12-09 00:00 算、12-08 23:59:59 不算）', async () => {
    const { variantId } = await seedProduct('耶加雪菲');
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'PAID', taipei('2026-12-09T00:00:00')); // 530，算
    await seedOrder([{ variantId, quantity: 1, unitPrice: 420 }], 'PAID', taipei('2026-12-08T23:59:59')); // 500，不算
    await seedOrder([{ variantId, quantity: 3, unitPrice: 450 }], 'COMPLETED', taipei('2026-12-15T09:00:00')); // 1350，算

    expect((await dashboard(now)).last7DaysRevenue).toBe(530 + 1350);
  });

  it('R8 近 30 天熱銷 Top 5：依件數（今天和前 29 天；30 天前的不算）', async () => {
    const counts: [string, number][] = [
      ['A', 2],
      ['B', 6],
      ['C', 1],
      ['D', 5],
      ['E', 3],
      ['F', 4],
    ];
    for (const [name, qty] of counts) {
      const { variantId } = await seedProduct(name, 100);
      await seedOrder([{ variantId, quantity: qty }], 'PAID', taipei('2026-11-16T00:00:00'));
    }
    const old = await seedProduct('很久以前', 100);
    await seedOrder([{ variantId: old.variantId, quantity: 100 }], 'COMPLETED', taipei('2026-11-15T23:59:59'));

    expect((await dashboard(now)).top5.map((p) => [p.productName, p.quantity])).toEqual([
      ['B', 6],
      ['D', 5],
      ['F', 4],
      ['E', 3],
      ['A', 2],
    ]);
  });
});

// 006 T23（規格 v3.0 R7、R8；AC-44、AC-48、AC-49）：報表與摘要不改程式，宅配、自取不分開統計。
// 這幾個測試預期會直接綠燈，用暫時改壞程式確認它們抓得到（見 tasks 驗收紀錄）。
describe('R7、R8 v3.0 到店自取', () => {
  it('AC-48 宅配「咖啡豆」450 × 2（付款 980）、自取「咖啡豆」450 × 2（付款 900）→ 營業額 1880、咖啡豆 1800', async () => {
    const { variantId } = await seedProduct('耶加雪菲');
    await seedOrder([{ variantId, quantity: 2, unitPrice: 450 }], 'PAID', taipei('2026-12-20T10:00:00'));
    await seedOrder([{ variantId, quantity: 2, unitPrice: 450 }], 'PAID', taipei('2026-12-20T11:00:00'), undefined, 'PICKUP');

    const r = await range('2026-12-20', '2026-12-20');

    expect([r.revenue, r.orderCount]).toEqual([1880, 2]);
    expect(r.categories).toEqual([{ categoryId, categoryName: '咖啡豆', amount: 1800 }]);
  });

  it('AC-49 目前 PAID 的只有宅配 1 張、自取 1 張 → 待出貨 2', async () => {
    const { variantId } = await seedProduct('耶加雪菲');
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'PAID', taipei('2026-12-10T09:00:00'));
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'PAID', taipei('2026-12-10T09:30:00'), undefined, 'PICKUP');
    await seedOrder([{ variantId, quantity: 1, unitPrice: 450 }], 'SHIPPED', taipei('2026-12-10T10:00:00'), undefined, 'PICKUP');

    expect((await dashboard(new Date('2026-12-15T02:00:00Z'))).pendingShipment).toBe(2);
  });

  it('AC-44 取消可取貨（SHIPPED）的自取訂單 → 算進「已付款後取消」、不算營業額', async () => {
    const { variantId } = await seedProduct('耶加雪菲');
    await seedOrder([{ variantId, quantity: 2, unitPrice: 450 }], 'PAID', taipei('2026-12-20T09:00:00')); // 980
    const p = await seedOrder([{ variantId, quantity: 2, unitPrice: 450 }], 'SHIPPED', taipei('2026-12-20T10:00:00'), undefined, 'PICKUP'); // 900
    await cancelByAdmin({ orderNo: p.orderNo, reason: '超過 7 天未取' });

    const r = await range('2026-12-20', '2026-12-20');

    expect([r.revenue, r.orderCount]).toEqual([980, 1]);
    expect(r.cancelledAfterPaid).toEqual({ count: 1, amount: 900 });
  });
});


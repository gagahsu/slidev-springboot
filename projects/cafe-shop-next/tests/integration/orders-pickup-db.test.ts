// 004 v2.0 到店自取：資料表的取貨方式欄位與 CHECK（AC-30 的資料面、ADR-003；plan §8.2）。
// 用 SQL 直接寫 orders，模擬「舊程式不帶 fulfillment_method」與「繞過程式直接寫資料庫」。
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';

beforeEach(async () => {
  await resetDb();
});

describe('orders.fulfillment_method 與 orders_pickup_address_check', () => {
  it('AC-30 INSERT 不指定 fulfillment_method 的訂單（舊程式、舊資料）→ 讀出來是 DELIVERY', async () => {
    const user = await createUser();
    await prisma.$executeRaw`
      INSERT INTO "orders" ("order_no", "user_id", "items_amount", "shipping_fee", "total_amount",
        "receiver_name", "receiver_phone", "receiver_address", "updated_at")
      VALUES ('CS261214000001', ${user.id}, 900, 80, 980, '王小明', '0912345678', '台北市中正區忠孝西路一段 1 號', now())`;

    const rows = await prisma.$queryRaw<{ fulfillment_method: string }[]>`
      SELECT "fulfillment_method"::text AS "fulfillment_method" FROM "orders" WHERE "order_no" = 'CS261214000001'`;
    expect(rows).toEqual([{ fulfillment_method: 'DELIVERY' }]);
  });

  it('ADR-003 宅配、地址 \'\' → 違反 orders_pickup_address_check，沒有存進去', async () => {
    const user = await createUser();
    await expect(
      prisma.$executeRaw`
        INSERT INTO "orders" ("order_no", "user_id", "items_amount", "shipping_fee", "total_amount",
          "receiver_name", "receiver_phone", "receiver_address", "fulfillment_method", "updated_at")
        VALUES ('CS261214000002', ${user.id}, 900, 80, 980, '王小明', '0912345678', '', 'DELIVERY', now())`,
    ).rejects.toThrow(/orders_pickup_address_check/);
    expect(await prisma.order.count()).toBe(0);
  });

  it('ADR-003 不指定取貨方式（預設宅配）、地址 \'\' → 也違反 orders_pickup_address_check', async () => {
    const user = await createUser();
    await expect(
      prisma.$executeRaw`
        INSERT INTO "orders" ("order_no", "user_id", "items_amount", "shipping_fee", "total_amount",
          "receiver_name", "receiver_phone", "receiver_address", "updated_at")
        VALUES ('CS261214000003', ${user.id}, 900, 80, 980, '王小明', '0912345678', '', now())`,
    ).rejects.toThrow(/orders_pickup_address_check/);
    expect(await prisma.order.count()).toBe(0);
  });

  it('ADR-003 自取、地址 \'\' → 可以存', async () => {
    const user = await createUser();
    await prisma.$executeRaw`
      INSERT INTO "orders" ("order_no", "user_id", "items_amount", "shipping_fee", "total_amount",
        "receiver_name", "receiver_phone", "receiver_address", "fulfillment_method", "updated_at")
      VALUES ('CS261214000004', ${user.id}, 900, 0, 900, '王小明', '0912345678', '', 'PICKUP', now())`;

    const rows = await prisma.$queryRaw<{ fulfillment_method: string; receiver_address: string }[]>`
      SELECT "fulfillment_method"::text AS "fulfillment_method", "receiver_address"
      FROM "orders" WHERE "order_no" = 'CS261214000004'`;
    expect(rows).toEqual([{ fulfillment_method: 'PICKUP', receiver_address: '' }]);
  });
});

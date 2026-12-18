// 006 T9 會員列表（唯讀；規格 R10；AC-36；plan §2 admin-users、constitution §2）。
// 回傳的資料只有明確選的欄位：不能有 passwordHash（也不能有 role 以外的其他欄位混進來）。
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import { createCartProduct } from './helpers/cart-fixtures';
import { createTestOrder } from './helpers/order-fixtures';

import { listUsers } from '@/lib/services/admin-users';
import { parseAdminUserListQuery } from '@/lib/validation/admin';

const page = (q: Record<string, string> = {}) => listUsers(parseAdminUserListQuery(q));

beforeEach(async () => {
  await resetDb();
});

describe('AC-36 會員列表', () => {
  it('AC-36 每一筆有姓名、Email、手機、註冊時間（台北）、訂單數；Object.keys 沒有 passwordHash', async () => {
    const u = await createUser({ email: 'amy@cafe.test', name: '王小美', phone: '0912345678' });
    await prisma.user.update({ where: { id: u.id }, data: { createdAt: new Date('2026-12-01T07:30:00Z') } });

    const { content } = await page();

    expect(content).toEqual([
      { id: u.id, name: '王小美', email: 'amy@cafe.test', phone: '0912345678', createdAt: '2026-12-01T15:30:00', orderCount: 0 },
    ]);
    for (const row of content) {
      expect(Object.keys(row)).not.toContain('passwordHash');
      expect(Object.keys(row).sort()).toEqual(['createdAt', 'email', 'id', 'name', 'orderCount', 'phone']);
    }
    expect(JSON.stringify(content)).not.toMatch(/\$2[aby]\$/); // bcrypt 的雜湊不在回傳的資料裡
  });

  it('AC-36（v2.1）只列 USER，不列管理員帳號；總筆數也不算管理員；搜尋管理員的 Email 找不到', async () => {
    await createUser({ email: 'boss@cafe.test', name: '店長', role: 'ADMIN' });
    await createUser({ email: 'amy@cafe.test', name: '王小美' });
    await createUser({ email: 'ben@cafe.test', name: '陳大文' });

    const all = await page();
    expect(all.content.map((r) => r.email).sort()).toEqual(['amy@cafe.test', 'ben@cafe.test']);
    expect([all.totalElements, all.totalPages]).toEqual([2, 1]);
    expect((await page({ q: 'boss' })).content).toEqual([]);
    expect((await page({ q: '店長' })).totalElements).toBe(0);
  });

  it('AC-36 訂單數算全部狀態的訂單；沒有訂單的是 0', async () => {
    const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
    const buyer = await createUser({ name: '買很多' });
    const none = await createUser({ name: '沒買過' });
    for (const status of ['PENDING_PAYMENT', 'PAID', 'SHIPPED', 'COMPLETED', 'CANCELLED'] as const) {
      await createTestOrder({ userId: buyer.id, items: [{ variantId: variants[0].id, quantity: 1 }], status });
    }

    const byName = new Map((await page()).content.map((r) => [r.name, r.orderCount]));
    expect([byName.get('買很多'), byName.get('沒買過')]).toEqual([5, 0]);
    expect(none.id).toBeGreaterThan(0);
  });

  it('R10 新註冊的在前、每頁 20 筆：25 位 → 第一頁 20 位、第二頁 5 位', async () => {
    const base = Date.parse('2026-12-01T00:00:00Z');
    for (let i = 1; i <= 25; i++) {
      const u = await createUser({ email: `m${String(i).padStart(2, '0')}@cafe.test` });
      await prisma.user.update({ where: { id: u.id }, data: { createdAt: new Date(base + i * 60_000) } });
    }

    const first = await page();
    expect([first.content.length, first.page, first.size, first.totalElements, first.totalPages]).toEqual([20, 0, 20, 25, 2]);
    expect(first.content[0].email).toBe('m25@cafe.test');
    expect(first.content[19].email).toBe('m06@cafe.test');

    const second = await page({ page: '1' });
    expect(second.content.map((r) => r.email)).toEqual(['m05@cafe.test', 'm04@cafe.test', 'm03@cafe.test', 'm02@cafe.test', 'm01@cafe.test']);
  });

  it('AC-36 搜尋 Email 的一段（大小寫不分）；搜尋姓名的一段', async () => {
    await createUser({ email: 'amy.wang@cafe.test', name: '王小美' });
    await createUser({ email: 'bob@example.com', name: '陳大文' });
    await createUser({ email: 'carol@cafe.test', name: '林小芸' });

    expect((await page({ q: 'WANG@' })).content.map((r) => r.email)).toEqual(['amy.wang@cafe.test']);
    expect((await page({ q: 'example' })).content.map((r) => r.email)).toEqual(['bob@example.com']);
    expect((await page({ q: '小' })).content.map((r) => r.name).sort()).toEqual(['林小芸', '王小美']);
    expect((await page({ q: '%' })).content).toEqual([]);
  });

  it('R10 網址參數給錯不報錯：頁碼不是整數 → 第一頁；只有空白的搜尋 → 不篩選', () => {
    expect(parseAdminUserListQuery({ page: 'x', q: '  ' })).toEqual({ page: 0 });
    expect(parseAdminUserListQuery(new URLSearchParams('page=1&q=amy'))).toEqual({ page: 1, q: 'amy' });
  });
});

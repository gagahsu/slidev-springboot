// 下單的並行（004 AC-05、AC-06；plan §3.1、§4）：條件式扣庫存不超賣、依 variantId 排序不死結、購物車鎖擋重複送出。
// 直接呼叫 route 的 POST，用 Promise.all 同時送；只跑一次時兩個請求常常剛好錯開，所以兩人搶的情境重複幾輪。
// 預期訊息直接寫規格的值，不引用常數。
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/orders/route';
import { expectContract } from '../helpers/contract';
import { prisma, resetDb } from './helpers/db';
import { bearer } from './helpers/auth-fixtures';
import { cartRows, createCartItem, createCartProduct, createCartUser } from './helpers/cart-fixtures';
import { orderCount, stockOf } from './helpers/order-fixtures';

const PATH = '/api/orders';
const RECEIVER = {
  receiverName: '王小明',
  receiverPhone: '0912345678',
  receiverAddress: '台北市中正區忠孝西路一段 1 號',
  note: null,
};

type User = Awaited<ReturnType<typeof createCartUser>>;
type Result = { status: number; message: string };

async function send(user: User): Promise<Result> {
  const authorization = await bearer(user);
  const res = await POST(
    new NextRequest(`http://localhost:3000${PATH}`, {
      method: 'POST',
      headers: { authorization, 'content-type': 'application/json' },
      body: JSON.stringify(RECEIVER),
    }),
  );
  const json = await expectContract<{ message: string }>(res, 'post', PATH, res.status);
  return { status: res.status, message: json.message };
}

function statuses(results: Result[]): number[] {
  return results.map((r) => r.status).sort();
}

beforeEach(async () => {
  await resetDb();
});

describe('前提：連線池夠大（plan §4）', () => {
  // 連線池比並行數小的話，請求會排隊、測不到真正的同時。
  // 同時開 10 個交易，每個拿到連線後等全部到齊才結束；連線池不夠的話第 10 個拿不到連線，maxWait 到了就失敗。
  it('連線池能同時給出 10 條不同的連線', async () => {
    const N = 10;
    let arrived = 0;
    let release!: () => void;
    const allArrived = new Promise<void>((r) => (release = r));
    const pids = await Promise.all(
      Array.from({ length: N }, () =>
        prisma.$transaction(
          async (tx) => {
            const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
            if (++arrived === N) release();
            await allArrived;
            return pid;
          },
          { maxWait: 5000, timeout: 10000 },
        ),
      ),
    );
    expect(new Set(pids).size).toBe(N);
  });
});

describe('AC-05 同時買最後幾件不超賣', () => {
  it('AC-05 兩位會員同時買庫存 1 → 一個 200、一個 409 庫存不足，庫存 0、只有一張訂單', async () => {
    for (let round = 0; round < 5; round++) {
      await resetDb();
      const [a, b] = [await createCartUser(), await createCartUser()];
      const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 1 }] });
      await createCartItem({ userId: a.id, variantId: variants[0].id, quantity: 1 });
      await createCartItem({ userId: b.id, variantId: variants[0].id, quantity: 1 });

      const results = await Promise.all([send(a), send(b)]);

      expect(statuses(results)).toEqual([200, 409]);
      expect(results.find((r) => r.status === 409)?.message).toBe('耶加雪菲 半磅 庫存不足');
      expect(await stockOf(variants[0].id)).toBe(0);
      expect(await orderCount()).toBe(1);
      // 沒買到的人購物車不變
      const loser = results[0].status === 409 ? a : b;
      expect(await cartRows(loser.id)).toEqual([{ variantId: variants[0].id, quantity: 1 }]);
    }
  });

  it('AC-05 10 位會員同時搶庫存 3 → 剛好 3 張訂單、7 個 409，庫存 0', async () => {
    const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 3 }] });
    const users: User[] = [];
    for (let i = 0; i < 10; i++) {
      const u = await createCartUser();
      await createCartItem({ userId: u.id, variantId: variants[0].id, quantity: 1 });
      users.push(u);
    }

    const results = await Promise.all(users.map((u) => send(u)));

    expect(results.filter((r) => r.status === 200)).toHaveLength(3);
    expect(results.filter((r) => r.status === 409)).toHaveLength(7);
    expect(results.filter((r) => r.status === 409).every((r) => r.message === '耶加雪菲 半磅 庫存不足')).toBe(true);
    expect(await stockOf(variants[0].id)).toBe(0);
    expect(await orderCount()).toBe(3);
  });

  it('AC-05 A 買（甲、乙）、B 買（乙、甲）同時下單 → 兩個都 200，不死結', async () => {
    for (let round = 0; round < 5; round++) {
      await resetDb();
      const [a, b] = [await createCartUser(), await createCartUser()];
      const { variants } = await createCartProduct({
        variants: [
          { name: '甲', price: 450, stock: 10 },
          { name: '乙', price: 300, stock: 10 },
        ],
      });
      const [甲, 乙] = variants;
      // 購物車順序不同：A 先放甲、B 先放乙
      const t0 = new Date('2026-12-15T02:00:00Z');
      const t1 = new Date('2026-12-15T02:01:00Z');
      await createCartItem({ userId: a.id, variantId: 甲.id, quantity: 1, createdAt: t0 });
      await createCartItem({ userId: a.id, variantId: 乙.id, quantity: 1, createdAt: t1 });
      await createCartItem({ userId: b.id, variantId: 乙.id, quantity: 1, createdAt: t0 });
      await createCartItem({ userId: b.id, variantId: 甲.id, quantity: 1, createdAt: t1 });

      const results = await Promise.all([send(a), send(b)]);

      expect(results.map((r) => r.status)).toEqual([200, 200]);
      expect(await stockOf(甲.id)).toBe(8);
      expect(await stockOf(乙.id)).toBe(8);
      expect(await orderCount()).toBe(2);
    }
  });
});

describe('AC-06 同一位會員重複送出', () => {
  it('AC-06 同一位會員同時送兩次 → 一個 200、一個 400 購物車是空的，只有一張訂單、庫存只扣一次', async () => {
    for (let round = 0; round < 5; round++) {
      await resetDb();
      const user = await createCartUser();
      const { variants } = await createCartProduct({ variants: [{ price: 450, stock: 10 }] });
      await createCartItem({ userId: user.id, variantId: variants[0].id, quantity: 2 });

      const results = await Promise.all([send(user), send(user)]);

      expect(statuses(results)).toEqual([200, 400]);
      expect(results.find((r) => r.status === 400)?.message).toBe('購物車是空的');
      expect(await orderCount(user.id)).toBe(1);
      expect(await stockOf(variants[0].id)).toBe(8);
      expect(await cartRows(user.id)).toEqual([]);
    }
  });
});

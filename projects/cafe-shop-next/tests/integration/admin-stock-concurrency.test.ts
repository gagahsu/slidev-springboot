// 006 T5 改庫存，不跟下單、取消、另一個管理員互相蓋掉（規格 R2b；AC-07、AC-13、AC-34；plan §3.2）。
// 管理員填「現在有幾包」，同時送出畫面上看到的數字 seenStock；只有目前的數字還是 seenStock 才改（條件式更新）。
// 並行的測試用 Promise.all 同時跑，重複 20 次（每次重設資料）：只跑一次時兩邊常常剛好錯開。
// 每一輪讓管理員晚 0～19 毫秒才送出，有幾輪會是「下單先扣」、有幾輪是「管理員先改」，兩種順序都會碰到；
// 不管哪一種，都不能出現「庫存 10」（管理員的 20 被蓋掉）或「庫存 20」（客人買走的 3 包被蓋掉）。
// cookies() 照 001 的做法模擬；next/cache 用 vi.mock 換掉。預期訊息直接寫規格的字串，不引用常數。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signToken } from '@/lib/auth/token';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import { createCartItem, createCartProduct } from './helpers/cart-fixtures';
import { createTestOrder, stockOf } from './helpers/order-fixtures';

let sessionCookie: string | undefined;

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'session' && sessionCookie ? { name, value: sessionCookie } : undefined),
  }),
}));
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: async () => {},
}));
vi.mock('next/cache', () => ({ refresh: () => {}, updateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));

import { setVariantStockAction } from '@/app/admin/_actions/products';
import { setVariantStock, updateProduct } from '@/lib/services/admin-products';
import { createOrder, expireOverdueOrders } from '@/lib/services/orders';
import { BizError } from '@/lib/http';
import { setVariantStockInput, updateProductInput } from '@/lib/validation/admin';

const FORBIDDEN = { code: 403, message: '沒有權限', data: null };
const stockChanged = (n: number) => `庫存已經變動（目前 ${n} 包），請重新整理後再改`;
const RECEIVER = { receiverName: '王小明', receiverPhone: '0912345678', receiverAddress: '台北市中正區忠孝西路一段 1 號', note: null };
const ROUNDS = 20;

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

/** 表單 → action 用的同一個 schema → service */
function setStock(productId: number, variantId: number, seenStock: number, newStock: number) {
  return setVariantStock(
    setVariantStockInput.parse({ productId: String(productId), variantId: String(variantId), seenStock: String(seenStock), newStock: String(newStock) }),
  );
}

function stockForm(f: Record<string, string | number>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(f)) fd.append(k, String(v));
  return fd;
}

/** 一個規格（庫存 stock）的商品 */
async function seedVariant(stock: number) {
  const { product, variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock }] });
  return { productId: product.id, variantId: variants[0].id };
}

beforeEach(async () => {
  await resetDb();
  sessionCookie = undefined;
});

describe('前提：連線池夠大（plan §4）', () => {
  // 連線池比並行數小的話會排隊、測不到真正的同時。同時開 4 個交易，等全部拿到連線才結束。
  it('連線池能同時給出至少 4 條不同的連線', async () => {
    const N = 4;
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

describe('AC-13 改庫存跟客人下單同時', () => {
  it(`AC-13 庫存 10，管理員看到 10 改成 20、客人同時買 3，重複 ${ROUNDS} 次：只能是「17、下單成功」或「7、下單成功、管理員 409」`, async () => {
    const seen: string[] = [];
    for (let round = 0; round < ROUNDS; round++) {
      await resetDb();
      const { productId, variantId } = await seedVariant(10);
      const customer = await createUser();
      await createCartItem({ userId: customer.id, variantId, quantity: 3 });

      const [order, admin] = await Promise.all([
        outcome(createOrder(customer.id, RECEIVER)),
        (async () => {
          await sleep(round); // 0～19 毫秒：有幾輪下單先扣、有幾輪管理員先改
          return outcome(setStock(productId, variantId, 10, 20));
        })(),
      ]);
      const stock = await stockOf(variantId);

      expect(order, `第 ${round + 1} 輪：下單`).toBe('ok');
      expect(stock, `第 ${round + 1} 輪：庫存不能是 10 或 20`).not.toBe(10);
      expect(stock, `第 ${round + 1} 輪：庫存不能是 10 或 20`).not.toBe(20);
      if (admin === 'ok') {
        expect(stock, `第 ${round + 1} 輪：管理員先改成 20，客人再買 3`).toBe(17);
      } else {
        expect(admin, `第 ${round + 1} 輪：客人先買 3，管理員看到的 10 已經不是目前的數字`).toEqual({ status: 409, message: stockChanged(7) });
        expect(stock).toBe(7);
      }
      seen.push(admin === 'ok' ? '17' : '7+409');
    }
    // 兩種順序各出現幾次（只給人看，不斷言：時間的先後由資料庫和事件迴圈決定）
    console.info(`AC-13 ${ROUNDS} 輪的結果：17 ×${seen.filter((s) => s === '17').length}、7+409 ×${seen.filter((s) => s !== '17').length}`);
  });
});

describe('R2b 其他同時發生的情況', () => {
  it(`R2b 兩個管理員同時改同一個規格（都看到 10），重複 ${ROUNDS} 次 → 一個成功、一個 409，訊息裡是成功那一個寫的數字`, async () => {
    for (let round = 0; round < ROUNDS; round++) {
      await resetDb();
      const { productId, variantId } = await seedVariant(10);

      const results = await Promise.all([outcome(setStock(productId, variantId, 10, 15)), outcome(setStock(productId, variantId, 10, 30))]);
      const stock = await stockOf(variantId);

      expect(results.filter((r) => r === 'ok'), `第 ${round + 1} 輪`).toHaveLength(1);
      expect([15, 30]).toContain(stock);
      expect(results.filter((r) => r !== 'ok'), `第 ${round + 1} 輪`).toEqual([{ status: 409, message: stockChanged(stock) }]);
    }
  });

  it(`R2b 管理員改庫存跟逾時取消加回庫存同時，重複 ${ROUNDS} 次 → 加回的 2 包不會被蓋掉`, async () => {
    const now = new Date('2026-12-15T02:00:00Z');
    for (let round = 0; round < ROUNDS; round++) {
      await resetDb();
      const { productId, variantId } = await seedVariant(10);
      const customer = await createUser();
      // 31 分鐘前下單、還沒付款（下單時已經扣過，庫存現在是 10）
      await createTestOrder({ userId: customer.id, items: [{ variantId, quantity: 2 }], createdAt: new Date(now.getTime() - 31 * 60_000) });

      const [expired, admin] = await Promise.all([
        expireOverdueOrders(now, 10),
        (async () => {
          await sleep(round % 10);
          return outcome(setStock(productId, variantId, 10, 20));
        })(),
      ]);
      const stock = await stockOf(variantId);

      expect(expired, `第 ${round + 1} 輪`).toEqual({ cancelled: 1 });
      if (admin === 'ok') {
        expect(stock, `第 ${round + 1} 輪：管理員先改成 20，再加回 2`).toBe(22);
      } else {
        expect(admin, `第 ${round + 1} 輪：先加回 2（變 12），管理員看到的 10 已經不是目前的數字`).toEqual({ status: 409, message: stockChanged(12) });
        expect(stock).toBe(12);
      }
    }
  });

  it('R2b 改商品（名稱、價格）跟改庫存同時 → 兩邊都成功，改商品不會把庫存寫回去', async () => {
    for (let round = 0; round < 5; round++) {
      await resetDb();
      const { productId, variantId } = await seedVariant(10);
      const v = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } });
      const category = await prisma.product.findUniqueOrThrow({ where: { id: productId }, select: { categoryId: true } });

      const [edit, stock] = await Promise.all([
        outcome(
          updateProduct(
            updateProductInput.parse({
              id: String(productId),
              name: '耶加雪菲 G1',
              categoryId: String(category.categoryId),
              variants: JSON.stringify([{ id: v.id, name: v.name, sku: v.sku, price: 480, stock: 10 }]),
            }),
          ),
        ),
        outcome(setStock(productId, variantId, 10, 25)),
      ]);

      expect([edit, stock]).toEqual(['ok', 'ok']);
      expect(await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId }, select: { price: true, stock: true } })).toEqual({ price: 480, stock: 25 });
    }
  });
});

describe('R2b 改庫存的結果與錯誤', () => {
  it('R2b seenStock 跟目前的一樣 → 改成新的數字，回傳這個規格', async () => {
    const { productId, variantId } = await seedVariant(10);

    expect(await setStock(productId, variantId, 10, 0)).toEqual({ id: variantId, name: '半磅', sku: expect.any(String), price: 450, stock: 0, sortOrder: 0 });
    expect(await stockOf(variantId)).toBe(0);
  });

  it('R2b seenStock 不對 → 409，訊息裡的 N 是目前的數字；庫存不變', async () => {
    const { productId, variantId } = await seedVariant(8);

    expect(await outcome(setStock(productId, variantId, 10, 20))).toEqual({ status: 409, message: stockChanged(8) });
    expect(await stockOf(variantId)).toBe(8);
  });

  it('R2b 已刪除的規格、別的商品的規格、不存在的規格 → 404 找不到這個商品', async () => {
    const { productId, variantId } = await seedVariant(10);
    const other = await seedVariant(5);
    const { product: withDeleted, variants } = await createCartProduct({ variants: [{ price: 100, stock: 3 }, { price: 200, stock: 4, deleted: true }] });
    const notFound = { status: 404, message: '找不到這個商品' };

    expect(await outcome(setStock(withDeleted.id, variants[1].id, 4, 9))).toEqual(notFound);
    expect(await outcome(setStock(productId, other.variantId, 5, 9))).toEqual(notFound);
    expect(await outcome(setStock(productId, 999, 0, 9))).toEqual(notFound);
    expect([await stockOf(variants[1].id), await stockOf(other.variantId), await stockOf(variantId)]).toEqual([4, 5, 10]);
  });

  it('AC-34 庫存 10,000 → 400 庫存要是 0 到 9,999 的整數；9,999 可以', async () => {
    const { productId, variantId } = await seedVariant(10);
    sessionCookie = await signToken(await createUser({ role: 'ADMIN' }));

    expect(await setVariantStockAction(null, stockForm({ productId, variantId, seenStock: 10, newStock: '10000' }))).toEqual({
      code: 400,
      message: '庫存要是 0 到 9,999 的整數',
      data: null,
    });
    expect(await stockOf(variantId)).toBe(10);

    const ok = await setVariantStockAction(null, stockForm({ productId, variantId, seenStock: 10, newStock: '9999' }));
    expect(ok?.code).toBe(200);
    expect(await stockOf(variantId)).toBe(9999);
  });

  it('R2b 隱藏欄位不對（seenStock 不是整數、沒給）→ 400 資料格式不正確', async () => {
    const { productId, variantId } = await seedVariant(10);
    sessionCookie = await signToken(await createUser({ role: 'ADMIN' }));
    const bad = { code: 400, message: '資料格式不正確', data: null };

    expect(await setVariantStockAction(null, stockForm({ productId, variantId, seenStock: '-1', newStock: 5 }))).toEqual(bad);
    expect(await setVariantStockAction(null, stockForm({ productId, variantId, newStock: 5 }))).toEqual(bad);
    expect(await stockOf(variantId)).toBe(10);
  });

  it('R2b 透過 action 409：回 { code: 409, message, data: null }', async () => {
    const { productId, variantId } = await seedVariant(7);
    sessionCookie = await signToken(await createUser({ role: 'ADMIN' }));

    expect(await setVariantStockAction(null, stockForm({ productId, variantId, seenStock: 10, newStock: 20 }))).toEqual({
      code: 409,
      message: stockChanged(7),
      data: null,
    });
  });
});

describe('AC-07 不是 ADMIN 呼叫改庫存的 action → 403 沒有權限，庫存不變', () => {
  it('AC-07 沒登入、USER → 403', async () => {
    const { productId, variantId } = await seedVariant(10);
    const form = () => stockForm({ productId, variantId, seenStock: 10, newStock: 20 });

    expect(await setVariantStockAction(null, form())).toEqual(FORBIDDEN);
    sessionCookie = await signToken(await createUser({ role: 'USER' }));
    expect(await setVariantStockAction(null, form())).toEqual(FORBIDDEN);
    expect(await stockOf(variantId)).toBe(10);
  });
});

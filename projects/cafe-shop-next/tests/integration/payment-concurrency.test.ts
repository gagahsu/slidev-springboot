// 付款的並行（005 AC-04、R4、R5；plan §3.3、§4.2、§4.3）：
// 同一筆通知同時送兩次只處理一次；成功通知、產生付款表單跟逾時取消同時發生時只有一邊改得到，庫存只加回一次。
// 兩種寫法：
//   - Promise.all 同時送，重複幾輪（只跑一次時兩個請求常常剛好錯開）。
//   - 「固定先後」：測試自己開一個交易做逾時取消、先不 commit，確認另一邊真的在等鎖，再 commit。
//     這樣每次都測得到「等鎖之後用最新的狀態重新判斷」，不靠運氣。
// 預期的回應、原因直接寫規格的值，不引用常數。
// 測試訂單由 createTestOrder 直接寫入（不扣庫存），所以「加回庫存」用建單前的庫存 + 數量來比。
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { POST as notifyRoute } from '@/app/api/payments/ecpay/notify/route';
import { BizError } from '@/lib/http';
import { cancelOrderTx, expireOverdueOrders } from '@/lib/services/orders';
import { createPayment } from '@/lib/services/payment';
import { signedNotify, toFormBody } from '../helpers/ecpay';
import { prisma, resetDb } from './helpers/db';
import { createCartProduct, createCartUser } from './helpers/cart-fixtures';
import { createTestOrder, findOrder, minutesAgo, stockOf } from './helpers/order-fixtures';

const SITE = 'http://localhost:3000';
const TRADE_NO = 'CS2612151430001234';
const STOCK = 10;
const QTY = 2;
const ROUNDS = 10;
/** R5 的 log（lib/services/payment.ts）：出現代表付款被改了第二次、或訂單已經不是待付款 */
const R5_WARN = '訂單不是待付款卻收到付款';

let warn: MockInstance<typeof console.warn>;

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

function r5Warnings(): number {
  return warn.mock.calls.filter((args) => String(args[0]).includes(R5_WARN)).length;
}

async function notify(amount: number): Promise<{ status: number; text: string }> {
  const res = await notifyRoute(
    new Request(`${SITE}/api/payments/ecpay/notify`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: toFormBody(signedNotify({ MerchantTradeNo: TRADE_NO, TradeAmt: String(amount) })),
    }),
  );
  return { status: res.status, text: await res.text() };
}

/** 一位會員、一個規格（庫存 STOCK）、一張待付款訂單（QTY 件）；withPayment → 加一筆 PENDING 的付款 */
async function setup({ createdAt, withPayment }: { createdAt?: Date; withPayment: boolean }) {
  await resetDb();
  const user = await createCartUser();
  const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: STOCK }] });
  const variantId = variants[0].id;
  const order = await createTestOrder({ userId: user.id, items: [{ variantId, quantity: QTY }], createdAt });
  if (withPayment) {
    await prisma.payment.create({ data: { orderId: order.id, merchantTradeNo: TRADE_NO, amount: order.totalAmount, status: 'PENDING' } });
  }
  warn.mockClear();
  return { user, variantId, order };
}

/**
 * 測試自己當「逾時取消」：開一個交易呼叫 cancelOrderTx（跟排程同一個函式），先不 commit。
 * 回傳 commit() 讓測試決定什麼時候放行，以及交易結束的 promise。
 */
async function holdTimeoutCancel(orderId: number, now: Date) {
  let ready!: () => void;
  let commit!: () => void;
  const cancelled = new Promise<void>((r) => (ready = r));
  const gate = new Promise<void>((r) => (commit = r));
  const done = prisma.$transaction(
    async (tx) => {
      const ok = await cancelOrderTx(tx, orderId, ['PENDING_PAYMENT'], '付款逾時，系統自動取消', now);
      ready();
      await gate;
      return ok;
    },
    { maxWait: 5000, timeout: 15000 },
  );
  await cancelled;
  return { commit, done };
}

/** 等到資料庫裡有一個連線在等列鎖（另一邊真的被擋住了）；other 先結束就不等了（沒擋住，讓斷言去抓） */
async function waitUntilBlocked(other: Promise<unknown>): Promise<void> {
  let settled = false;
  void other.then(
    () => (settled = true),
    () => (settled = true),
  );
  const deadline = Date.now() + 5000;
  while (!settled && Date.now() < deadline) {
    const [{ n }] = await prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (n > 0) return;
    await new Promise((r) => setTimeout(r, 20));
  }
}

describe('前提：連線池夠大', () => {
  // 這個檔案最多同時用 4 條連線（兩個交易 + 查 pg_stat_activity + 一般查詢）。
  // 同時開 4 個交易，每個拿到連線後等全部到齊才結束；連線池不夠的話 maxWait 到了就失敗。
  it('連線池能同時給出 4 條不同的連線', async () => {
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

describe('AC-04 同一筆成功通知同時送兩次', () => {
  it('AC-04 同時送兩次（Promise.all）→ 都 1|OK、付款 PAID、訂單 PAID，只處理一次（沒有第二次改付款）', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const { order } = await setup({ withPayment: true });

      const results = await Promise.all([notify(order.totalAmount), notify(order.totalAmount)]);

      expect(results).toEqual([
        { status: 200, text: '1|OK' },
        { status: 200, text: '1|OK' },
      ]);
      const payment = await prisma.payment.findUniqueOrThrow({ where: { merchantTradeNo: TRADE_NO } });
      expect(payment.status).toBe('PAID');
      const saved = await findOrder(order.orderNo);
      expect(saved!.status).toBe('PAID');
      expect(saved!.paidAt).toEqual(payment.paymentDate);
      // 第二個請求如果也改到付款，訂單已經是 PAID，會走 R5 的 log；只處理一次就不會有
      expect(r5Warnings()).toBe(0);
    }
  });
});

describe('R4、R5 成功通知和逾時取消同時', () => {
  it('R5 同時（Promise.all）→ 要嘛訂單 PAID、庫存不變；要嘛訂單 CANCELLED + 付款 PAID、庫存只加回一次', async () => {
    const seen = new Set<string>();
    for (let round = 0; round < ROUNDS; round++) {
      const now = new Date();
      const { order, variantId } = await setup({ createdAt: minutesAgo(31, now), withPayment: true });

      const [reply, expired] = await Promise.all([notify(order.totalAmount), expireOverdueOrders(now, 200)]);

      expect(reply).toEqual({ status: 200, text: '1|OK' });
      const payment = await prisma.payment.findUniqueOrThrow({ where: { merchantTradeNo: TRADE_NO } });
      expect(payment.status).toBe('PAID');
      const saved = (await findOrder(order.orderNo))!;
      if (saved.status === 'PAID') {
        // 通知先：排程看到的已經不是待付款
        expect(expired).toEqual({ cancelled: 0 });
        expect(saved.cancelReason).toBeNull();
        expect(await stockOf(variantId)).toBe(STOCK);
        expect(r5Warnings()).toBe(0);
      } else {
        // 排程先：付款照樣 PAID，訂單不自動復原，記 R5 的 log
        expect(saved.status).toBe('CANCELLED');
        expect(saved.cancelReason).toBe('付款逾時，系統自動取消');
        expect(saved.paidAt).toBeNull();
        expect(expired).toEqual({ cancelled: 1 });
        expect(await stockOf(variantId)).toBe(STOCK + QTY);
        expect(r5Warnings()).toBe(1);
      }
      seen.add(saved.status);
    }
    expect([...seen].every((s) => s === 'PAID' || s === 'CANCELLED')).toBe(true);
  });

  it('R5 固定先後：逾時取消改了訂單還沒 commit、通知等鎖 → commit 後通知看到已取消：付款 PAID、訂單 CANCELLED、庫存只加回一次', async () => {
    const now = new Date();
    const { order, variantId } = await setup({ createdAt: minutesAgo(31, now), withPayment: true });

    const { commit, done } = await holdTimeoutCancel(order.id, now);
    const pending = notify(order.totalAmount);
    await waitUntilBlocked(pending);
    commit();

    expect(await done).toBe(true);
    expect(await pending).toEqual({ status: 200, text: '1|OK' });
    const payment = await prisma.payment.findUniqueOrThrow({ where: { merchantTradeNo: TRADE_NO } });
    expect(payment.status).toBe('PAID');
    const saved = (await findOrder(order.orderNo))!;
    expect(saved.status).toBe('CANCELLED');
    expect(saved.paidAt).toBeNull();
    expect(await stockOf(variantId)).toBe(STOCK + QTY);
    expect(r5Warnings()).toBe(1);

    // 排程之後再跑一次：已經不是待付款，不會再加回
    expect(await expireOverdueOrders(now, 200)).toEqual({ cancelled: 0 });
    expect(await stockOf(variantId)).toBe(STOCK + QTY);
  });
});

describe('R4 產生付款表單和逾時取消同時', () => {
  it('R4 同時（Promise.all）→ 沒有付款；訂單 CANCELLED、庫存只加回一次；createPayment 409', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const now = new Date();
      const { user, order, variantId } = await setup({ createdAt: minutesAgo(31, now), withPayment: false });

      const [created, expired] = await Promise.allSettled([createPayment(user.id, order.orderNo, now), expireOverdueOrders(now, 200)]);

      // 排程先 → 已取消；createPayment 先 → 當場逾時取消。兩種都是 409，排程那邊只有一邊取消得到
      expect(created.status).toBe('rejected');
      const err = (created as PromiseRejectedResult).reason;
      expect(err).toBeInstanceOf(BizError);
      expect((err as BizError).status).toBe(409);
      expect(['這張訂單已取消，請重新下單', '已超過付款期限，訂單已取消，請重新下單']).toContain((err as BizError).message);
      expect(expired.status).toBe('fulfilled');
      expect(await prisma.payment.count()).toBe(0);
      const saved = (await findOrder(order.orderNo))!;
      expect(saved.status).toBe('CANCELLED');
      expect(saved.cancelReason).toBe('付款逾時，系統自動取消');
      expect(await stockOf(variantId)).toBe(STOCK + QTY);
    }
  });

  it('R4 固定先後：逾時取消改了訂單還沒 commit、產生付款表單等鎖 → commit 後 409 已取消，沒有新付款指向已取消的訂單', async () => {
    const now = new Date();
    // 產生付款表單那一刻還沒逾時（29 分鐘）；排程用的是 31 分鐘時的 now
    const { user, order, variantId } = await setup({ createdAt: minutesAgo(29, now), withPayment: false });
    const later = new Date(now.getTime() + 2 * 60_000);

    const { commit, done } = await holdTimeoutCancel(order.id, later);
    const pending = createPayment(user.id, order.orderNo, now).then(
      () => 'created',
      (e: unknown) => e,
    );
    await waitUntilBlocked(pending);
    commit();

    expect(await done).toBe(true);
    const err = await pending;
    expect(err).toBeInstanceOf(BizError);
    expect((err as BizError).status).toBe(409);
    expect((err as BizError).message).toBe('這張訂單已取消，請重新下單');
    expect(await prisma.payment.count()).toBe(0);
    const saved = (await findOrder(order.orderNo))!;
    expect(saved.status).toBe('CANCELLED');
    expect(await stockOf(variantId)).toBe(STOCK + QTY);
  });
});

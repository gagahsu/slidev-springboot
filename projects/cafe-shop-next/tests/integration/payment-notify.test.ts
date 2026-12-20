// POST /api/payments/ecpay/notify：綠界的付款結果通知（005 R3、「通知的回應」表；plan §4.1）。
// 第 1～7 步的檢查（拒絕的情況，T7）；第 8 步記錄結果（T8：成功、模擬、10300066、失敗）。
// 直接呼叫 route 的 POST，不開伺服器。通知用 tests/helpers/ecpay.ts 以綠界公開的測試金鑰簽（T-Q8）。
// 預期的回應字串、時間直接寫規格的值，不引用常數。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/payments/ecpay/notify/route';
import { POST as createPaymentRoute } from '@/app/api/orders/[orderNo]/payments/ecpay/route';
import { computeCheckMacValue, type EcpayParams, verifyCheckMacValue } from '@/lib/ecpay/checkmac';
import { signedNotify, toFormBody } from '../helpers/ecpay';
import { bearer } from './helpers/auth-fixtures';
import { prisma, resetDb } from './helpers/db';
import { createCartProduct, createCartUser } from './helpers/cart-fixtures';
import { createTestOrder, findOrder } from './helpers/order-fixtures';

// T18：要確認 body 超過上限時「沒有算檢查碼」，把檢查碼的兩個函式包一層 vi.fn（行為照舊，只多記錄呼叫）
vi.mock('@/lib/ecpay/checkmac', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ecpay/checkmac')>();
  return {
    ...actual,
    computeCheckMacValue: vi.fn(actual.computeCheckMacValue),
    verifyCheckMacValue: vi.fn(actual.verifyCheckMacValue),
  };
});

const SITE = 'http://localhost:3000';
const TRADE_NO = 'CS2612151430001234';

function notify(body: string, contentType = 'application/x-www-form-urlencoded') {
  return POST(
    new Request(`${SITE}/api/payments/ecpay/notify`, {
      method: 'POST',
      headers: { 'content-type': contentType },
      body,
    }),
  );
}

/** 回應是純文字、內容一字不差（沒有多餘的空白或換行） */
async function expectReply(res: Response, status: number, text: string) {
  expect(res.status).toBe(status);
  expect(res.headers.get('content-type')).toMatch(/^text\/plain(;|$)/);
  expect(await res.text()).toBe(text);
}

/** 監看所有可能查資料庫的入口；檢查碼錯的通知一個都不能碰（constitution §4、plan §4.1 第 2 步） */
function spyDb() {
  return [
    vi.spyOn(prisma.payment, 'findUnique'),
    vi.spyOn(prisma.payment, 'findUniqueOrThrow'),
    vi.spyOn(prisma.payment, 'findFirst'),
    vi.spyOn(prisma.payment, 'findMany'),
    vi.spyOn(prisma.payment, 'updateMany'),
    vi.spyOn(prisma.payment, 'update'),
    vi.spyOn(prisma.order, 'findUnique'),
    vi.spyOn(prisma.order, 'findFirst'),
    vi.spyOn(prisma, '$transaction'),
    vi.spyOn(prisma, '$queryRaw'),
  ];
}

function expectNoDb(spies: ReturnType<typeof spyDb>) {
  for (const s of spies) expect(s).not.toHaveBeenCalled();
}

let orderNo: string;
let amount: number;
let user: Awaited<ReturnType<typeof createCartUser>>;

/** 付款和訂單的整筆資料：拒絕的通知前後要一模一樣（含 raw_notify、updatedAt） */
async function snapshot() {
  return {
    payments: await prisma.payment.findMany({ orderBy: { id: 'asc' } }),
    order: await findOrder(orderNo),
  };
}

beforeEach(async () => {
  await resetDb();
  user = await createCartUser();
  const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 10 }] });
  const order = await createTestOrder({ userId: user.id, items: [{ variantId: variants[0].id, quantity: 1 }] });
  orderNo = order.orderNo;
  amount = order.totalAmount;
  await prisma.payment.create({ data: { orderId: order.id, merchantTradeNo: TRADE_NO, amount, status: 'PENDING' } });
  // 拒絕時會 log 一行原因；測試輸出保持乾淨
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** 這筆付款的成功通知（金額對得上），已簽好 */
function goodNotify(overrides: Partial<Record<string, string | undefined>> = {}): EcpayParams {
  return signedNotify({ MerchantTradeNo: TRADE_NO, TradeAmt: String(amount), ...overrides });
}

/** 沒有 Content-Length 的串流 body（分成 1KB 一塊送） */
function notifyStream(body: string) {
  const bytes = new TextEncoder().encode(body);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 1024) controller.enqueue(bytes.slice(i, i + 1024));
      controller.close();
    },
  });
  return POST(
    new Request(`${SITE}/api/payments/ecpay/notify`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: stream,
      duplex: 'half',
    } as RequestInit),
  );
}

/** 一筆簽好的成功通知，用 CustomField1 補到剛好 bytes 個位元組（CustomField1 也參與檢查碼，簽完還是對的） */
function signedBodyOfBytes(bytes: number): string {
  const base = toFormBody(goodNotify({ CustomField1: '' }));
  const body = toFormBody(goodNotify({ CustomField1: 'a'.repeat(bytes - Buffer.byteLength(base)) }));
  expect(Buffer.byteLength(body)).toBe(bytes);
  return body;
}

/** 呼叫 route 之前清掉檢查碼函式的呼叫紀錄（組 body 時簽名也會呼叫） */
function clearMacCalls() {
  vi.mocked(computeCheckMacValue).mockClear();
  vi.mocked(verifyCheckMacValue).mockClear();
}

describe('POST /api/payments/ecpay/notify body 上限 16KB（T18）', () => {
  it('AC-14 body 超過 16KB（16385 bytes，有 Content-Length）→ 0|CheckMacValue Error；沒有算檢查碼、沒有查資料庫、什麼都不改', async () => {
    const body = signedBodyOfBytes(16385); // 簽好的成功通知：沒有上限的話會被當成付款成功
    const before = await snapshot();
    clearMacCalls();
    const spies = spyDb();

    const res = await POST(
      new Request(`${SITE}/api/payments/ecpay/notify`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', 'content-length': String(Buffer.byteLength(body)) },
        body,
      }),
    );
    await expectReply(res, 200, '0|CheckMacValue Error');

    expect(verifyCheckMacValue).not.toHaveBeenCalled();
    expect(computeCheckMacValue).not.toHaveBeenCalled();
    expectNoDb(spies);
    vi.restoreAllMocks();
    expect(await snapshot()).toEqual(before);
  });

  it('AC-14 body 超過 16KB、沒有 Content-Length（串流）→ 0|CheckMacValue Error；沒有算檢查碼、沒有查資料庫', async () => {
    const body = signedBodyOfBytes(20000);
    const before = await snapshot();
    clearMacCalls();
    const spies = spyDb();

    await expectReply(await notifyStream(body), 200, '0|CheckMacValue Error');

    expect(verifyCheckMacValue).not.toHaveBeenCalled();
    expect(computeCheckMacValue).not.toHaveBeenCalled();
    expectNoDb(spies);
    vi.restoreAllMocks();
    expect(await snapshot()).toEqual(before);
  });

  it('AC-14 用位元組算：中文 6000 字（18000 bytes）→ 0|CheckMacValue Error，沒有算檢查碼', async () => {
    clearMacCalls();
    const spies = spyDb();

    await expectReply(await notify(`RtnMsg=${'咖'.repeat(6000)}`), 200, '0|CheckMacValue Error');

    expect(verifyCheckMacValue).not.toHaveBeenCalled();
    expectNoDb(spies);
  });

  it('R3 body 剛好 16384 bytes → 照常處理（1|OK、付款 PAID）', async () => {
    await expectReply(await notifyStream(signedBodyOfBytes(16384)), 200, '1|OK');

    const payment = await prisma.payment.findUniqueOrThrow({ where: { merchantTradeNo: TRADE_NO } });
    expect(payment.status).toBe('PAID');
  });
});

describe('POST /api/payments/ecpay/notify 檢查', () => {
  it('AC-03 金額被竄改、檢查碼沒重算 → 0|CheckMacValue Error；付款、訂單、raw_notify 都沒變，沒有查資料庫', async () => {
    const before = await snapshot();
    const tampered = { ...goodNotify(), TradeAmt: String(amount + 1) };
    const spies = spyDb();

    await expectReply(await notify(toFormBody(tampered)), 200, '0|CheckMacValue Error');

    expectNoDb(spies);
    vi.restoreAllMocks();
    const after = await snapshot();
    expect(after).toEqual(before);
    expect(after.payments[0].rawNotify).toBeNull();
    expect(after.payments[0].status).toBe('PENDING');
    expect(after.order!.status).toBe('PENDING_PAYMENT');
  });

  it('AC-03 沒有 CheckMacValue → 0|CheckMacValue Error，沒有查資料庫', async () => {
    const { CheckMacValue: _drop, ...unsigned } = goodNotify();
    const before = await snapshot();
    const spies = spyDb();

    await expectReply(await notify(toFormBody(unsigned)), 200, '0|CheckMacValue Error');

    expectNoDb(spies);
    vi.restoreAllMocks();
    expect(await snapshot()).toEqual(before);
  });

  it('AC-03 body 不是表單（JSON、空的）→ 0|CheckMacValue Error，沒有查資料庫', async () => {
    const spies = spyDb();

    await expectReply(await notify(JSON.stringify(goodNotify()), 'application/json'), 200, '0|CheckMacValue Error');
    await expectReply(await notify(''), 200, '0|CheckMacValue Error');

    expectNoDb(spies);
  });

  it('AC-14 檢查碼正確但 MerchantID 不是本店（用測試金鑰簽）→ 0|CheckMacValue Error；什麼都不改，沒有查資料庫', async () => {
    const before = await snapshot();
    const spies = spyDb();

    await expectReply(await notify(toFormBody(goodNotify({ MerchantID: '2000132' }))), 200, '0|CheckMacValue Error');

    expectNoDb(spies);
    vi.restoreAllMocks();
    expect(await snapshot()).toEqual(before);
  });

  it('AC-14 同一個欄位名稱出現兩次 → 0|CheckMacValue Error；什麼都不改，沒有查資料庫', async () => {
    const before = await snapshot();
    const spies = spyDb();

    // 簽好的通知後面再接一個 TradeAmt（算檢查碼取一個、處理取另一個的繞過手法）
    await expectReply(await notify(toFormBody(goodNotify(), { duplicate: { TradeAmt: '1' } })), 200, '0|CheckMacValue Error');
    // 重複的值一樣也不行
    await expectReply(await notify(toFormBody(goodNotify(), { duplicate: { MerchantTradeNo: TRADE_NO } })), 200, '0|CheckMacValue Error');

    expectNoDb(spies);
    vi.restoreAllMocks();
    expect(await snapshot()).toEqual(before);
  });

  it('R3 檢查碼正確但欄位格式不對（TradeAmt=abc）→ 0|Format Error；什麼都不改，沒有查資料庫', async () => {
    const before = await snapshot();
    const spies = spyDb();

    await expectReply(await notify(toFormBody(goodNotify({ TradeAmt: 'abc' }))), 200, '0|Format Error');

    expectNoDb(spies);
    vi.restoreAllMocks();
    expect(await snapshot()).toEqual(before);
  });

  it('AC-15 檢查碼正確但找不到這個 MerchantTradeNo → 0|Payment Not Found；什麼都不改', async () => {
    const before = await snapshot();

    await expectReply(await notify(toFormBody(goodNotify({ MerchantTradeNo: 'CS2612151430009999' }))), 200, '0|Payment Not Found');

    expect(await snapshot()).toEqual(before);
  });

  it('AC-05 檢查碼正確但金額跟付款紀錄不同（重簽）→ 0|Amount Error；狀態不變', async () => {
    const before = await snapshot();

    await expectReply(await notify(toFormBody(goodNotify({ TradeAmt: String(amount + 1) }))), 200, '0|Amount Error');
    await expectReply(await notify(toFormBody(goodNotify({ TradeAmt: '0' }))), 200, '0|Amount Error');

    const after = await snapshot();
    expect(after).toEqual(before);
    expect(after.payments[0].status).toBe('PENDING');
    expect(after.payments[0].rawNotify).toBeNull();
    expect(after.order!.status).toBe('PENDING_PAYMENT');
  });

  it('R3 service 丟出未預期的錯誤（資料庫斷線）→ HTTP 500、0|Error', async () => {
    vi.spyOn(prisma.payment, 'findUnique').mockRejectedValueOnce(new Error('connection lost'));

    await expectReply(await notify(toFormBody(goodNotify())), 500, '0|Error');
    expect(console.error).toHaveBeenCalled();
  });

  it('R3 缺綠界設定 → HTTP 500、0|Error，沒有查資料庫', async () => {
    const saved = process.env.ECPAY_HASH_KEY;
    delete process.env.ECPAY_HASH_KEY;
    try {
      const spies = spyDb();
      await expectReply(await notify(toFormBody(goodNotify())), 500, '0|Error');
      expectNoDb(spies);
    } finally {
      process.env.ECPAY_HASH_KEY = saved;
    }
  });
});

/** 送一筆簽好的通知，預期 1|OK */
async function sendOk(params: EcpayParams) {
  await expectReply(await notify(toFormBody(params)), 200, '1|OK');
}

function thePayment() {
  return prisma.payment.findUniqueOrThrow({ where: { merchantTradeNo: TRADE_NO } });
}

// signedNotify 預設的 PaymentDate 是 2026/12/15 14:31:05（台灣時間）→ UTC 06:31:05（R4）
const PAID_AT_UTC = new Date('2026-12-15T06:31:05.000Z');

describe('POST /api/payments/ecpay/notify 處理結果', () => {
  it('AC-02 正確的成功通知 → 1|OK；付款 PAID、記下綠界交易編號、代碼、原文；訂單 PAID、付款時間 = PaymentDate', async () => {
    const sent = goodNotify();
    await sendOk(sent);

    const p = await thePayment();
    expect(p.status).toBe('PAID');
    expect(p.ecpayTradeNo).toBe(sent.TradeNo);
    expect(p.rtnCode).toBe(1);
    expect(p.rtnMsg).toBe('交易成功');
    expect(p.paymentType).toBe('Credit_CreditCard');
    expect(p.paymentDate).toEqual(PAID_AT_UTC);
    expect(p.simulatePaid).toBe(false);
    expect(p.rawNotify).toEqual(sent);
    expect(p.notifiedAt).not.toBeNull();

    const o = await findOrder(orderNo);
    expect(o!.status).toBe('PAID');
    expect(o!.paidAt).toEqual(PAID_AT_UTC);
  });

  it('R4 PaymentDate 格式不對 → 訂單的付款時間用收到通知的時間', async () => {
    const before = Date.now();
    await sendOk(goodNotify({ PaymentDate: '2026-12-15 14:31:05' }));
    const after = Date.now();

    const o = await findOrder(orderNo);
    expect(o!.status).toBe('PAID');
    expect(o!.paidAt!.getTime()).toBeGreaterThanOrEqual(before);
    expect(o!.paidAt!.getTime()).toBeLessThanOrEqual(after);
  });

  it('AC-04 同一筆成功通知送兩次 → 都 1|OK、只處理一次（付款、訂單的 updatedAt 沒變）', async () => {
    await sendOk(goodNotify());
    const first = await snapshot();
    expect(first.payments[0].status).toBe('PAID');

    await sendOk(goodNotify());

    expect(await snapshot()).toEqual(first);
  });

  it('AC-04 訂單已出貨，同一筆成功通知再送一次 → 1|OK；訂單還是 SHIPPED', async () => {
    await sendOk(goodNotify());
    await prisma.order.update({ where: { orderNo }, data: { status: 'SHIPPED', shippedAt: new Date() } });
    const before = await snapshot();

    await sendOk(goodNotify());

    const after = await snapshot();
    expect(after).toEqual(before);
    expect(after.order!.status).toBe('SHIPPED');
  });

  it('AC-06 模擬通知（SimulatePaid=1）→ 1|OK；simulatePaid = true、付款 PENDING、訂單不變；之後真的成功 → PAID', async () => {
    const orderBefore = await findOrder(orderNo);

    await sendOk(goodNotify({ SimulatePaid: '1' }));

    const p = await thePayment();
    expect(p.simulatePaid).toBe(true);
    expect(p.status).toBe('PENDING');
    expect(await findOrder(orderNo)).toEqual(orderBefore);

    await sendOk(goodNotify());

    expect((await thePayment()).status).toBe('PAID');
    const o = await findOrder(orderNo);
    expect(o!.status).toBe('PAID');
    expect(o!.paidAt).toEqual(PAID_AT_UTC);
  });

  it('AC-07 付款失敗（RtnCode 10100248）→ 1|OK；付款 FAILED、記下代碼；訂單待付款；之後可以再付（新的一筆）', async () => {
    const orderBefore = await findOrder(orderNo);

    await sendOk(goodNotify({ RtnCode: '10100248', RtnMsg: '拒絕交易' }));

    const p = await thePayment();
    expect(p.status).toBe('FAILED');
    expect(p.rtnCode).toBe(10100248);
    expect(p.rtnMsg).toBe('拒絕交易');
    expect(await findOrder(orderNo)).toEqual(orderBefore);

    const res = await createPaymentRoute(
      new NextRequest(`${SITE}/api/orders/${orderNo}/payments/ecpay`, {
        method: 'POST',
        headers: { authorization: await bearer(user) },
      }),
      { params: Promise.resolve({ orderNo }) },
    );
    expect(res.status).toBe(200);
    const payments = await prisma.payment.findMany({ where: { orderId: orderBefore!.id }, orderBy: { id: 'asc' } });
    expect(payments).toHaveLength(2);
    expect(payments[1].status).toBe('PENDING');
    expect(payments[1].merchantTradeNo).not.toBe(TRADE_NO);
  });

  it('AC-08 訂單已取消才收到付款 → 1|OK；付款 PAID；訂單維持 CANCELLED；記錄警告', async () => {
    await prisma.order.update({
      where: { orderNo },
      data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: '付款逾時，系統自動取消' },
    });
    const orderBefore = await findOrder(orderNo);

    await sendOk(goodNotify());

    expect((await thePayment()).status).toBe('PAID');
    const o = await findOrder(orderNo);
    expect(o).toEqual(orderBefore);
    expect(o!.status).toBe('CANCELLED');
    expect(o!.paidAt).toBeNull();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(TRADE_NO));
  });

  it('AC-12 付款已經 FAILED，又收到同一筆的真實成功通知 → 1|OK；付款 PAID；訂單 PAID', async () => {
    await sendOk(goodNotify({ RtnCode: '10100248', RtnMsg: '拒絕交易' }));
    expect((await thePayment()).status).toBe('FAILED');

    await sendOk(goodNotify());

    const p = await thePayment();
    expect(p.status).toBe('PAID');
    expect(p.rtnCode).toBe(1);
    const o = await findOrder(orderNo);
    expect(o!.status).toBe('PAID');
    expect(o!.paidAt).toEqual(PAID_AT_UTC);
  });

  it('AC-12 付款已經 FAILED，又收到模擬通知 → 1|OK；什麼都不變', async () => {
    await sendOk(goodNotify({ RtnCode: '10100248', RtnMsg: '拒絕交易' }));
    const before = await snapshot();

    await sendOk(goodNotify({ SimulatePaid: '1' }));

    const after = await snapshot();
    expect(after).toEqual(before);
    expect(after.payments[0].status).toBe('FAILED');
    expect(after.payments[0].simulatePaid).toBe(false);
  });

  it('AC-13 RtnCode = 10300066 → 1|OK；付款仍是 PENDING、記下代碼；訂單仍是待付款；之後成功 → PAID', async () => {
    const orderBefore = await findOrder(orderNo);

    await sendOk(goodNotify({ RtnCode: '10300066', RtnMsg: '交易付款結果待確認中' }));

    const p = await thePayment();
    expect(p.status).toBe('PENDING');
    expect(p.rtnCode).toBe(10300066);
    expect(p.rtnMsg).toBe('交易付款結果待確認中');
    expect(await findOrder(orderNo)).toEqual(orderBefore);

    await sendOk(goodNotify());

    expect((await thePayment()).status).toBe('PAID');
    expect((await findOrder(orderNo))!.status).toBe('PAID');
  });
});

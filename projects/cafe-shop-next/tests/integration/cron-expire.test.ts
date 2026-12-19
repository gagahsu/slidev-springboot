// GET /api/cron/expire-orders：排程 API（004 R8；AC-11；plan §3.4.4；契約 1.5.0）。
// 直接呼叫 route 的 GET，不開伺服器；每個回應都用 expectContract 檢查符合 openapi.yaml。
// 密鑰錯、沒設定時「不執行」：用一張已逾時的待付款訂單確認沒有被取消、庫存沒變。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/cron/expire-orders/route';
import { expectContract } from '../helpers/contract';
import { resetDb } from './helpers/db';
import { createCartProduct, createCartUser } from './helpers/cart-fixtures';
import { createTestOrder, findOrder, minutesAgo, stockOf } from './helpers/order-fixtures';
import type { AppResponse, ExpireOrdersResult } from '@/lib/types';

const SITE = 'http://localhost:3000';
const PATH = '/api/cron/expire-orders';
/** 測試用（32 字元以上；不是真的密鑰） */
const SECRET = 'test-only-cron-secret-0123456789abcdef';

function call(authorization?: string) {
  const headers = new Headers();
  if (authorization !== undefined) headers.set('authorization', authorization);
  return GET(new NextRequest(`${SITE}${PATH}`, { method: 'GET', headers }));
}

async function expectError(status: number, message: string | null, authorization?: string) {
  const json = await expectContract<AppResponse<null>>(await call(authorization), 'get', PATH, status);
  if (message !== null) expect(json).toEqual({ code: status, message, data: null });
  expect(json.data).toBeNull();
}

let variantA: number;
let orderNo: string;

async function expectNotExecuted() {
  const saved = await findOrder(orderNo);
  expect(saved!.status).toBe('PENDING_PAYMENT');
  expect(saved!.cancelledAt).toBeNull();
  expect(await stockOf(variantA)).toBe(10);
}

beforeEach(async () => {
  await resetDb();
  vi.stubEnv('CRON_SECRET', SECRET);
  const user = await createCartUser();
  const { variants } = await createCartProduct({ name: '耶加雪菲', variants: [{ name: '半磅', price: 450, stock: 10 }] });
  variantA = variants[0].id;
  const o = await createTestOrder({ userId: user.id, items: [{ variantId: variantA, quantity: 2 }], createdAt: minutesAgo(31) });
  orderNo = o.orderNo;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('GET /api/cron/expire-orders 排程密鑰', () => {
  it('AC-11 沒帶密鑰 → 401 沒有權限，沒有訂單被取消', async () => {
    await expectError(401, '沒有權限');
    await expectNotExecuted();
  });

  it('AC-11 錯的密鑰（長度不同、長度相同、沒有 Bearer、空的 Bearer）→ 401 沒有權限，沒有訂單被取消', async () => {
    const sameLength = 'x'.repeat(SECRET.length);
    for (const auth of [`Bearer ${SECRET}x`, `Bearer ${sameLength}`, SECRET, 'Bearer ', `Basic ${SECRET}`, `bearer  ${SECRET}`]) {
      await expectError(401, '沒有權限', auth);
    }
    await expectNotExecuted();
  });

  it('AC-11 CRON_SECRET 沒設定 → 500，沒有訂單被取消（不能變成誰都能打）', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('CRON_SECRET', undefined as unknown as string);
    await expectError(500, null);
    await expectError(500, null, 'Bearer ');
    await expectError(500, null, 'Bearer undefined');
    vi.stubEnv('CRON_SECRET', '');
    await expectError(500, null, 'Bearer ');
    await expectNotExecuted();
    expect(log).toHaveBeenCalled();
  });

  it('AC-11 CRON_SECRET 少於 32 字元 → 500，帶一樣的值也不執行', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const short = 'a'.repeat(31);
    vi.stubEnv('CRON_SECRET', short);
    await expectError(500, null, `Bearer ${short}`);
    await expectNotExecuted();
  });

  it('AC-11 對的密鑰 → 200 { cancelled: N }，逾時訂單已取消、庫存加回', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const json = await expectContract<AppResponse<ExpireOrdersResult>>(await call(`Bearer ${SECRET}`), 'get', PATH, 200);
    expect(json).toEqual({ code: 200, message: 'OK', data: { cancelled: 1 } });

    const saved = await findOrder(orderNo);
    expect(saved!.status).toBe('CANCELLED');
    expect(saved!.cancelReason).toBe('付款逾時，系統自動取消');
    expect(await stockOf(variantA)).toBe(12);

    // 再打一次：沒有可以取消的
    const again = await expectContract<AppResponse<ExpireOrdersResult>>(await call(`Bearer ${SECRET}`), 'get', PATH, 200);
    expect(again.data).toEqual({ cancelled: 0 });
    expect(await stockOf(variantA)).toBe(12);
  });
});

// AC-07 冒煙測試：對真的伺服器（npm run dev），不帶 cookie／token 打三支公開 API，都要 200 且符合契約（plan §3.4、§4）。
// 用 Node 內建 fetch：不會帶 cookie，回傳標準 Response，可以直接用 expectContract。
// 資料來自 seed（npx prisma db seed）；只認名稱、不認 id（plan §5），明細的 id 從列表拿。
import { test, expect } from '@playwright/test';
import { expectContract } from '../helpers/contract';

const BASE = 'http://localhost:3000';

/** 不帶 cookie、不帶 Authorization */
function get(path: string): Promise<Response> {
  return fetch(`${BASE}${path}`, { credentials: 'omit', redirect: 'manual' });
}

type ProductPage = { data: { content: { id: number; name: string }[]; totalElements: number } };

test('AC-07 不登入查商品列表：GET /api/products 200、符合契約', async () => {
  const body = await expectContract<ProductPage>(await get('/api/products'), 'get', '/api/products', 200);
  expect(body.data.content.length).toBeGreaterThan(0);
});

test('AC-07 不登入查商品明細：GET /api/products/{id} 200、符合契約', async () => {
  const list = await expectContract<ProductPage>(await get('/api/products'), 'get', '/api/products', 200);
  const first = list.data.content[0];
  expect(first, '列表沒有商品，先跑 npx prisma db seed').toBeDefined();
  const body = await expectContract<{ data: { id: number; name: string } }>(
    await get(`/api/products/${first.id}`),
    'get',
    '/api/products/{id}',
    200,
  );
  expect(body.data.id).toBe(first.id);
  expect(body.data.name).toBe(first.name);
});

test('AC-07 不登入查分類：GET /api/categories 200、符合契約', async () => {
  const body = await expectContract<{ data: unknown[] }>(await get('/api/categories'), 'get', '/api/categories', 200);
  expect(body.data.length).toBeGreaterThan(0);
});

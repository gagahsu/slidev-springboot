// T1 契約工具本身的測試（沒有 AC）：yaml 能被 Ajv 編譯、嚴格模式會擋下多出來的欄位。
import { describe, expect, it } from 'vitest';
import { compileResponse, expectContract, listResponses } from '../helpers/contract';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const item = {
  id: 1,
  categoryId: 2,
  categoryName: '咖啡豆',
  name: '衣索比亞 耶加雪菲',
  description: null,
  price: 333,
  imageUrl: null,
  status: 'ON_SALE',
  soldOut: false,
};
const page = { content: [item], page: 0, size: 12, totalElements: 1, totalPages: 1 };

describe('契約工具', () => {
  it('契約: openapi.yaml 每個 JSON 回應 schema 都能被 Ajv 編譯', () => {
    const all = listResponses();
    expect(all.length).toBeGreaterThan(0);
    for (const { method, path, status } of all) {
      expect(() => compileResponse(method, path, status), `${method} ${path} ${status}`).not.toThrow();
    }
  });

  it('契約: 符合 schema 的回應會通過', async () => {
    await expectContract(json({ code: 200, message: 'OK', data: page }), 'get', '/api/products', 200);
  });

  it('契約: 錯誤回應 data 是 null 會通過', async () => {
    await expectContract(
      json({ code: 404, message: '找不到這個商品', data: null }, 404),
      'get',
      '/api/products/{id}',
      404,
    );
  });

  it('契約: 商品多一個欄位（例如 minPrice）會被擋下', async () => {
    const body = { code: 200, message: 'OK', data: { ...page, content: [{ ...item, minPrice: 333 }] } };
    await expect(expectContract(json(body), 'get', '/api/products', 200)).rejects.toThrow(/minPrice|unevaluated/);
  });

  it('契約: AppResponse 外層多一個欄位會被擋下', async () => {
    const body = { code: 200, message: 'OK', data: page, extra: 1 };
    await expect(expectContract(json(body), 'get', '/api/products', 200)).rejects.toThrow(/extra|unevaluated/);
  });

  it('契約: 少欄位或型別錯會被擋下', async () => {
    const { soldOut: _omit, ...missing } = item;
    void _omit;
    const body1 = { code: 200, message: 'OK', data: { ...page, content: [missing] } };
    await expect(expectContract(json(body1), 'get', '/api/products', 200)).rejects.toThrow();
    const body2 = { code: 200, message: 'OK', data: { ...page, content: [{ ...item, price: '333' }] } };
    await expect(expectContract(json(body2), 'get', '/api/products', 200)).rejects.toThrow();
  });

  it('契約: body.code 跟 HTTP 狀態碼不同會被擋下', async () => {
    const res = json({ code: 404, message: '找不到這個商品', data: null }, 200);
    await expect(expectContract(res, 'get', '/api/products', 200)).rejects.toThrow();
  });

  // 001-auth T1：Unauthorized / Forbidden 用 const 鎖住訊息（R8）；登入的 401 是行內回應（R5）
  it('契約: Unauthorized 只接受 { code: 401, message: "請先登入", data: null }', async () => {
    await expectContract(json({ code: 401, message: '請先登入', data: null }, 401), 'get', '/api/cart', 401);
    await expect(
      expectContract(json({ code: 401, message: '請重新登入', data: null }, 401), 'get', '/api/cart', 401),
    ).rejects.toThrow(/const/);
    await expect(
      expectContract(json({ code: 401, message: '請先登入', data: {} }, 401), 'get', '/api/cart', 401),
    ).rejects.toThrow(/data/);
  });

  it('契約: Forbidden 只接受 { code: 403, message: "沒有權限", data: null }', async () => {
    const path = '/api/cart/items';
    await expectContract(json({ code: 403, message: '沒有權限', data: null }, 403), 'post', path, 403);
    await expect(
      expectContract(json({ code: 403, message: '權限不足', data: null }, 403), 'post', path, 403),
    ).rejects.toThrow(/const/);
    await expect(
      expectContract(json({ code: 403, message: '沒有權限', data: 'x' }, 403), 'post', path, 403),
    ).rejects.toThrow(/data/);
  });

  it('契約: /api/auth/login 的 401 可以是 帳號或密碼錯誤（行內回應，不是 Unauthorized）', async () => {
    await expectContract(
      json({ code: 401, message: '帳號或密碼錯誤', data: null }, 401),
      'post',
      '/api/auth/login',
      401,
    );
  });

  it('契約: Login 回應要有 token、name、role，role 只能是 USER／ADMIN', async () => {
    const ok = { code: 200, message: 'OK', data: { token: 't', name: '小明', role: 'USER' } };
    await expectContract(json(ok), 'post', '/api/auth/register', 200);
    const bad = { code: 200, message: 'OK', data: { token: 't', name: '小明', role: 'ROOT' } };
    await expect(expectContract(json(bad), 'post', '/api/auth/login', 200)).rejects.toThrow(/role/);
  });

  it('契約: Content-Type 不是 JSON 會被擋下', async () => {
    const res = new Response(JSON.stringify({ code: 200, message: 'OK', data: page }), {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
    await expect(expectContract(res, 'get', '/api/products', 200)).rejects.toThrow();
  });
});

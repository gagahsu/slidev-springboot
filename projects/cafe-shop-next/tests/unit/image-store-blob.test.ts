// 006 T17（T14 #2，security-checklist S5、S12）：@vercel/blob 丟出的錯誤物件可能帶著請求內容，
// 圖片空間只把 name、message 往外丟，runAdminAction 的 log 和刪圖失敗的 log 都不會印出其他欄位。
import { beforeEach, describe, expect, it, vi } from 'vitest';

const blob = vi.hoisted(() => ({ put: vi.fn(), del: vi.fn() }));
vi.mock('@vercel/blob', () => blob);

import { BlobImageStore } from '@/lib/images/store';

function leakyError(): Error {
  const e = new Error('Vercel Blob: Access denied');
  e.name = 'BlobAccessError';
  Object.assign(e, { request: { headers: { authorization: 'Bearer vercel_blob_rw_secret' } }, token: 'vercel_blob_rw_secret' });
  return e;
}

async function caught(p: Promise<unknown>): Promise<unknown> {
  return p.then(
    () => undefined,
    (e: unknown) => e,
  );
}

beforeEach(() => {
  blob.put.mockReset();
  blob.del.mockReset();
});

describe('BlobImageStore 的錯誤', () => {
  it.each([
    ['put', () => new BlobImageStore().put('products/1/a.jpg', new Uint8Array([1]), 'image/jpeg'), blob.put],
    ['delete', () => new BlobImageStore().delete('https://x.public.blob.vercel-storage.com/a.jpg'), blob.del],
  ] as const)('T17 %s 失敗：丟出的錯誤只有 name、message，沒有請求內容和 token', async (_label, call, mock) => {
    mock.mockRejectedValue(leakyError());
    const e = await caught(call());
    expect(e).toBeInstanceOf(Error);
    expect({ name: (e as Error).name, message: (e as Error).message }).toEqual({
      name: 'BlobAccessError',
      message: 'Vercel Blob: Access denied',
    });
    expect(Object.keys(e as object).filter((k) => k !== 'name')).toEqual([]);
    expect((e as Error).cause).toBeUndefined();
    expect(JSON.stringify(e, Object.getOwnPropertyNames(e))).not.toContain('vercel_blob_rw_secret');
  });

  it('成功時照常回傳網址', async () => {
    blob.put.mockResolvedValue({ url: 'https://x.public.blob.vercel-storage.com/a.jpg' });
    await expect(new BlobImageStore().put('products/1/a.jpg', new Uint8Array([1]), 'image/jpeg')).resolves.toBe(
      'https://x.public.blob.vercel-storage.com/a.jpg',
    );
  });
});

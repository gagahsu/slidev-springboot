// 006 T6 商品圖片：伺服器端（規格 R3；AC-02、AC-07、AC-14、AC-38；plan §3.5.3）。
// 經過 action 呼叫（AC-02 是「後台的上傳動作直接收到，沒經過畫面的縮小」）。圖片空間用記憶體版（IMAGE_STORE=memory），
// 不連 Vercel Blob。cookies() 照 001 的做法模擬；next/cache 用 vi.mock 換掉。預期訊息直接寫規格的字串，不引用常數。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signToken } from '@/lib/auth/token';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import { createCartProduct } from './helpers/cart-fixtures';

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

import { uploadProductImageAction } from '@/app/admin/_actions/products';
import { memoryImageStore } from '@/lib/images/store';
import { getProduct } from '@/lib/services/catalog';

const FORBIDDEN = { code: 403, message: '沒有權限', data: null };
const TOO_LARGE = { code: 400, message: '圖片不能超過 2 MB', data: null };
const BAD_TYPE = { code: 400, message: '圖片只能是 jpg、png 或 webp', data: null };
const LIMIT = 2_097_152;

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const HEAD = {
  jpg: [0xff, 0xd8, 0xff, 0xe0],
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  webp: [...ascii('RIFF'), 0x24, 0x00, 0x00, 0x00, ...ascii('WEBP'), ...ascii('VP8 ')],
  gif: ascii('GIF89a'),
};

/** 指定檔頭、總共 size 位元組的檔案（後面補 0x41） */
function file(kind: keyof typeof HEAD, size: number, name: string, type = `image/${kind}`): File {
  const bytes = new Uint8Array(size).fill(0x41);
  bytes.set(HEAD[kind].slice(0, size));
  return new File([bytes], name, { type });
}

function form(productId: number | string, image?: File | string): FormData {
  const fd = new FormData();
  fd.append('productId', String(productId));
  if (image !== undefined) fd.append('image', image);
  return fd;
}

const upload = (productId: number | string, image?: File | string) => uploadProductImageAction(null, form(productId, image));

const imageUrlOf = async (id: number) => (await prisma.product.findUniqueOrThrow({ where: { id }, select: { imageUrl: true } })).imageUrl;
const storedKeys = () => [...memoryImageStore.files.values()].map((f) => f.key);

async function seedProduct(imageUrl: string | null = null) {
  const { product } = await createCartProduct({ name: '耶加雪菲', imageUrl });
  return product.id;
}

async function loginAdmin() {
  sessionCookie = await signToken(await createUser({ role: 'ADMIN' }));
}

const prevImageStore = process.env.IMAGE_STORE;

beforeEach(async () => {
  await resetDb();
  process.env.IMAGE_STORE = 'memory';
  memoryImageStore.reset();
  sessionCookie = undefined;
});

afterEach(() => {
  vi.restoreAllMocks();
  process.env.IMAGE_STORE = prevImageStore;
});

describe('AC-02 上傳動作直接收到超過 2 MB 的圖片（沒經過畫面縮小）', () => {
  it('AC-02 2,097,153 位元組的 png → 400 圖片不能超過 2 MB，imageUrl 不變、圖片空間沒有新檔', async () => {
    const id = await seedProduct('/uploads/products/old.png');
    await loginAdmin();

    expect(await upload(id, file('png', LIMIT + 1, 'big.png'))).toEqual(TOO_LARGE);
    expect(await imageUrlOf(id)).toBe('/uploads/products/old.png');
    expect(memoryImageStore.files.size).toBe(0);
  });

  it('AC-02 2,097,152 位元組的 png（剛好等於上限）→ 成功', async () => {
    const id = await seedProduct();
    await loginAdmin();

    const res = await upload(id, file('png', LIMIT, 'exact.png'));

    expect(res?.code).toBe(200);
    const url = await imageUrlOf(id);
    expect(url).not.toBeNull();
    expect(res?.data).toMatchObject({ id, imageUrl: url });
    const stored = memoryImageStore.files.get(url!);
    expect(stored?.bytes.length).toBe(LIMIT);
    expect(stored?.contentType).toBe('image/png');
  });

  it('AC-02 太大的檢查在型別之前：2,097,153 位元組的 gif → 圖片不能超過 2 MB', async () => {
    const id = await seedProduct();
    await loginAdmin();

    expect(await upload(id, file('gif', LIMIT + 1, 'big.gif'))).toEqual(TOO_LARGE);
    expect(memoryImageStore.files.size).toBe(0);
  });
});

describe('AC-14 只收 jpg、png、webp，看檔案內容判斷', () => {
  it('AC-14 gif → 400 圖片只能是 jpg、png 或 webp，imageUrl 不變、圖片空間沒有新檔', async () => {
    const id = await seedProduct();
    await loginAdmin();

    expect(await upload(id, file('gif', 1024, 'anim.gif'))).toEqual(BAD_TYPE);
    expect(await imageUrlOf(id)).toBeNull();
    expect(memoryImageStore.files.size).toBe(0);
  });

  it('AC-14 副檔名 .jpg、type image/jpeg，但內容是 gif → 400 圖片只能是 jpg、png 或 webp', async () => {
    const id = await seedProduct();
    await loginAdmin();

    expect(await upload(id, file('gif', 1024, 'photo.jpg', 'image/jpeg'))).toEqual(BAD_TYPE);
    expect(memoryImageStore.files.size).toBe(0);
  });

  it('AC-14 內容是 jpg、副檔名和 type 寫 png → 照內容存成 jpg', async () => {
    const id = await seedProduct();
    await loginAdmin();

    const res = await upload(id, file('jpg', 2048, 'photo.png', 'image/png'));

    expect(res?.code).toBe(200);
    const url = (await imageUrlOf(id))!;
    expect(url.endsWith('.jpg')).toBe(true);
    expect(memoryImageStore.files.get(url)?.contentType).toBe('image/jpeg');
  });

  it('AC-14 webp → 成功，存成 .webp、image/webp', async () => {
    const id = await seedProduct();
    await loginAdmin();

    expect((await upload(id, file('webp', 4096, 'a.webp')))?.code).toBe(200);
    const url = (await imageUrlOf(id))!;
    expect(url.endsWith('.webp')).toBe(true);
    expect(memoryImageStore.files.get(url)?.contentType).toBe('image/webp');
  });
});

describe('R3 存檔的檔名由伺服器產生', () => {
  it('R3 檔名是 products/{id}/{uuid}.{副檔名}，跟上傳的檔名無關', async () => {
    const id = await seedProduct();
    await loginAdmin();

    expect((await upload(id, file('png', 1024, '../../../etc/passwd.png')))?.code).toBe(200);

    const keys = storedKeys();
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(new RegExp(`^products/${id}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.png$`));
    expect(keys[0]).not.toContain('passwd');
  });

  it('R3 同一個商品傳兩次同樣的檔案 → 兩個不同的檔名', async () => {
    const id = await seedProduct();
    await loginAdmin();

    await upload(id, file('png', 1024, 'same.png'));
    const first = await imageUrlOf(id);
    await upload(id, file('png', 1024, 'same.png'));

    expect(await imageUrlOf(id)).not.toBe(first);
  });
});

describe('AC-38 換圖：新的網址、舊的圖從圖片空間刪掉', () => {
  it('AC-38 已經有圖的商品換一張新圖 → imageUrl 是新的、舊的被刪，前台顯示新圖', async () => {
    const id = await seedProduct();
    await loginAdmin();
    await upload(id, file('png', 1024, 'old.png'));
    const oldUrl = (await imageUrlOf(id))!;

    const res = await upload(id, file('jpg', 2048, 'new.jpg'));

    expect(res?.code).toBe(200);
    const newUrl = (await imageUrlOf(id))!;
    expect(newUrl).not.toBe(oldUrl);
    expect([...memoryImageStore.files.keys()]).toEqual([newUrl]);
    expect((await getProduct(String(id))).imageUrl).toBe(newUrl);
  });

  it('AC-38 刪舊圖丟錯 → 還是成功，imageUrl 是新的', async () => {
    const id = await seedProduct();
    await loginAdmin();
    await upload(id, file('png', 1024, 'old.png'));
    const oldUrl = (await imageUrlOf(id))!;
    const del = vi.spyOn(memoryImageStore, 'delete').mockRejectedValue(new Error('Blob 連不上'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await upload(id, file('png', 1024, 'new.png'));

    expect(res?.code).toBe(200);
    const newUrl = await imageUrlOf(id);
    expect(newUrl).not.toBe(oldUrl);
    expect(del).toHaveBeenCalledWith(oldUrl);
  });

  it('AC-38 原本沒有圖 → 不呼叫刪除', async () => {
    const id = await seedProduct();
    await loginAdmin();
    const del = vi.spyOn(memoryImageStore, 'delete');

    expect((await upload(id, file('png', 1024, 'a.png')))?.code).toBe(200);
    expect(del).not.toHaveBeenCalled();
  });
});

describe('R3 其他的錯誤', () => {
  it('R3 商品不存在 → 404 找不到這個商品，圖片空間沒有新檔', async () => {
    await loginAdmin();

    expect(await upload(999_999, file('png', 1024, 'a.png'))).toEqual({ code: 404, message: '找不到這個商品', data: null });
    expect(memoryImageStore.files.size).toBe(0);
  });

  it('R3 沒有檔案、空的檔案、image 是文字 → 400 資料格式不正確', async () => {
    const id = await seedProduct();
    await loginAdmin();
    const BAD = { code: 400, message: '資料格式不正確', data: null };

    expect(await upload(id)).toEqual(BAD);
    expect(await upload(id, new File([], ''))).toEqual(BAD);
    expect(await upload(id, 'not-a-file')).toEqual(BAD);
    expect(await imageUrlOf(id)).toBeNull();
    expect(memoryImageStore.files.size).toBe(0);
  });

  it('R3 圖片存好之後寫資料庫失敗 → 回錯誤、剛存的圖刪掉', async () => {
    const id = await seedProduct();
    await loginAdmin();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // 存檔時把商品的分類關聯弄壞不容易；改成存檔之後讓交易丟錯
    const tx = vi.spyOn(prisma, '$transaction').mockRejectedValueOnce(new Error('資料庫斷線'));

    const res = await upload(id, file('png', 1024, 'a.png'));

    expect(tx).toHaveBeenCalled();
    expect(res).toEqual({ code: 500, message: '系統發生錯誤，請稍後再試', data: null });
    expect(await imageUrlOf(id)).toBeNull();
    expect(memoryImageStore.files.size).toBe(0);
  });
});

describe('AC-07 不是 ADMIN 呼叫上傳圖片的 action → 403 沒有權限', () => {
  it('AC-07 沒登入、USER → 403，imageUrl 不變、圖片空間沒有新檔', async () => {
    const id = await seedProduct('/uploads/products/old.png');

    expect(await upload(id, file('png', 1024, 'a.png'))).toEqual(FORBIDDEN);
    sessionCookie = await signToken(await createUser({ role: 'USER' }));
    expect(await upload(id, file('png', 1024, 'a.png'))).toEqual(FORBIDDEN);

    expect(await imageUrlOf(id)).toBe('/uploads/products/old.png');
    expect(memoryImageStore.files.size).toBe(0);
  });
});

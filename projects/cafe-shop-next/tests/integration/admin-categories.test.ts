// 006 T3 分類管理（規格 R2c；AC-07、AC-15、AC-33；plan §3.1、§3.9）。
// 規則直接測 service；權限（AC-07）呼叫真的 action，cookies() 照 001 的做法模擬（plan §3.7.6）。
// next/cache 的 refresh、updateTag 只能在 Next 的 Server Action 裡跑，用 vi.mock 換掉（plan §4）。
// 預期訊息直接寫規格的字串，不引用常數。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signToken } from '@/lib/auth/token';
import { prisma, resetDb } from './helpers/db';
import { createUser } from './helpers/auth-fixtures';
import { createCategory as seedCategory, createProduct } from './helpers/catalog-fixtures';

let sessionCookie: string | undefined;

const nextCache = vi.hoisted(() => ({ refresh: vi.fn(), updateTag: vi.fn() }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'session' && sessionCookie ? { name, value: sessionCookie } : undefined),
  }),
}));
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: async () => {},
}));
vi.mock('next/cache', () => ({
  refresh: nextCache.refresh,
  updateTag: nextCache.updateTag,
  cacheTag: () => {},
  cacheLife: () => {},
}));

import {
  createCategory,
  deleteCategory,
  renameCategory,
  reorderCategories,
} from '@/lib/services/admin-categories';
import {
  createCategoryAction,
  deleteCategoryAction,
  renameCategoryAction,
  reorderCategoriesAction,
} from '@/app/admin/_actions/categories';
import { BizError } from '@/lib/http';
import { CATEGORIES_TAG } from '@/lib/cache/categories';

const NAME_TAKEN = '分類名稱已經存在';
const HAS_PRODUCTS = '這個分類底下還有商品，不能刪除';
const NOT_FOUND = '找不到這個分類';
const FORBIDDEN = { code: 403, message: '沒有權限', data: null };

/** service 丟的 BizError → { status, message }；成功回 'ok' */
async function outcome(p: Promise<unknown>) {
  try {
    await p;
    return 'ok';
  } catch (e) {
    if (e instanceof BizError) return { status: e.status, message: e.message };
    throw e;
  }
}

function form(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

async function categoryRows() {
  return prisma.category.findMany({ orderBy: { id: 'asc' }, select: { id: true, name: true, sortOrder: true } });
}

beforeEach(async () => {
  await resetDb();
  sessionCookie = undefined;
  nextCache.refresh.mockReset();
  nextCache.updateTag.mockReset();
});

describe('新增分類', () => {
  it('R2c 新增成功：存去掉前後空白的名稱，排在最後面', async () => {
    await seedCategory('咖啡豆', 1);
    await seedCategory('濾掛', 5);

    const created = await createCategory({ name: '器材' });

    expect(created).toEqual({ id: expect.any(Number), name: '器材', sortOrder: 6 });
    expect((await categoryRows()).map((c) => c.name)).toEqual(['咖啡豆', '濾掛', '器材']);
  });

  it('AC-15 「器材」已經存在，新增「器材」→ 409 分類名稱已經存在', async () => {
    await seedCategory('器材');

    expect(await outcome(createCategory({ name: '器材' }))).toEqual({ status: 409, message: NAME_TAKEN });
    expect(await prisma.category.count()).toBe(1);
  });

  it('AC-15 「器材」已經存在，透過 action 新增「 器材 」（前後有空白）→ 409 分類名稱已經存在', async () => {
    await seedCategory('器材');
    const admin = await createUser({ role: 'ADMIN' });
    sessionCookie = await signToken(admin);

    const res = await createCategoryAction(null, form({ name: ' 器材 ' }));

    expect(res).toEqual({ code: 409, message: NAME_TAKEN, data: null });
    expect(await prisma.category.count()).toBe(1);
  });

  it('AC-33 「Kettle」已經存在，新增「kettle」→ 成功（大小寫不同算不同）', async () => {
    await seedCategory('Kettle');

    expect(await outcome(createCategory({ name: 'kettle' }))).toBe('ok');
    expect((await categoryRows()).map((c) => c.name)).toEqual(['Kettle', 'kettle']);
  });

  it('AC-33 同時新增同一個名稱 → 一個成功、一個 409 分類名稱已經存在，沒有 500', async () => {
    const results = await Promise.all([createCategory({ name: '器材' }), createCategory({ name: '器材' })].map(outcome));

    expect(results.filter((r) => r === 'ok')).toHaveLength(1);
    expect(results.filter((r) => r !== 'ok')).toEqual([{ status: 409, message: NAME_TAKEN }]);
    expect(await prisma.category.count()).toBe(1);
  });
});

describe('改分類名稱', () => {
  it('R2c 改名成功，存去掉前後空白的名稱', async () => {
    const c = await seedCategory('器材');

    expect(await renameCategory({ id: c.id, name: '沖煮器材' })).toEqual({ id: c.id, name: '沖煮器材', sortOrder: 0 });
    expect((await categoryRows())[0].name).toBe('沖煮器材');
  });

  it('R2c 改成跟自己一樣的名稱 → 成功（不算重複）', async () => {
    const c = await seedCategory('器材');
    expect(await outcome(renameCategory({ id: c.id, name: '器材' }))).toBe('ok');
  });

  it('AC-15 改成別的分類已經在用的名稱 → 409 分類名稱已經存在，名稱不變', async () => {
    await seedCategory('器材');
    const beans = await seedCategory('咖啡豆');

    expect(await outcome(renameCategory({ id: beans.id, name: '器材' }))).toEqual({ status: 409, message: NAME_TAKEN });
    expect((await categoryRows()).map((c) => c.name)).toEqual(['器材', '咖啡豆']);
  });

  it('AC-33 改成只差大小寫的名稱 → 成功', async () => {
    await seedCategory('Kettle');
    const other = await seedCategory('壺');
    expect(await outcome(renameCategory({ id: other.id, name: 'KETTLE' }))).toBe('ok');
  });

  it('R2c 不存在的分類 → 404 找不到這個分類', async () => {
    expect(await outcome(renameCategory({ id: 999, name: '器材' }))).toEqual({ status: 404, message: NOT_FOUND });
  });
});

describe('刪除分類', () => {
  it('AC-15 刪除底下有 1 個下架商品的分類 → 409 這個分類底下還有商品，不能刪除；分類還在', async () => {
    const c = await seedCategory('器材');
    await createProduct({ categoryId: c.id, name: '手沖壺', status: 'OFF_SHELF' });

    expect(await outcome(deleteCategory({ id: c.id }))).toEqual({ status: 409, message: HAS_PRODUCTS });
    expect(await prisma.category.count()).toBe(1);
  });

  it('AC-15 透過 action 刪除底下有上架商品的分類 → 409，分類還在', async () => {
    const c = await seedCategory('器材');
    await createProduct({ categoryId: c.id, name: '手沖壺' });
    const admin = await createUser({ role: 'ADMIN' });
    sessionCookie = await signToken(admin);

    const res = await deleteCategoryAction(null, form({ id: String(c.id) }));

    expect(res).toEqual({ code: 409, message: HAS_PRODUCTS, data: null });
    expect(await prisma.category.count()).toBe(1);
  });

  it('R2c 沒有商品的分類 → 刪除成功', async () => {
    const c = await seedCategory('器材');
    const keep = await seedCategory('咖啡豆');

    expect(await deleteCategory({ id: c.id })).toBeNull();
    expect((await categoryRows()).map((r) => r.id)).toEqual([keep.id]);
  });

  it('R2c 不存在的分類 → 404 找不到這個分類', async () => {
    expect(await outcome(deleteCategory({ id: 999 }))).toEqual({ status: 404, message: NOT_FOUND });
  });
});

describe('分類排序', () => {
  it('R2c 照送來的順序重排 sortOrder', async () => {
    const a = await seedCategory('咖啡豆', 1);
    const b = await seedCategory('濾掛', 2);
    const c = await seedCategory('器材', 3);

    const result = await reorderCategories({ ids: [c.id, a.id, b.id] });

    expect(result.map((r) => r.name)).toEqual(['器材', '咖啡豆', '濾掛']);
    expect(await categoryRows()).toEqual([
      { id: a.id, name: '咖啡豆', sortOrder: 2 },
      { id: b.id, name: '濾掛', sortOrder: 3 },
      { id: c.id, name: '器材', sortOrder: 1 },
    ]);
  });

  it('R2c 清單跟目前的分類對不上（少一個、多一個不存在的）→ 400 資料格式不正確，順序不變', async () => {
    const a = await seedCategory('咖啡豆', 1);
    const b = await seedCategory('濾掛', 2);
    const before = await categoryRows();

    expect(await outcome(reorderCategories({ ids: [b.id] }))).toEqual({ status: 400, message: '資料格式不正確' });
    expect(await outcome(reorderCategories({ ids: [b.id, a.id, 999] }))).toEqual({
      status: 400,
      message: '資料格式不正確',
    });
    expect(await categoryRows()).toEqual(before);
  });
});

describe('action 成功後清分類快取（002 AC-08；plan §3.8.2）', () => {
  it('R2c ADMIN 新增、改名、排序、刪除 → 200，每次都 updateTag(categories) 和 refresh()', async () => {
    const admin = await createUser({ role: 'ADMIN' });
    sessionCookie = await signToken(admin);

    const created = await createCategoryAction(null, form({ name: ' 器材 ' }));
    expect(created).toEqual({ code: 200, message: 'OK', data: { id: expect.any(Number), name: '器材', sortOrder: 1 } });
    const id = String(created!.data!.id);

    expect((await renameCategoryAction(null, form({ id, name: '沖煮器材' })))?.code).toBe(200);
    expect((await reorderCategoriesAction(null, form({ ids: id })))?.code).toBe(200);
    expect(await deleteCategoryAction(null, form({ id }))).toEqual({ code: 200, message: 'OK', data: null });

    expect(nextCache.updateTag).toHaveBeenCalledTimes(4);
    expect(nextCache.updateTag.mock.calls.every(([tag]) => tag === CATEGORIES_TAG)).toBe(true);
    expect(nextCache.refresh).toHaveBeenCalledTimes(4);
    expect(await prisma.category.count()).toBe(0);
  });

  it('R2c 失敗（409）→ 不清快取', async () => {
    await seedCategory('器材');
    const admin = await createUser({ role: 'ADMIN' });
    sessionCookie = await signToken(admin);

    await createCategoryAction(null, form({ name: '器材' }));

    expect(nextCache.updateTag).not.toHaveBeenCalled();
  });
});

describe('AC-07 不是 ADMIN 呼叫分類的 action → 403 沒有權限，分類表不變', () => {
  type Caller = { label: string; login: () => Promise<void> };
  const callers: Caller[] = [
    { label: '沒登入', login: async () => {} },
    {
      label: 'USER',
      login: async () => {
        sessionCookie = await signToken(await createUser({ role: 'USER' }));
      },
    },
  ];

  for (const caller of callers) {
    it(`AC-07 ${caller.label}：新增、改名、刪除、排序都回 403，資料沒變、沒清快取`, async () => {
      const a = await seedCategory('咖啡豆', 1);
      const b = await seedCategory('濾掛', 2);
      await caller.login();
      const before = await categoryRows();

      const results = [
        await createCategoryAction(null, form({ name: '器材' })),
        await renameCategoryAction(null, form({ id: String(a.id), name: '改掉了' })),
        await deleteCategoryAction(null, form({ id: String(b.id) })),
        await reorderCategoriesAction(null, form({ ids: `${b.id},${a.id}` })),
      ];

      expect(results).toEqual([FORBIDDEN, FORBIDDEN, FORBIDDEN, FORBIDDEN]);
      expect(await categoryRows()).toEqual(before);
      expect(nextCache.updateTag).not.toHaveBeenCalled();
      expect(nextCache.refresh).not.toHaveBeenCalled();
    });
  }
});

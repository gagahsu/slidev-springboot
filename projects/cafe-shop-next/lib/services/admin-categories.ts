// 後台的分類管理（規格 006 R2c；plan §2、§3.9）。Server Action（app/admin/_actions/categories.ts）呼叫這裡（constitution §2）。
// - 名稱：zod（lib/validation/admin.ts 的 categoryName）已經去掉前後空白，這裡直接存。
//   唯一性交給資料庫的 categories.name unique：比對的是存進去的值，所以「 器材 」撞「器材」（AC-15）、
//   「Kettle」和「kettle」不撞（AC-33）。不先查再寫：同時新增同一個名稱時，後到的撞 unique（P2002）→ 409，不是 500。
// - 刪除：底下還有商品（含下架的）→ 409。外鍵是 Restrict，所以「檢查完、刪除前剛好有人建了商品」也會被資料庫擋下（P2003）→ 同一句 409。
// - 快取：分類有 'use cache'（lib/cache/categories.ts），清快取（updateTag）是 action 的事，service 不碰 next/cache。
import { prisma } from '@/lib/db';
import { ADMIN_MESSAGES as M } from '@/lib/admin/messages';
import { Prisma } from '@/lib/generated/prisma/client';
import { BizError } from '@/lib/http';
import type { Category } from '@/lib/types';
import type {
  CreateCategoryInput,
  DeleteCategoryInput,
  RenameCategoryInput,
  ReorderCategoriesInput,
} from '@/lib/validation/admin';

const categorySelect = { id: true, name: true, sortOrder: true } satisfies Prisma.CategorySelect;

/** 只看 code，不看 meta（driver adapter 的格式不同，001 plan §3.2） */
function prismaCode(e: unknown): string | undefined {
  return e instanceof Prisma.PrismaClientKnownRequestError ? e.code : undefined;
}

/** categories 只有 name 一個 unique（id 是自動產生的），所以 P2002 一定是名稱重複 */
function rethrowNameTaken(e: unknown): never {
  if (prismaCode(e) === 'P2002') throw new BizError(409, M.categoryNameTaken);
  throw e;
}

/** 新增分類，排在最後面（sortOrder = 目前最大 + 1） */
export async function createCategory(input: CreateCategoryInput): Promise<Category> {
  const { _max } = await prisma.category.aggregate({ _max: { sortOrder: true } });
  try {
    return await prisma.category.create({
      data: { name: input.name, sortOrder: (_max.sortOrder ?? 0) + 1 },
      select: categorySelect,
    });
  } catch (e) {
    rethrowNameTaken(e);
  }
}

/** 改名；改成自己原本的名稱不算重複 */
export async function renameCategory(input: RenameCategoryInput): Promise<Category> {
  try {
    return await prisma.category.update({ where: { id: input.id }, data: { name: input.name }, select: categorySelect });
  } catch (e) {
    if (prismaCode(e) === 'P2025') throw new BizError(404, M.categoryNotFound);
    rethrowNameTaken(e);
  }
}

/** 刪除；底下還有商品（含下架）→ 409 */
export async function deleteCategory(input: DeleteCategoryInput): Promise<null> {
  const category = await prisma.category.findUnique({ where: { id: input.id }, select: { id: true } });
  if (!category) throw new BizError(404, M.categoryNotFound);

  // 下架的商品也算（R2c）：不加 status 條件
  if ((await prisma.product.count({ where: { categoryId: input.id } })) > 0) {
    throw new BizError(409, M.categoryHasProducts);
  }

  try {
    const { count } = await prisma.category.deleteMany({ where: { id: input.id } });
    if (count === 0) throw new BizError(404, M.categoryNotFound); // 同時被另一個管理員刪掉了
  } catch (e) {
    if (prismaCode(e) === 'P2003') throw new BizError(409, M.categoryHasProducts);
    throw e;
  }
  return null;
}

/**
 * 重排：ids 是**全部**分類的新順序，sortOrder 依序寫成 1、2、3…。
 * 清單跟目前的分類對不上（少了、多了不存在的；例如另一個分頁剛新增或刪除了分類）→ 400 資料格式不正確，一筆都不改。
 */
export async function reorderCategories(input: ReorderCategoriesInput): Promise<Category[]> {
  return prisma.$transaction(async (tx) => {
    // 鎖住全部分類：兩個管理員同時排序時排隊，不會交錯寫出混在一起的順序
    const rows = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM categories ORDER BY id FOR UPDATE`;
    const current = new Set(rows.map((r) => r.id));
    if (current.size !== input.ids.length || input.ids.some((id) => !current.has(id))) {
      throw new BizError(400, M.badRequest);
    }
    for (const [i, id] of input.ids.entries()) {
      await tx.category.update({ where: { id }, data: { sortOrder: i + 1 } });
    }
    return tx.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], select: categorySelect });
  });
}

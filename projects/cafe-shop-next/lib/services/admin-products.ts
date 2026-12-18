// 後台的商品與規格（規格 006 R1、R2、R2a、R2c；plan §3.2、§3.3）。Server Action（app/admin/_actions/products.ts）呼叫這裡（constitution §2）。
// - 輸入已經過 lib/validation/admin.ts（欄位上限、貨號去空白轉大寫、已有規格沒有 stock 欄位）。
// - 改商品**不碰 stock**：庫存只由 setVariantStock 用條件式更新改（R2b、plan §3.2）。
// - 會改到 products、product_variants 兩張表，整段一個交易（constitution §3）；minPrice 在同一個交易重算（002 R4）。
// - 圖片（setProductImage）：檔案存在 lib/images/store.ts 的圖片空間，資料庫只存網址（plan §3.5.3）。
// - 一個交易裡要寫好幾個規格列時，依 variantId 由小到大寫，跟下單、取消同一個順序，避免死結（plan §3.2 第 5 點）。
// - 快取：前台的商品沒有 'use cache'，下一次請求就會讀到新資料，不用清快取（plan §3.8.2）。
//   **以後如果替商品列表加 'use cache'，這裡的每個 action 都要加 updateTag。**
import { randomUUID } from 'node:crypto';
import { prisma } from '@/lib/db';
import { ADMIN_MESSAGES as M } from '@/lib/admin/messages';
import { MAX_IMAGE_BYTES } from '@/lib/images/limits';
import { IMAGE_CONTENT_TYPES, sniffImageType } from '@/lib/images/sniff';
import { getImageStore } from '@/lib/images/store';
import { Prisma } from '@/lib/generated/prisma/client';
import { BizError } from '@/lib/http';
import type { AdminProduct, AdminProductListItem, AdminVariant, ProductStatus } from '@/lib/types';
import type {
  CreateProductInput,
  EditVariantInput,
  ExistingVariantInput,
  NewVariantInput,
  ProductIdInput,
  SetVariantStockInput,
  UpdateProductInput,
  UploadProductImageInput,
} from '@/lib/validation/admin';

type Tx = Prisma.TransactionClient;
type Db = Tx | typeof prisma;

/** 只看 code，不看 meta（driver adapter 的格式不同，001 plan §3.2） */
function prismaCode(e: unknown): string | undefined {
  return e instanceof Prisma.PrismaClientKnownRequestError ? e.code : undefined;
}

const adminProductSelect = {
  id: true,
  name: true,
  categoryId: true,
  description: true,
  status: true,
  minPrice: true,
  imageUrl: true,
  category: { select: { name: true } },
  variants: {
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: { id: true, name: true, sku: true, price: true, stock: true, sortOrder: true },
  },
} satisfies Prisma.ProductSelect;

type AdminProductRow = Prisma.ProductGetPayload<{ select: typeof adminProductSelect }>;

function toAdminProduct(row: AdminProductRow): AdminProduct {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    description: row.description,
    status: row.status,
    minPrice: row.minPrice,
    imageUrl: row.imageUrl,
    variants: row.variants.map((v) => ({ id: v.id, name: v.name, sku: v.sku, price: v.price, stock: v.stock, sortOrder: v.sortOrder })),
  };
}

async function readAdminProduct(db: Db, id: number): Promise<AdminProduct> {
  const row = await db.product.findUnique({ where: { id }, select: adminProductSelect });
  if (!row) throw new BizError(404, M.productNotFound);
  return toAdminProduct(row);
}

/** 後台商品列表：含下架的商品，依排序、id */
export async function listAdminProducts(): Promise<AdminProductListItem[]> {
  const rows = await prisma.product.findMany({
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      name: true,
      categoryId: true,
      status: true,
      minPrice: true,
      imageUrl: true,
      category: { select: { name: true } },
      variants: { where: { deletedAt: null }, select: { stock: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    categoryId: r.categoryId,
    categoryName: r.category.name,
    status: r.status,
    minPrice: r.minPrice,
    variantCount: r.variants.length,
    totalStock: r.variants.reduce((sum, v) => sum + v.stock, 0),
    imageUrl: r.imageUrl,
  }));
}

/** 後台編輯頁：含下架的商品；只列沒被刪除的規格。找不到 → 404 找不到這個商品 */
export async function getAdminProduct(id: number): Promise<AdminProduct> {
  return readAdminProduct(prisma, id);
}

/** 清單裡自己重複的第一個貨號（貨號已經整理過），沒有就 undefined */
function firstDuplicateSku(skus: string[]): string | undefined {
  const seen = new Set<string>();
  for (const sku of skus) {
    if (seen.has(sku)) return sku;
    seen.add(sku);
  }
  return undefined;
}

/** 這些貨號裡，第一個（清單順序）已經在資料庫的（含已刪除的規格、別的商品的規格）；沒有就 undefined */
async function firstTakenSku(db: Db, skus: string[]): Promise<string | undefined> {
  if (skus.length === 0) return undefined;
  const rows = await db.productVariant.findMany({ where: { sku: { in: skus } }, select: { sku: true } });
  const taken = new Set(rows.map((v) => v.sku));
  return skus.find((s) => taken.has(s));
}

async function assertCategoryExists(tx: Tx, categoryId: number): Promise<void> {
  const category = await tx.category.findUnique({ where: { id: categoryId }, select: { id: true } });
  if (!category) throw new BizError(404, M.categoryNotFound);
}

/** 沒被刪除的規格裡最低價（002 R4）；在同一個交易裡算 */
async function recomputeMinPrice(tx: Tx, productId: number): Promise<number> {
  const { _min } = await tx.productVariant.aggregate({ where: { productId, deletedAt: null }, _min: { price: true } });
  // 每個商品至少一個沒被刪除的規格（R2；zod 擋空清單），所以一定有值
  if (_min.price === null) throw new Error(`商品 ${productId} 沒有沒被刪除的規格`);
  return _min.price;
}

/**
 * 交易外的錯誤轉換（交易已經 rollback）：
 * - P2002（product_variants.sku unique；products 沒有別的 unique）：同時有人搶同一個貨號、都通過了 findMany 的檢查，
 *   後到的撞 unique。再查一次是哪一個貨號被用掉 → 409（不能變成 500）。
 * - P2003（products.category_id 外鍵）：檢查完分類之後，分類剛好被刪掉 → 404 找不到這個分類。
 */
async function rethrowWriteConflict(e: unknown, newSkus: string[]): Promise<never> {
  const code = prismaCode(e);
  if (code === 'P2002') {
    const sku = (await firstTakenSku(prisma, newSkus)) ?? newSkus[0];
    throw new BizError(409, M.skuTaken(sku));
  }
  if (code === 'P2003') throw new BizError(404, M.categoryNotFound);
  throw e;
}

/** 新增商品與規格（R2、R2a；AC-01）。任何一步失敗整個 rollback，商品不會建立 */
export async function createProduct(input: CreateProductInput): Promise<AdminProduct> {
  const skus = input.variants.map((v) => v.sku);
  const dup = firstDuplicateSku(skus);
  if (dup !== undefined) throw new BizError(409, M.skuTaken(dup));

  try {
    return await prisma.$transaction(async (tx) => {
      await assertCategoryExists(tx, input.categoryId);
      const taken = await firstTakenSku(tx, skus);
      if (taken !== undefined) throw new BizError(409, M.skuTaken(taken));

      const product = await tx.product.create({
        data: {
          categoryId: input.categoryId,
          name: input.name,
          description: input.description,
          minPrice: Math.min(...input.variants.map((v) => v.price)),
          // 新規格的初始庫存直接寫：還沒有人能買它（plan §3.2 第 3 點）
          variants: {
            create: input.variants.map((v, i) => ({ name: v.name, sku: v.sku, price: v.price, stock: v.stock, sortOrder: i })),
          },
        },
        select: { id: true },
      });
      return readAdminProduct(tx, product.id);
    });
  } catch (e) {
    return rethrowWriteConflict(e, skus);
  }
}

const isExisting = (v: EditVariantInput): v is ExistingVariantInput => 'id' in v;

/**
 * 修改商品與規格清單（R2、R2a；AC-11、AC-12、AC-32；plan §3.3）。一個交易：
 * 1. 鎖商品列（FOR UPDATE）：同一個商品同時被兩個管理員編輯時排隊。找不到 → 404 找不到這個商品。
 * 2. 分類要存在，否則 404 找不到這個分類。
 * 3. 有 id 的規格：要屬於這個商品、沒被刪除、清單裡不重複，貨號要跟資料庫一樣（建立後不能改）→ 否則 400 資料格式不正確。
 * 4. 貨號：清單裡自己重複 → 409；新規格的貨號已經在資料庫（含已刪除的）→ 409。
 * 5. 已有的規格依 variantId 由小到大：清單裡沒有的軟刪除、有的改名稱／價格／排序（**不碰 stock**）；再新增沒有 id 的。
 * 6. 重算 minPrice，跟名稱、分類、描述一起寫回商品。
 */
export async function updateProduct(input: UpdateProductInput): Promise<AdminProduct> {
  const newVariants = input.variants.filter((v): v is NewVariantInput => !isExisting(v));
  const newSkus = newVariants.map((v) => v.sku);

  try {
    return await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM products WHERE id = ${input.id} FOR UPDATE`;
      if (locked.length === 0) throw new BizError(404, M.productNotFound);

      await assertCategoryExists(tx, input.categoryId);

      const current = await tx.productVariant.findMany({
        where: { productId: input.id, deletedAt: null },
        orderBy: { id: 'asc' },
        select: { id: true, sku: true },
      });
      const currentById = new Map(current.map((v) => [v.id, v]));

      // 3. 有 id 的規格（正常畫面送不出錯的值，只有竄改的請求會碰到；不透露那個 id 屬於誰）
      const keepById = new Map<number, { v: ExistingVariantInput; sortOrder: number }>();
      input.variants.forEach((v, sortOrder) => {
        if (!isExisting(v)) return;
        const row = currentById.get(v.id);
        if (!row || keepById.has(v.id) || row.sku !== v.sku) throw new BizError(400, M.badRequest);
        keepById.set(v.id, { v, sortOrder });
      });

      // 4. 貨號
      const dup = firstDuplicateSku(input.variants.map((v) => v.sku));
      if (dup !== undefined) throw new BizError(409, M.skuTaken(dup));
      const taken = await firstTakenSku(tx, newSkus);
      if (taken !== undefined) throw new BizError(409, M.skuTaken(taken));

      // 5. 已有的規格：依 id 由小到大，更新或軟刪除（data 裡沒有 stock）
      const now = new Date();
      for (const { id } of current) {
        const keep = keepById.get(id);
        await tx.productVariant.update({
          where: { id },
          data: keep ? { name: keep.v.name, price: keep.v.price, sortOrder: keep.sortOrder } : { deletedAt: now },
        });
      }
      for (const [sortOrder, v] of input.variants.entries()) {
        if (isExisting(v)) continue;
        await tx.productVariant.create({
          data: { productId: input.id, name: v.name, sku: v.sku, price: v.price, stock: v.stock, sortOrder },
        });
      }

      // 6. 商品本身（同一個交易重算 minPrice，002 R4）
      await tx.product.update({
        where: { id: input.id },
        data: {
          name: input.name,
          categoryId: input.categoryId,
          description: input.description,
          minPrice: await recomputeMinPrice(tx, input.id),
        },
      });
      return readAdminProduct(tx, input.id);
    });
  } catch (e) {
    return rethrowWriteConflict(e, newSkus);
  }
}

/** 上架、下架（R1：商品不真的刪除，只能下架）。找不到 → 404 找不到這個商品 */
export async function setProductStatus(input: ProductIdInput, status: ProductStatus): Promise<AdminProduct> {
  const { count } = await prisma.product.updateMany({ where: { id: input.id }, data: { status } });
  if (count === 0) throw new BizError(404, M.productNotFound);
  return readAdminProduct(prisma, input.id);
}

const variantSelect = { id: true, name: true, sku: true, price: true, stock: true, sortOrder: true } satisfies Prisma.ProductVariantSelect;

/**
 * 改庫存（R2b；AC-13；plan §3.2）：管理員填「現在有幾包」，同時送來畫面上看到的數字 seenStock。
 * 只用一句條件式更新寫：目前的數字還是 seenStock 才改成 newStock。**不准**「讀出來、在記憶體比對、再整個存回去」。
 * - 同時有客人下單（扣庫存）、取消訂單（加回）、另一位管理員改過：那一列已經被鎖住或改掉，
 *   PostgreSQL（READ COMMITTED）等鎖放掉後用最新的數字重新比對 WHERE → 不等於 seenStock → count = 0，不會蓋掉別人的結果。
 * - count = 0 → 重新讀：規格不存在、已刪除、不屬於這個商品 → 404 找不到這個商品；否則 409，訊息帶目前的數字
 *   （只給店長參考；下一次送出還是要重新整理、帶新的 seenStock）。
 * 只改一張表的一列，不用交易。
 */
export async function setVariantStock(input: SetVariantStockInput): Promise<AdminVariant> {
  const where = { id: input.variantId, productId: input.productId, deletedAt: null };
  const { count } = await prisma.productVariant.updateMany({
    where: { ...where, stock: input.seenStock },
    data: { stock: input.newStock },
  });
  if (count === 0) {
    const current = await prisma.productVariant.findFirst({ where, select: { stock: true } });
    if (!current) throw new BizError(404, M.productNotFound);
    throw new BizError(409, M.stockChanged(current.stock));
  }
  // 讀回來給畫面顯示；這一刻可能又有人下單，所以回傳的是「現在」的數字，不一定等於 newStock
  const row = await prisma.productVariant.findFirst({ where, select: variantSelect });
  if (!row) throw new BizError(404, M.productNotFound);
  return row;
}

/**
 * 上傳、換商品圖片（R3；AC-02、AC-14、AC-38；plan §3.5.3）。不相信瀏覽器有沒有縮小，伺服器照這個順序檢查：
 * 1. 商品存在，否則 404 找不到這個商品（權限在 action 的 runAdminAction 已經檢查）。
 * 2. 有檔案（zod 把不是檔案、0 位元組的變成 null），否則 400 資料格式不正確。
 * 3. 大小 ≤ 2,097,152 位元組（剛好等於可以），否則 400 圖片不能超過 2 MB。先看 size，太大的不讀內容。
 * 4. 看檔案內容的開頭判斷型別（不看副檔名、不看瀏覽器送的 type），不是 jpg／png／webp → 400 圖片只能是 jpg、png 或 webp。
 * 伺服器不檢查像素大小（1600 像素是畫面縮小的目標，plan §3.5.3）。
 *
 * 存檔：檔名由伺服器產生 products/{productId}/{uuid}.{jpg|png|webp}（S10），contentType 用偵測到的型別。
 * 換圖：新圖存好 → 交易裡鎖商品列、讀舊網址、改 image_url → commit 後刪舊圖。
 * - 鎖商品列：同一個商品同時換兩次圖時排隊，兩邊讀到的舊網址不會是同一個（不然會刪錯、留下沒人用的圖）。
 * - 寫資料庫失敗：剛存的新圖刪掉（刪不掉只記 log），錯誤照樣丟出去。
 * - 刪舊圖失敗只記 log：多一張沒用的圖，不影響畫面。不覆寫同一個網址：CDN 可能還有舊的快取（plan §3.5.3）。
 */
export async function setProductImage(input: UploadProductImageInput): Promise<AdminProduct> {
  const exists = await prisma.product.findUnique({ where: { id: input.productId }, select: { id: true } });
  if (!exists) throw new BizError(404, M.productNotFound);

  const image = input.image;
  if (!image) throw new BizError(400, M.badRequest);
  if (image.size > MAX_IMAGE_BYTES) throw new BizError(400, M.imageTooLarge);
  const bytes = new Uint8Array(await image.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type) throw new BizError(400, M.imageTypeInvalid);

  const store = getImageStore();
  const newUrl = await store.put(`products/${input.productId}/${randomUUID()}.${type}`, bytes, IMAGE_CONTENT_TYPES[type]);

  let oldUrl: string | null;
  let product: AdminProduct;
  try {
    ({ oldUrl, product } = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ image_url: string | null }[]>`
        SELECT image_url FROM products WHERE id = ${input.productId} FOR UPDATE`;
      if (locked.length === 0) throw new BizError(404, M.productNotFound);
      await tx.product.update({ where: { id: input.productId }, data: { imageUrl: newUrl } });
      return { oldUrl: locked[0].image_url, product: await readAdminProduct(tx, input.productId) };
    }));
  } catch (e) {
    await deleteImageQuietly(newUrl, '寫資料庫失敗，刪掉剛存的圖片');
    throw e;
  }

  if (oldUrl && oldUrl !== newUrl) await deleteImageQuietly(oldUrl, '刪舊圖失敗');
  return product;
}

/** 刪圖片；失敗只記 log（網址是商品圖片，不含會員個資，S12） */
async function deleteImageQuietly(url: string, what: string): Promise<void> {
  try {
    await getImageStore().delete(url);
  } catch (e) {
    console.error(`[admin-products] ${what}：${url}`, e);
  }
}

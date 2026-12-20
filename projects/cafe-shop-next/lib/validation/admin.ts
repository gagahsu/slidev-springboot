// 後台的欄位規則（規格 006 R2a、R2c、R2d、R7、錯誤訊息表；plan §3.9）。
// - 每個欄位一個 schema；表單的整體 schema（商品、分類、出貨、取消…）在各任務用這些欄位組起來，
//   z.object 的欄位順序照畫面上的欄位順序（規格「一次只回第一個錯誤」）。
// - 文字欄位：檢查順序 型別 → NUL → 沒填 → 上限（plan §3.9）。去掉前後空白後才算字數、才儲存；
//   字數用 code point（[...s].length）算，跟 PostgreSQL VARCHAR 一樣，emoji 算 1 字。
// - 欄位沒給（undefined）當作沒填；型別不對、含 NUL 字元 → 資料格式不正確（比照 001 R8a）。
// - 數字欄位收表單的字串（也收 number）：去掉前後空白後只能是數字，不收小數、負號、指數、千分位。
import { z } from 'zod';
import { ADMIN_MESSAGES as M } from '@/lib/admin/messages';
import { addDaysToDateKey, taipeiDateKey } from '@/lib/orders/time';
import { FULFILLMENT_METHODS } from '@/lib/validation/orders';

export const PRODUCT_NAME_MAX = 50;
export const PRODUCT_DESCRIPTION_MAX = 2000;
export const VARIANT_NAME_MAX = 30;
export const PRICE_MIN = 1;
export const PRICE_MAX = 100_000;
export const STOCK_MIN = 0;
export const STOCK_MAX = 9_999;
export const CATEGORY_NAME_MAX = 20;
export const CANCEL_REASON_MAX = 100;
/** 報表區間最多幾天（含頭尾，R7） */
export const REPORT_RANGE_MAX_DAYS = 366;
/** 報表沒選區間時：今天往前 30 天（含今天，R7） */
export const REPORT_DEFAULT_DAYS = 30;

const SKU_PATTERN = /^[A-Za-z0-9-]{1,30}$/;
const TRACKING_NO_PATTERN = /^[A-Za-z0-9-]{1,30}$/;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DIGITS = /^\d+$/;
/** PostgreSQL integer 的上限：id 超過這個數字一定不存在，也不能拿去查 */
const INT4_MAX = 2_147_483_647;

/** 以 code point 計算長度（一個中文字、一個 emoji 都算 1） */
const charCount = (s: string) => [...s].length;

/** 字串欄位：沒給 → requiredMessage；型別不對 → 資料格式不正確 */
const text = (requiredMessage: string) =>
  z.string({ error: (iss) => (iss.input === undefined ? requiredMessage : M.badRequest) });

/** 含 NUL 字元 → 資料格式不正確（R2d；PostgreSQL 存不進 \u0000）。abort：不再檢查這個欄位的其他規則 */
const noNul = [(s: string) => !s.includes('\u0000'), { error: M.badRequest, abort: true }] as const;

/** 必填、去掉前後空白後 1～max 字 */
const requiredText = (requiredMessage: string, max: number, tooLongMessage: string) =>
  text(requiredMessage)
    .trim()
    .refine(...noNul)
    .min(1, { error: requiredMessage, abort: true })
    .refine((s) => charCount(s) <= max, { error: tooLongMessage });

/**
 * 整數欄位（價格、庫存）：表單的字串或 number；不是 min～max 的整數（含沒給、空白）→ message；
 * 型別不對（File 等）→ 資料格式不正確。
 */
const intInRange = (min: number, max: number, message: string) =>
  z.unknown().transform((v, ctx): number => {
    if (v !== undefined && typeof v !== 'string' && typeof v !== 'number') {
      ctx.issues.push({ code: 'custom', message: M.badRequest, input: v });
      return z.NEVER;
    }
    const s = typeof v === 'number' ? String(v) : (v ?? '').trim();
    const n = DIGITS.test(s) ? Number(s) : NaN;
    if (!Number.isSafeInteger(n) || n < min || n > max) {
      ctx.issues.push({ code: 'custom', message, input: v });
      return z.NEVER;
    }
    return n;
  });

// ───────────── 商品與規格（R2、R2a、R2d） ─────────────

export const productName = requiredText(M.productNameRequired, PRODUCT_NAME_MAX, M.productNameTooLong);

/** 選填：沒給、null、只有空白 → null */
export const productDescription = z
  .string({ error: M.badRequest })
  .trim()
  .refine(...noNul)
  .refine((s) => charCount(s) <= PRODUCT_DESCRIPTION_MAX, { error: M.descriptionTooLong })
  .nullish()
  .transform((s) => (s ? s : null));

/**
 * 商品的分類（R2c：一定要選）：沒給、空白、不是正整數 → 請選擇分類；型別不對 → 資料格式不正確。
 * 分類存不存在由 service 查（404 找不到這個分類）。
 */
export const categoryId = z.unknown().transform((v, ctx): number => {
  if (v !== undefined && typeof v !== 'string' && typeof v !== 'number') {
    ctx.issues.push({ code: 'custom', message: M.badRequest, input: v });
    return z.NEVER;
  }
  const s = typeof v === 'number' ? String(v) : (v ?? '').trim();
  const n = DIGITS.test(s) ? Number(s) : NaN;
  if (!Number.isSafeInteger(n) || n < 1) {
    ctx.issues.push({ code: 'custom', message: M.categoryRequired, input: v });
    return z.NEVER;
  }
  if (n > INT4_MAX) {
    ctx.issues.push({ code: 'custom', message: M.badRequest, input: v });
    return z.NEVER;
  }
  return n;
});

export const variantName = requiredText(M.variantNameRequired, VARIANT_NAME_MAX, M.variantNameTooLong);

export const price = intInRange(PRICE_MIN, PRICE_MAX, M.priceInvalid);

/** 管理員輸入的庫存（新規格的初始值、改庫存的新數字）。取消訂單加回庫存可能超過 9,999，那不經過這裡 */
export const stock = intInRange(STOCK_MIN, STOCK_MAX, M.stockInvalid);

/** 貨號整理（R2a）：去掉前後空白、英文轉大寫。比對與儲存都用整理後的值 */
export function normalizeSku(s: string): string {
  return s.trim().toUpperCase();
}

/**
 * 貨號（R2a）：去掉前後空白後必須是 1～30 個英文、數字或「-」，再轉大寫。
 * 先檢查原本的字元再轉大寫：避免 `ß` 之類轉大寫後變成英文字母的字元混進來。
 */
export const sku = text(M.skuInvalid)
  .refine(...noNul)
  .trim()
  .regex(SKU_PATTERN, { error: M.skuInvalid })
  .transform(normalizeSku);

// ───────────── 分類（R2c） ─────────────

/** 存去掉前後空白後的值：「 器材 」跟「器材」撞到 unique（AC-15）；大小寫不同算不同（AC-33） */
export const categoryName = requiredText(M.categoryNameRequired, CATEGORY_NAME_MAX, M.categoryNameTooLong);

/** 正整數字串 → number；超過 PostgreSQL integer 也算不合法（不能拿去查） */
function parseId(v: unknown): number | null {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  const s = typeof v === 'number' ? String(v) : v.trim();
  const n = DIGITS.test(s) ? Number(s) : NaN;
  return Number.isSafeInteger(n) && n >= 1 && n <= INT4_MAX ? n : null;
}

/**
 * 畫面上的隱藏欄位帶的 id（分類、商品、規格…）：不是正整數 → 資料格式不正確。
 * 正常畫面送不出錯的值，只有竄改的請求會碰到。
 */
export const entityId = z.unknown().transform((v, ctx): number => {
  const n = parseId(v);
  if (n === null) {
    ctx.issues.push({ code: 'custom', message: M.badRequest, input: v });
    return z.NEVER;
  }
  return n;
});

/** 分類的排序：逗號分隔的分類 id（新的順序），例如 `3,1,2`；不能重複、不能空 */
export const categoryIdList = z.unknown().transform((v, ctx): number[] => {
  const parts = typeof v === 'string' ? v.split(',') : [];
  const ids = parts.map(parseId);
  if (ids.length === 0 || ids.some((n) => n === null) || new Set(ids).size !== ids.length) {
    ctx.issues.push({ code: 'custom', message: M.badRequest, input: v });
    return z.NEVER;
  }
  return ids as number[];
});

export const createCategoryInput = z.object({ name: categoryName });
export const renameCategoryInput = z.object({ id: entityId, name: categoryName });
export const deleteCategoryInput = z.object({ id: entityId });
export const reorderCategoriesInput = z.object({ ids: categoryIdList });

export type CreateCategoryInput = z.output<typeof createCategoryInput>;
export type RenameCategoryInput = z.output<typeof renameCategoryInput>;
export type DeleteCategoryInput = z.output<typeof deleteCategoryInput>;
export type ReorderCategoriesInput = z.output<typeof reorderCategoriesInput>;

// ───────────── 商品表單（R2、R2a、R2d；plan §3.3） ─────────────
// 畫面上的欄位順序：商品名稱 → 分類 → 描述 → 規格清單（每一列：規格名稱 → 貨號 → 價格 → 庫存）。
// z.object 的欄位照這個順序寫，「一次只回第一個錯誤」才會是畫面上最前面的那一個。
// 規格清單放在一個隱藏欄位 `variants`，內容是 JSON 陣列（runAdminAction 的同名欄位只取第一個，清單要自己處理）。

/** 一個商品最多幾個規格（規格 v2.2 R2d；006 T16） */
const MAX_VARIANTS = 50;

/** 規格清單的隱藏欄位：沒給、空字串 → 當作空清單；不是 JSON 陣列、元素不是物件 → 資料格式不正確；超過 50 個 → 資料格式不正確 */
const variantList = <T extends z.ZodType>(row: T) =>
  z
    .unknown()
    .transform((v, ctx): unknown[] => {
      if (v === undefined || (typeof v === 'string' && v.trim() === '')) return [];
      if (typeof v !== 'string') {
        ctx.issues.push({ code: 'custom', message: M.badRequest, input: v });
        return z.NEVER;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(v);
      } catch {
        parsed = undefined;
      }
      if (!Array.isArray(parsed) || parsed.some((x) => x === null || typeof x !== 'object' || Array.isArray(x))) {
        ctx.issues.push({ code: 'custom', message: M.badRequest, input: v });
        return z.NEVER;
      }
      return parsed;
    })
    .pipe(z.array(row).min(1, { error: M.variantsRequired }).max(MAX_VARIANTS, { error: M.badRequest }));

/** 新增的規格：名稱、貨號、價格、初始庫存（還沒有人能買它，直接寫；plan §3.2 第 3 點） */
const newVariantRow = z.object({ name: variantName, sku, price, stock });

/** 規格列上的 id：沒給、null、空字串 → 新的規格；有給就要是正整數，否則資料格式不正確 */
const optionalVariantId = z.unknown().transform((v, ctx): number | undefined => {
  if (v === undefined || v === null || v === '') return undefined;
  const n = parseId(v);
  if (n === null) {
    ctx.issues.push({ code: 'custom', message: M.badRequest, input: v });
    return z.NEVER;
  }
  return n;
});

/**
 * 修改商品時的規格列（R2）：
 * - 有 id：更新名稱、價格、排序；貨號只拿來核對（建立後不能改，R2a）；**沒有 stock**，送來也丟掉（R2b、plan §3.2 第 1 點）。
 * - 沒有 id：新增，要有初始庫存。
 */
const editVariantRow = z
  .object({ id: optionalVariantId.optional(), name: variantName, sku, price, stock: z.unknown().optional() })
  .transform((v, ctx): EditVariantInput => {
    if (v.id !== undefined) return { id: v.id, name: v.name, sku: v.sku, price: v.price };
    const parsed = stock.safeParse(v.stock);
    if (!parsed.success) {
      ctx.issues.push({ code: 'custom', message: parsed.error.issues[0]?.message ?? M.stockInvalid, input: v.stock });
      return z.NEVER;
    }
    return { name: v.name, sku: v.sku, price: v.price, stock: parsed.data };
  });

export type NewVariantInput = { name: string; sku: string; price: number; stock: number };
export type ExistingVariantInput = { id: number; name: string; sku: string; price: number };
export type EditVariantInput = ExistingVariantInput | NewVariantInput;

export const createProductInput = z.object({
  name: productName,
  categoryId,
  description: productDescription,
  variants: variantList(newVariantRow),
});

export const updateProductInput = z.object({
  id: entityId,
  name: productName,
  categoryId,
  description: productDescription,
  variants: variantList(editVariantRow),
});

/** 上架、下架：只收商品 id（狀態由 action 決定，不從表單收，plan §3.1 S3） */
export const productIdInput = z.object({ id: entityId });

/**
 * 改庫存（R2b、plan §3.2）：畫面帶著看到的數字 seenStock（隱藏欄位）和新的數字 newStock。
 * - productId、variantId、seenStock 是隱藏欄位：不是正確的值 → 資料格式不正確（正常畫面送不出來）。
 *   seenStock 只要是 0 以上的整數：取消訂單加回庫存可能讓目前的數字超過 9,999（plan §3.9）。
 * - newStock 是管理員填的：0～9,999 的整數，否則 庫存要是 0 到 9,999 的整數（AC-34）。
 */
export const setVariantStockInput = z.object({
  productId: entityId,
  variantId: entityId,
  seenStock: z.unknown().transform((v, ctx): number => {
    const s = typeof v === 'number' ? String(v) : typeof v === 'string' ? v.trim() : '';
    const n = DIGITS.test(s) ? Number(s) : NaN;
    if (!Number.isSafeInteger(n) || n > INT4_MAX) {
      ctx.issues.push({ code: 'custom', message: M.badRequest, input: v });
      return z.NEVER;
    }
    return n;
  }),
  newStock: stock,
});

/**
 * 上傳商品圖片（R3、plan §3.5.3）：商品 id + 檔案。
 * 這裡只整理型別：不是檔案、空的檔案（畫面沒選檔時瀏覽器會送 0 位元組的檔案）→ null。
 * 「沒有檔案」「太大」「不是 jpg／png／webp」由 setProductImage 依 plan 的順序檢查（商品存在要先檢查）。
 * 檔名、瀏覽器送的 type 都不收：伺服器看檔案內容判斷型別、自己產生檔名（S10）。
 */
export const uploadProductImageInput = z.object({
  productId: entityId,
  // .optional()：沒有這個欄位時 zod 4 不會因為 transform 而把它當成必填（要交給 service 回 資料格式不正確）
  image: z
    .unknown()
    .optional()
    .transform((v): Blob | null => (v instanceof Blob && v.size > 0 ? v : null)),
});

export type UploadProductImageInput = z.output<typeof uploadProductImageInput>;
export type SetVariantStockInput = z.output<typeof setVariantStockInput>;
export type CreateProductInput = z.output<typeof createProductInput>;
export type UpdateProductInput = z.output<typeof updateProductInput>;
export type ProductIdInput = z.output<typeof productIdInput>;

// ───────────── 訂單（R4、R5） ─────────────

/** 物流單號（R4）：去掉前後空白；空白 → 請填寫物流單號（AC-17）；大小寫照原樣存 */
export const trackingNo = text(M.trackingNoRequired)
  .trim()
  .refine(...noNul)
  .min(1, { error: M.trackingNoRequired, abort: true })
  .regex(TRACKING_NO_PATTERN, { error: M.trackingNoInvalid });

/** 取消原因（R5）：去掉前後空白後 1～100 字；不含 R5 的後綴（後綴由 service 加） */
export const cancelReason = requiredText(M.cancelReasonRequired, CANCEL_REASON_MAX, M.cancelReasonTooLong);

// ───────────── 報表日期區間（R7、AC-37） ─────────────

/** `yyyy-MM-dd` 而且是存在的日期（2026-02-30 不行） */
function isValidDateKey(s: string): boolean {
  if (!DATE_KEY_PATTERN.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** 天數差（to − from），兩個都是有效的 `yyyy-MM-dd` */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

const dateField = z
  .string({ error: M.badRequest })
  .trim()
  .refine(...noNul)
  .optional();

export type ReportRange = { from: string; to: string };

/**
 * 報表的日期區間（R7）：`{ from, to }` 都是台北的日期 `yyyy-MM-dd`，含頭含尾。
 * - 兩個都沒給（或空字串）→ 今天往前 30 天（含今天）；「今天」是 now 的台北日期。
 * - 只給一個、格式不對、日期不存在、起日晚於迄日 → 日期區間不正確。
 * - 含頭尾超過 366 天 → 日期區間最多 366 天。
 * now 由呼叫端傳入（測試才能固定時間）。
 */
export const reportRange = (now: Date) =>
  z.object({ from: dateField, to: dateField }, { error: M.badRequest }).transform((v, ctx): ReportRange => {
    const from = v.from ?? '';
    const to = v.to ?? '';
    if (from === '' && to === '') {
      const today = taipeiDateKey(now);
      return { from: addDaysToDateKey(today, -(REPORT_DEFAULT_DAYS - 1)), to: today };
    }
    if (!isValidDateKey(from) || !isValidDateKey(to) || from > to) {
      ctx.issues.push({ code: 'custom', message: M.dateRangeInvalid, input: v });
      return z.NEVER;
    }
    if (daysBetween(from, to) + 1 > REPORT_RANGE_MAX_DAYS) {
      ctx.issues.push({ code: 'custom', message: M.dateRangeTooLong, input: v });
      return z.NEVER;
    }
    return { from, to };
  });

// ───────────── 訂單操作的表單（R4、R5；006 T8；plan §3.4.1～§3.4.3） ─────────────
// 表單只帶訂單編號（隱藏欄位）和管理員填的欄位；狀態、時間、金額都不從表單收（plan §3.1 S3）。
// 欄位順序（＝錯誤順序）：訂單編號 → 物流單號／取消原因。

const ORDER_NO_PATTERN = /^CS\d{12}$/;

/**
 * 隱藏欄位的訂單編號：不是 CS + 12 碼數字、沒給 → 資料格式不正確（正常畫面送不出來，只有竄改的請求會碰到）。
 * 格式對但不存在的由 service 回 404 找不到這張訂單。
 */
export const adminOrderNo = z.unknown().transform((v, ctx): string => {
  if (typeof v !== 'string' || !ORDER_NO_PATTERN.test(v)) {
    ctx.issues.push({ code: 'custom', message: M.badRequest, input: v });
    return z.NEVER;
  }
  return v;
});

export const shipOrderInput = z.object({ orderNo: adminOrderNo, trackingNo });
export const updateTrackingNoInput = z.object({ orderNo: adminOrderNo, trackingNo });
export const completeOrderInput = z.object({ orderNo: adminOrderNo });
export const cancelOrderInput = z.object({ orderNo: adminOrderNo, reason: cancelReason });
/** 到店自取的「可以取貨了」「已取貨」（R4a；plan §12.2）：只收訂單編號，不用填任何東西 */
export const markReadyForPickupInput = z.object({ orderNo: adminOrderNo });
export const markPickedUpInput = z.object({ orderNo: adminOrderNo });

export type ShipOrderInput = z.output<typeof shipOrderInput>;
export type UpdateTrackingNoInput = z.output<typeof updateTrackingNoInput>;
export type CompleteOrderInput = z.output<typeof completeOrderInput>;
export type CancelOrderInput = z.output<typeof cancelOrderInput>;
export type MarkReadyForPickupInput = z.output<typeof markReadyForPickupInput>;
export type MarkPickedUpInput = z.output<typeof markPickedUpInput>;

// ───────────── 向綠界查詢、照查詢結果更新（R9；006 T11；plan §3.4.5、§3.7.2） ─────────────
// 兩個 action 都**只收付款編號**（隱藏欄位 paymentId）：畫面上的查詢結果不送回來，「照查詢結果更新」由伺服器重新查一次。
// 其他欄位（狀態、金額）就算送來也被 z.object 丟掉。

export const paymentQueryInput = z.object({ paymentId: entityId });
export type PaymentQueryInput = z.output<typeof paymentQueryInput>;

// ───────────── 後台列表的網址參數（R10；006 T9） ─────────────
// 跟前台商品列表（lib/validation/catalog.ts）一樣「給錯不報錯」：網址參數只拿來整理，不合理的值回到預設，不丟錯誤。
// page 從 0 開始（跟 ProductPage 一樣），畫面上顯示從 1 開始；每頁 20 筆（R10）。
// 值是陣列（?page=1&page=2）時取第一個。

export const ADMIN_PAGE_SIZE = 20;

const ORDER_STATUSES = ['PENDING_PAYMENT', 'PAID', 'SHIPPED', 'COMPLETED', 'CANCELLED'] as const;

export type AdminOrderListQuery = {
  page: number;
  status?: (typeof ORDER_STATUSES)[number];
  /** 取貨方式（規格 v3.0 R10、plan §12.3）；沒有 = 全部 */
  method?: (typeof FULFILLMENT_METHODS)[number];
  q?: string;
};
export type AdminUserListQuery = { page: number; q?: string };
type RawListParams = URLSearchParams | Record<string, string | string[] | undefined>;

/** 只有空白 → 不搜尋；去掉前後空白；含 NUL 字元也不搜尋（PostgreSQL 放不進 \u0000） */
/** 列表搜尋字最多用前幾個字（規格 v2.2 R10；006 T16），emoji 算 1 字 */
const MAX_KEYWORD = 100;

const listKeyword = z
  .string()
  .trim()
  .transform((s) => (s === '' || s.includes('\u0000') ? undefined : [...s].slice(0, MAX_KEYWORD).join('')))
  .optional()
  .catch(undefined);

/** 不是 0 以上的十進位整數 → 0；太大的頁碼照收（查出來是空的那一頁） */
const listPage = z
  .string()
  .trim()
  .regex(/^\d{1,9}$/)
  .transform(Number)
  .catch(0);

const adminOrderListQuery = z.object({
  page: listPage,
  status: z.enum(ORDER_STATUSES).optional().catch(undefined),
  // 跟 status 一樣給錯不報錯（AC-46：abc、小寫 pickup、空的 → 不篩選）
  method: z.enum(FULFILLMENT_METHODS).optional().catch(undefined),
  q: listKeyword,
});

const adminUserListQuery = z.object({ page: listPage, q: listKeyword });

function pickParams(input: RawListParams, keys: readonly string[]): Record<string, string | undefined> {
  const raw: Record<string, string | undefined> = {};
  for (const key of keys) {
    const v = input instanceof URLSearchParams ? (input.get(key) ?? undefined) : input[key];
    raw[key] = Array.isArray(v) ? v[0] : v;
  }
  return raw;
}

/**
 * 訂單列表的網址參數：page、status（五種狀態之一，否則不篩選）、method（DELIVERY／PICKUP，否則不篩選）、
 * q（訂單編號或收件人的一段）；永遠不丟錯誤
 */
export function parseAdminOrderListQuery(input: RawListParams): AdminOrderListQuery {
  const { page, status, method, q } = adminOrderListQuery.parse(pickParams(input, ['page', 'status', 'method', 'q']));
  return {
    page,
    ...(status !== undefined && { status }),
    ...(method !== undefined && { method }),
    ...(q !== undefined && { q }),
  };
}

/** 會員列表的網址參數：page、q（姓名或 Email 的一段）；永遠不丟錯誤 */
export function parseAdminUserListQuery(input: RawListParams): AdminUserListQuery {
  const { page, q } = adminUserListQuery.parse(pickParams(input, ['page', 'q']));
  return { page, ...(q !== undefined && { q }) };
}

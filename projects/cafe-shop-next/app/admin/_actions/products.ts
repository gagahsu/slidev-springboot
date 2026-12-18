'use server';
// 商品與規格的 Server Actions（規格 006 R1、R2；plan §3.1、§3.3、§3.7.2）。
// 'use server' 檔：每一個 export 都是公開的端點，所以只 export 後台 action，每個第一行都是 return runAdminAction(...)
// （權限 → zod → service；tests/unit/admin-actions-guard.test.ts 檢查每一個 export）。
// 上架、下架分成兩個 action，只收商品 id：狀態不從表單收（plan §3.1 大量指派、security-checklist S3）。
// 前台的商品沒有快取，所以不用 updateTag；runAdminAction 成功後會 refresh() 後台自己的畫面（plan §3.8.2）。
import { redirect } from 'next/navigation';
import { runAdminAction, type AdminState } from '@/lib/admin/action';
import { createProduct, setProductImage, setProductStatus, setVariantStock, updateProduct } from '@/lib/services/admin-products';
import type { AdminProduct, AdminVariant } from '@/lib/types';
import {
  createProductInput,
  productIdInput,
  setVariantStockInput,
  updateProductInput,
  uploadProductImageInput,
} from '@/lib/validation/admin';

/** 新增成功 → 轉到編輯頁。redirect() 丟的控制流程錯誤由 runAdminAction（toErrorBody 的 unstable_rethrow）交還給 Next */
export async function createProductAction(_prev: AdminState<AdminProduct>, formData: FormData): Promise<AdminState<AdminProduct>> {
  return runAdminAction(formData, createProductInput, async (input): Promise<AdminProduct> => {
    const product = await createProduct(input);
    redirect(`/admin/products/${product.id}`);
  });
}

export async function updateProductAction(_prev: AdminState<AdminProduct>, formData: FormData): Promise<AdminState<AdminProduct>> {
  return runAdminAction(formData, updateProductInput, (input) => updateProduct(input));
}

export async function putOnShelfAction(_prev: AdminState<AdminProduct>, formData: FormData): Promise<AdminState<AdminProduct>> {
  return runAdminAction(formData, productIdInput, (input) => setProductStatus(input, 'ON_SALE'));
}

export async function takeOffShelfAction(_prev: AdminState<AdminProduct>, formData: FormData): Promise<AdminState<AdminProduct>> {
  return runAdminAction(formData, productIdInput, (input) => setProductStatus(input, 'OFF_SHELF'));
}

/**
 * 上傳、換商品圖片（R3；plan §3.5.3）：送 productId、image（檔案）。
 * 檢查（大小、型別看檔案內容）在 setProductImage；檔名由伺服器產生。
 * body 上限是 next.config.ts 的 experimental.serverActions.bodySizeLimit（'2100kb'，plan §3.7.1）：
 * 超過的話 Next 在執行這個 action 之前就回 413，畫面自己 try/catch 顯示「上傳失敗，請重新整理後再試」（T7）。
 */
export async function uploadProductImageAction(_prev: AdminState<AdminProduct>, formData: FormData): Promise<AdminState<AdminProduct>> {
  return runAdminAction(formData, uploadProductImageInput, (input) => setProductImage(input));
}

/** 改庫存（R2b）：送 productId、variantId、畫面上看到的 seenStock、新的 newStock；數字變了 → 409 */
export async function setVariantStockAction(_prev: AdminState<AdminVariant>, formData: FormData): Promise<AdminState<AdminVariant>> {
  return runAdminAction(formData, setVariantStockInput, (input) => setVariantStock(input));
}

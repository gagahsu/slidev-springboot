'use server';
// 分類管理的 Server Actions（規格 006 R2c；plan §3.1、§3.7.2、§3.8.2）。
// 'use server' 檔：每一個 export 都是公開的端點，所以只 export 後台 action，每個第一行都是 return runAdminAction(...)
// （權限 → zod → service；tests/unit/admin-actions-guard.test.ts 檢查每一個 export）。
// 成功後 updateTag(CATEGORIES_TAG)：前台的分類有 'use cache'，改完要立刻過期，下一次請求讀新的（002 AC-08；
// node_modules/next/dist/docs/app/api-reference/functions/updateTag.md）。service 丟錯時不會執行到 updateTag。
import { updateTag } from 'next/cache';
import { runAdminAction, type AdminState } from '@/lib/admin/action';
import { CATEGORIES_TAG } from '@/lib/cache/categories';
import {
  createCategory,
  deleteCategory,
  renameCategory,
  reorderCategories,
} from '@/lib/services/admin-categories';
import type { Category } from '@/lib/types';
import {
  createCategoryInput,
  deleteCategoryInput,
  renameCategoryInput,
  reorderCategoriesInput,
} from '@/lib/validation/admin';

/** service 成功後清分類快取，再把結果交回 runAdminAction */
async function thenExpireCategories<T>(result: Promise<T>): Promise<T> {
  const data = await result;
  updateTag(CATEGORIES_TAG);
  return data;
}

export async function createCategoryAction(_prev: AdminState<Category>, formData: FormData): Promise<AdminState<Category>> {
  return runAdminAction(formData, createCategoryInput, (input) => thenExpireCategories(createCategory(input)));
}

export async function renameCategoryAction(_prev: AdminState<Category>, formData: FormData): Promise<AdminState<Category>> {
  return runAdminAction(formData, renameCategoryInput, (input) => thenExpireCategories(renameCategory(input)));
}

export async function deleteCategoryAction(_prev: AdminState<null>, formData: FormData): Promise<AdminState<null>> {
  return runAdminAction(formData, deleteCategoryInput, (input) => thenExpireCategories(deleteCategory(input)));
}

export async function reorderCategoriesAction(
  _prev: AdminState<Category[]>,
  formData: FormData,
): Promise<AdminState<Category[]>> {
  return runAdminAction(formData, reorderCategoriesInput, (input) => thenExpireCategories(reorderCategories(input)));
}

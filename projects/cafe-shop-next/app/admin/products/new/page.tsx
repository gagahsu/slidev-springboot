// 後台：新增商品（規格 006 R2；plan §3.3、§3.8.1）。第一行 requireAdminPage()、instant = false（同商品列表）。
// 分類用沒有快取的 listCategories()：剛新增的分類要馬上選得到。
import Link from 'next/link';
import { ProductForm } from '@/components/admin/ProductForm';
import { requireAdminPage } from '@/lib/auth';
import { listCategories } from '@/lib/services/catalog';

export const instant = false;

export default async function AdminNewProductPage() {
  await requireAdminPage();
  const categories = await listCategories();
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <Link href="/admin/products" className="text-sm text-zinc-500 hover:underline">
        ← 回商品列表
      </Link>
      <h1 className="mt-2 text-2xl font-bold">新增商品</h1>
      <ProductForm categories={categories} />
    </main>
  );
}

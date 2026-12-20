// 商品明細頁 /products/[id]（002 R1、R4；plan §3.3、§3.6）。
// Server Component 直接呼叫 service，不打自己的 API、不直接用 Prisma（constitution §2）。
// cacheComponents：沒有 generateStaticParams，params 是請求時才知道的資料，要在 <Suspense> 裡讀
// （Next 16 docs：file-conventions/dynamic-routes.md「With Cache Components」）。
// 下架／不存在／id 不合理 → getProduct 丟 BizError(404) → notFound()。
// 加入購物車（003 T9）：<AddToCart> 的 mode 由這裡用 getSession() 決定（003 plan §3.2）。
// 讀 cookies() 也是請求時的資料，跟 params 一樣在 <Suspense> 裡讀，所以 build 時不會連資料庫
// （docs: app/guides/authentication-with-cache-components.md）。
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { io } from 'next/cache';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AddToCart } from '@/components/cart/AddToCart';
import { getSession } from '@/lib/auth';
import { BizError } from '@/lib/http';
import { getProduct } from '@/lib/services/catalog';
import type { ProductDetail } from '@/lib/types';

export const metadata: Metadata = { title: '商品' };

export default function ProductDetailPage({ params }: PageProps<'/products/[id]'>) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <Link href="/products" className="text-sm text-zinc-500 hover:underline">
        ← 回商品列表
      </Link>
      <Suspense fallback={<p className="text-zinc-500">載入中…</p>}>
        <ProductContent params={params} />
      </Suspense>
    </main>
  );
}

async function ProductContent({ params }: Pick<PageProps<'/products/[id]'>, 'params'>) {
  const { id } = await params;
  // 跟列表頁一樣：Prisma 會同步呼叫 crypto.randomUUID()，先 await io() 讓查詢只在真正的請求時執行
  // （docs: functions/io.md「Synchronous IO after request data」）
  await io();
  const [product, user] = await Promise.all([loadProduct(id), getSession()]);

  return (
    <article className="grid gap-6 md:grid-cols-2">
      {product.imageUrl ? (
        <Image
          src={product.imageUrl}
          alt={product.name}
          width={800}
          height={600}
          className="aspect-[4/3] w-full rounded-lg object-cover"
        />
      ) : (
        <div
          aria-hidden
          className="flex aspect-[4/3] w-full items-center justify-center rounded-lg bg-zinc-100 text-6xl dark:bg-zinc-800"
        >
          ☕
        </div>
      )}
      <div className="flex flex-col gap-4">
        <span className="text-sm text-zinc-500">{product.categoryName}</span>
        <h1 className="text-2xl font-semibold">{product.name}</h1>
        {product.description && <p className="whitespace-pre-line text-zinc-700 dark:text-zinc-300">{product.description}</p>}
        <VariantTable variants={product.variants} />
        <AddToCart
          mode={user ? 'member' : 'guest'}
          product={{ id: product.id, name: product.name, imageUrl: product.imageUrl }}
          variants={product.variants}
        />
      </div>
    </article>
  );
}

/** getProduct 的 404 轉成 notFound()；其他錯誤照常往外丟（交給 error boundary） */
async function loadProduct(id: string): Promise<ProductDetail> {
  try {
    return await getProduct(id);
  } catch (e) {
    if (e instanceof BizError && e.status === 404) notFound();
    throw e;
  }
}

/** 規格：名稱、價格、庫存；庫存 0 顯示「售完」（R4） */
function VariantTable({ variants }: { variants: ProductDetail['variants'] }) {
  return (
    <table className="w-full text-left text-sm">
      <caption className="sr-only">規格</caption>
      <thead className="border-b border-black/10 text-zinc-500 dark:border-white/15">
        <tr>
          <th scope="col" className="py-2 font-normal">
            規格
          </th>
          <th scope="col" className="py-2 font-normal">
            價格
          </th>
          <th scope="col" className="py-2 font-normal">
            庫存
          </th>
        </tr>
      </thead>
      <tbody>
        {variants.map((v) => (
          <tr key={v.id} data-testid="variant" className="border-b border-black/5 dark:border-white/10">
            <td className="py-2">{v.name}</td>
            <td className="py-2">NT$ {v.price.toLocaleString('zh-TW')}</td>
            <td className="py-2">
              {v.stock === 0 ? <span className="rounded bg-zinc-200 px-1.5 text-xs dark:bg-zinc-700">售完</span> : v.stock}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

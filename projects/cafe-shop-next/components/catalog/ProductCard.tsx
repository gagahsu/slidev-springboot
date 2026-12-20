import Image from 'next/image';
import Link from 'next/link';
import type { ProductListItem } from '@/lib/types';

/** 商品卡片：圖片（沒有就用佔位）、名稱、「NT$ 起始價 起」、售完標示（R4、plan §3.6） */
export function ProductCard({ product }: { product: ProductListItem }) {
  return (
    <li data-testid="product-card" className="flex flex-col overflow-hidden rounded-lg border border-black/10 dark:border-white/15">
      <Link href={`/products/${product.id}`} className="flex flex-1 flex-col">
        {product.imageUrl ? (
          <Image src={product.imageUrl} alt={product.name} width={400} height={300} className="aspect-[4/3] w-full object-cover" />
        ) : (
          <div aria-hidden className="flex aspect-[4/3] w-full items-center justify-center bg-zinc-100 text-4xl dark:bg-zinc-800">
            ☕
          </div>
        )}
        <div className="flex flex-1 flex-col gap-1 p-3">
          <span className="text-xs text-zinc-500">{product.categoryName}</span>
          <h2 data-testid="product-name" className="font-medium">
            {product.name}
          </h2>
          <p className="mt-auto flex items-center gap-2">
            <span>NT$ {product.price.toLocaleString('zh-TW')} 起</span>
            {product.soldOut && <span className="rounded bg-zinc-200 px-1.5 text-xs dark:bg-zinc-700">售完</span>}
          </p>
        </div>
      </Link>
    </li>
  );
}

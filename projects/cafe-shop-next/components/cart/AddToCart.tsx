'use client';
// 明細頁的「選規格 + 數量 + 加入購物車」（003 R1～R3、R9、R10；AC-01、AC-02、AC-17；plan §2、§3.2）。
// - mode 由明細頁的 Server Component 用 getSession() 決定後傳進來。
// - 訪客：useGuestCart().add 用明細頁剛從伺服器拿到的價格、庫存檢查並存進 localStorage（R9、R10）。
// - 會員：useMemberCart().add 打 POST /api/cart/items（只送 variantId、quantity；constitution §3）。
//   明細頁不顯示購物車，所以初始值用空的購物車，不另外查。
// - 售完（庫存 0）的規格：按鈕停用（AC-17 的畫面）；規則那邊也會擋。
// - 錯誤訊息直接顯示規則或 API 的 message（R9：跟伺服器一樣）；401 顯示「請先登入」和登入連結（plan §6 Q10）。
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { COMMON_MESSAGES } from '@/lib/messages';
import type { Variant } from '@/lib/types';
import { EMPTY_CART, useGuestCart, useMemberCart, type CartStore } from './useCartStore';

type Product = { id: number; name: string; imageUrl: string | null };
type Props = { mode: 'guest' | 'member'; product: Product; variants: Variant[] };

export function AddToCart({ mode, product, variants }: Props) {
  return mode === 'member' ? (
    <MemberAdd product={product} variants={variants} />
  ) : (
    <GuestAdd product={product} variants={variants} />
  );
}

function GuestAdd(props: Omit<Props, 'mode'>) {
  return <AddForm store={useGuestCart()} {...props} />;
}

function MemberAdd(props: Omit<Props, 'mode'>) {
  return <AddForm store={useMemberCart(EMPTY_CART)} {...props} />;
}

type Result = { kind: 'added' } | { kind: 'error'; message: string } | { kind: 'needLogin' } | null;

function AddForm({ store, product, variants }: { store: CartStore; product: Product; variants: Variant[] }) {
  const pathname = usePathname();
  // 預設選第一個有庫存的規格；全部售完就選第一個（按鈕停用）
  const [variantId, setVariantId] = useState<number | undefined>(() => (variants.find((v) => v.stock > 0) ?? variants[0])?.id);
  const [draft, setDraft] = useState('1');
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result>(null);

  const selected = variants.find((v) => v.id === variantId);
  const soldOut = !selected || selected.stock === 0;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected) return;
    setPending(true);
    setResult(null);
    // 空白 → 0（數量至少 1）；不是數字 → NaN（資料格式不正確）：交給規則或 API 判斷，訊息才會一致
    const err = await store.add({
      variantId: selected.id,
      productId: product.id,
      productName: product.name,
      variantName: selected.name,
      imageUrl: product.imageUrl,
      price: selected.price,
      stock: selected.stock,
      quantity: draft.trim() === '' ? 0 : Number(draft),
    });
    setPending(false);
    if (!err) setResult({ kind: 'added' });
    else if (err.status === 401) setResult({ kind: 'needLogin' });
    else setResult({ kind: 'error', message: err.message });
  }

  if (variants.length === 0) return null;

  return (
    <form data-testid="add-to-cart" onSubmit={submit} noValidate className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm text-zinc-500">選擇規格</legend>
        {variants.map((v) => (
          <label key={v.id} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="variantId"
              value={v.id}
              checked={v.id === variantId}
              onChange={() => {
                setVariantId(v.id);
                setResult(null);
              }}
            />
            {v.name}
          </label>
        ))}
      </fieldset>

      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          數量
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-16 rounded border border-black/20 px-2 py-1 dark:border-white/25 dark:bg-transparent"
          />
        </label>
        <button
          type="submit"
          disabled={soldOut || pending}
          className="rounded bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"
        >
          加入購物車
        </button>
        {soldOut && <span className="text-sm text-zinc-500">售完</span>}
      </div>

      {result?.kind === 'added' && (
        <p role="status" className="text-sm text-green-700 dark:text-green-400">
          已加入購物車。
          <Link href="/cart" className="underline">
            看購物車
          </Link>
        </p>
      )}
      {result?.kind === 'error' && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {result.message}
        </p>
      )}
      {result?.kind === 'needLogin' && (
        <p role="alert" className="text-sm text-amber-700 dark:text-amber-400">
          {COMMON_MESSAGES.unauthorized}{' '}
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="underline">
            登入
          </Link>
        </p>
      )}
    </form>
  );
}

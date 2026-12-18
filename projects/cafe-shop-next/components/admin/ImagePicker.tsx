'use client';
// 後台：上傳、換商品圖片（規格 006 R3、AC-14；plan §3.5.4）。
// 1. 選檔後在瀏覽器先準備（lib/images/resize.ts 的 prepareImage）：看檔頭、解碼、需要時縮到長邊 1600、2 MB 以內。
//    不是 jpg／png／webp → 顯示 `圖片只能是 jpg、png 或 webp`，「上傳圖片」不能按，不送出。
// 2. 顯示縮小後的預覽；按「上傳圖片」才送 FormData（productId、image）給 uploadProductImageAction（從事件處理器呼叫 Server Action，
//    docs/app/getting-started/mutating-data.md「Event Handlers」）。
// 3. action 丟錯（body 超過上限時 Next 的 413、網路斷線、部署後舊頁面的 action ID 失效）→ `上傳失敗，請重新整理後再試`（plan §3.7.1、§3.7.5）。
//    伺服器回的錯誤（403、404、400…）原樣顯示。
// 成功後伺服器 refresh()，頁面拿到新的 imageUrl；這個元件不用 imageUrl 當 key，才留得住「圖片已更新」。
import Image from 'next/image';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { uploadProductImageAction } from '@/app/admin/_actions/products';
import { ADMIN_MESSAGES } from '@/lib/admin/messages';
import { prepareImage } from '@/lib/images/resize';
import { buttonClass } from './ProductForm';

type Prepared = { file: File; previewUrl: string; resized: boolean; width: number; height: number };
type Message = { ok: boolean; text: string } | null;

const kb = (bytes: number) => `${Math.round(bytes / 1024).toLocaleString('zh-TW')} KB`;

export function ImagePicker({ productId, productName, imageUrl }: { productId: number; productName: string; imageUrl: string | null }) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const pickSeq = useRef(0); // 連續選了兩個檔案時，只用最後一個的結果
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [pending, startTransition] = useTransition();

  // 換掉或拿掉預覽時釋放 object URL
  useEffect(() => {
    if (!prepared) return;
    return () => URL.revokeObjectURL(prepared.previewUrl);
  }, [prepared]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const seq = ++pickSeq.current;
    setMessage(null);
    setPrepared(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setChecking(true);
    try {
      const result = await prepareImage(file);
      if (seq !== pickSeq.current) return;
      if (!result.ok) {
        setMessage({ ok: false, text: result.message });
        return;
      }
      const { file: out, resized, width, height } = result;
      setPrepared({ file: out, previewUrl: URL.createObjectURL(out), resized, width, height });
    } catch {
      if (seq === pickSeq.current) setMessage({ ok: false, text: ADMIN_MESSAGES.uploadFailed });
    } finally {
      if (seq === pickSeq.current) setChecking(false);
    }
  }

  function onUpload() {
    if (!prepared) return;
    const form = new FormData();
    form.set('productId', String(productId));
    form.set('image', prepared.file);
    setMessage(null);
    startTransition(async () => {
      try {
        const res = await uploadProductImageAction(null, form);
        if (res?.code === 200) {
          setMessage({ ok: true, text: '圖片已更新' });
          setPrepared(null);
          if (inputRef.current) inputRef.current.value = '';
        } else {
          setMessage({ ok: false, text: res?.message ?? ADMIN_MESSAGES.uploadFailed });
        }
      } catch {
        setMessage({ ok: false, text: ADMIN_MESSAGES.uploadFailed });
      }
    });
  }

  return (
    <div className="flex flex-col gap-2" data-testid="image-picker">
      {imageUrl ? (
        <Image src={imageUrl} alt={`${productName} 目前的圖片`} width={240} height={180} className="h-auto w-60 rounded object-cover" />
      ) : (
        <p className="text-sm text-zinc-500">還沒有圖片</p>
      )}
      <label htmlFor={inputId} className="text-sm">
        商品圖片
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={onPick}
        disabled={pending}
        className="text-sm"
      />
      <p className="text-xs text-zinc-500">jpg、png 或 webp。手機照片會先自動縮小到長邊 1600 像素再上傳。</p>
      {checking && <p className="text-sm text-zinc-500">處理圖片中…</p>}
      {prepared && (
        <div className="flex flex-col gap-1">
          {/* 預覽是瀏覽器裡的 blob: 網址，不經過 next/image */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={prepared.previewUrl} alt="上傳前預覽" className="h-auto w-60 rounded object-cover" />
          <p className="text-xs text-zinc-500">
            {prepared.resized ? '已縮小成' : '原檔，不用縮小：'} {prepared.width} × {prepared.height} 像素、{kb(prepared.file.size)}
          </p>
        </div>
      )}
      <div>
        <button type="button" onClick={onUpload} disabled={!prepared || pending || checking} className={buttonClass}>
          {pending ? '上傳中…' : '上傳圖片'}
        </button>
      </div>
      {message &&
        (message.ok ? (
          <p role="status" className="text-sm text-green-700 dark:text-green-300">
            {message.text}
          </p>
        ) : (
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">
            {message.text}
          </p>
        ))}
    </div>
  );
}

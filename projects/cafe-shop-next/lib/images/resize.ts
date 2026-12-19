// 上傳前在瀏覽器縮小照片（規格 006 R3、AC-14；plan §3.5.4）。
// - targetSize、chooseOutput：純函式（tests/unit/image-resize.test.ts）。
// - prepareImage：只在瀏覽器跑（createImageBitmap、canvas）；Playwright 測（tests/e2e/admin-image-upload.spec.ts）。
// 這個檔案不在模組最上層碰瀏覽器的 API，Node 也能 import（單元測試）。
// 伺服器（setProductImage）不相信這裡有沒有縮小，自己再檢查一次大小和型別（plan §3.5.3）。
import { ADMIN_MESSAGES } from '@/lib/admin/messages';
import { MAX_IMAGE_BYTES } from './limits';
import { IMAGE_CONTENT_TYPES, SNIFF_BYTES, sniffImageType, type ImageType } from './sniff';

/** 縮小後的長邊上限（規格 R3） */
export const MAX_IMAGE_SIDE = 1600;

/** 輸出 jpg 的品質（plan §3.5.4 第 5 點） */
const JPEG_QUALITY = 0.85;

/** 等比例縮到長邊最多 max 像素；本來就不超過的不放大。四捨五入，至少 1 像素 */
export function targetSize(w: number, h: number, max = MAX_IMAGE_SIDE): { width: number; height: number } {
  const long = Math.max(w, h);
  if (long <= max) return { width: w, height: h };
  const scale = max / long;
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

/**
 * 縮小後用什麼格式輸出（plan §3.5.4 第 5 點）：jpg → jpg；png／webp 先照原格式輸出，
 * 那次輸出（encodedSize）超過 2 MB 才改 jpg（規格「縮小後可能變成 jpg」）。剛好 2 MB 不算超過。
 */
export function chooseOutput(sourceType: ImageType, encodedSize: number): ImageType {
  if (sourceType === 'jpg') return 'jpg';
  return encodedSize > MAX_IMAGE_BYTES ? 'jpg' : sourceType;
}

export type PreparedImage =
  | { ok: true; file: File; resized: boolean; width: number; height: number }
  | { ok: false; message: string };

const fail = (message: string): PreparedImage => ({ ok: false, message });

/** 把 bitmap 畫成 width × height，輸出成 type。jpg 沒有透明，先填白色 */
async function encode(bitmap: ImageBitmap, width: number, height: number, type: ImageType): Promise<Blob> {
  const contentType = IMAGE_CONTENT_TYPES[type];
  const quality = type === 'jpg' ? JPEG_QUALITY : undefined;
  const draw = (ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D) => {
    if (type === 'jpg') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, width, height);
  };

  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx);
      return canvas.convertToBlob({ type: contentType, quality });
    }
  }
  // 不支援 OffscreenCanvas 的瀏覽器：用 <canvas>
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('瀏覽器不支援 canvas');
  draw(ctx);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas 輸出失敗'))), contentType, quality),
  );
}

/** 原檔名換副檔名（只給瀏覽器顯示用，伺服器不用這個檔名） */
const renamed = (name: string, type: ImageType) => `${name.replace(/\.[^.]*$/, '') || 'image'}.${type}`;

/**
 * 上傳前的準備（plan §3.5.4 第 2～5 點）：
 * 1. 看檔頭（跟伺服器同一個 sniffImageType）：不是 jpg／png／webp → `圖片只能是 jpg、png 或 webp`。
 * 2. 解碼（照 EXIF 的方向轉正）：失敗 → 同上。
 * 3. 長邊 ≤ 1600 而且 ≤ 2 MB → 原檔，不重新壓縮。
 * 4. 否則縮到長邊 1600：jpg → jpg；png／webp 先照原格式，超過 2 MB 改 jpg。還是超過 2 MB → `圖片不能超過 2 MB`。
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
  const type = sniffImageType(head);
  if (!type) return fail(ADMIN_MESSAGES.imageTypeInvalid);

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return fail(ADMIN_MESSAGES.imageTypeInvalid);
  }

  try {
    const { width: w, height: h } = bitmap;
    if (Math.max(w, h) <= MAX_IMAGE_SIDE && file.size <= MAX_IMAGE_BYTES) {
      return { ok: true, file, resized: false, width: w, height: h };
    }

    const { width, height } = targetSize(w, h);
    let out = type;
    let blob = await encode(bitmap, width, height, out);
    // 有的瀏覽器（例如 Safari）不會輸出 webp，會默默改成 png：不是要的型別也改 jpg
    if (blob.type !== IMAGE_CONTENT_TYPES[out] || chooseOutput(out, blob.size) !== out) {
      out = 'jpg';
      blob = await encode(bitmap, width, height, out);
    }
    if (blob.size > MAX_IMAGE_BYTES) return fail(ADMIN_MESSAGES.imageTooLarge);

    const resized = new File([blob], renamed(file.name, out), { type: IMAGE_CONTENT_TYPES[out] });
    return { ok: true, file: resized, resized: true, width, height };
  } finally {
    bitmap.close();
  }
}

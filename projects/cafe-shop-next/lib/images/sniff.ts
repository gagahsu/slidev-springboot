// 看檔案開頭的位元組判斷圖片型別（規格 006 R3「看檔案內容判斷，不看副檔名」；plan §3.5.3）。
// 純函式，不 import 任何東西：伺服器（setProductImage）和瀏覽器（T7 的 ImagePicker）共用。
// - JPEG：FF D8 FF
// - PNG：89 50 4E 47 0D 0A 1A 0A
// - WebP：第 0～3 位元組 "RIFF"、第 8～11 位元組 "WEBP"
// 其他（gif、空檔、不夠長、RIFF 但不是 WEBP…）→ null。

export type ImageType = 'jpg' | 'png' | 'webp';

export const IMAGE_CONTENT_TYPES: Record<ImageType, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const RIFF = [0x52, 0x49, 0x46, 0x46]; // "RIFF"
const WEBP = [0x57, 0x45, 0x42, 0x50]; // "WEBP"

/** 至少要讀幾個位元組才判斷得出來（給呼叫端只讀檔頭用） */
export const SNIFF_BYTES = 12;

const startsWith = (bytes: Uint8Array, sig: number[], offset = 0) =>
  bytes.length >= offset + sig.length && sig.every((b, i) => bytes[offset + i] === b);

export function sniffImageType(bytes: Uint8Array): ImageType | null {
  if (startsWith(bytes, JPEG)) return 'jpg';
  if (startsWith(bytes, PNG)) return 'png';
  if (startsWith(bytes, RIFF) && startsWith(bytes, WEBP, 8)) return 'webp';
  return null;
}

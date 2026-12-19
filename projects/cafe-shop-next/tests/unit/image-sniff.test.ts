// 006 T6：看檔案開頭的位元組判斷圖片型別（規格 R3「看檔案內容判斷，不看副檔名」；plan §3.5.3）。
// JPEG FF D8 FF；PNG 89 50 4E 47 0D 0A 1A 0A；WebP 前 4 位元組 RIFF、第 8～11 位元組 WEBP。
import { describe, expect, it } from 'vitest';
import { sniffImageType } from '@/lib/images/sniff';

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
/** 檔頭後面接一些內容，像真的檔案 */
const bytes = (...head: number[]) => new Uint8Array([...head, ...new Array(32).fill(0x41)]);

const JPEG = [0xff, 0xd8, 0xff, 0xe0];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const WEBP = [...ascii('RIFF'), 0x24, 0x00, 0x00, 0x00, ...ascii('WEBP'), ...ascii('VP8 ')];
const GIF = ascii('GIF89a');

describe('R3 sniffImageType：jpg／png／webp → 對的型別', () => {
  it('AC-14 jpg 的檔頭 → jpg', () => {
    expect(sniffImageType(bytes(...JPEG))).toBe('jpg');
  });

  it('AC-14 png 的檔頭 → png', () => {
    expect(sniffImageType(bytes(...PNG))).toBe('png');
  });

  it('AC-14 webp 的檔頭 → webp', () => {
    expect(sniffImageType(bytes(...WEBP))).toBe('webp');
  });

  it('AC-14 剛好只有檔頭（jpg 3 個位元組、png 8 個、webp 12 個）也認得', () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff]))).toBe('jpg');
    expect(sniffImageType(new Uint8Array(PNG))).toBe('png');
    expect(sniffImageType(new Uint8Array(WEBP.slice(0, 12)))).toBe('webp');
  });
});

describe('R3 sniffImageType：其他 → null', () => {
  it('AC-14 gif → null', () => {
    expect(sniffImageType(bytes(...GIF))).toBeNull();
  });

  it('AC-14 空檔 → null', () => {
    expect(sniffImageType(new Uint8Array(0))).toBeNull();
  });

  it('AC-14 只有 3 個位元組（不是 jpg）→ null', () => {
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e]))).toBeNull();
  });

  it('AC-14 png 的檔頭只有前 7 個位元組 → null', () => {
    expect(sniffImageType(new Uint8Array(PNG.slice(0, 7)))).toBeNull();
  });

  it('AC-14 RIFF 但不是 WEBP（例如 WAVE）→ null', () => {
    expect(sniffImageType(bytes(...ascii('RIFF'), 0x24, 0x00, 0x00, 0x00, ...ascii('WAVE')))).toBeNull();
  });

  it('AC-14 RIFF 但不到 12 個位元組 → null', () => {
    expect(sniffImageType(new Uint8Array(WEBP.slice(0, 11)))).toBeNull();
  });

  it('AC-14 文字檔（例如假裝成 .jpg 的 HTML）→ null', () => {
    expect(sniffImageType(new TextEncoder().encode('<html><script>alert(1)</script></html>'))).toBeNull();
  });
});

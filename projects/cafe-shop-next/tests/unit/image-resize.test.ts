// 006 T7：瀏覽器上傳前縮小照片的純函式（規格 R3、AC-14；plan §3.5.4 第 4、5 點）。
// 真的解碼、縮小在 tests/e2e/admin-image-upload.spec.ts（Chromium）。
import { describe, expect, it } from 'vitest';
import { chooseOutput, targetSize } from '@/lib/images/resize';

const MB2 = 2_097_152;

describe('targetSize：等比例縮到長邊最多 1600 像素', () => {
  it('AC-14 4000 × 3000 → 1600 × 1200', () => {
    expect(targetSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
  });

  it('AC-14 直拍 3000 × 4000 → 1200 × 1600', () => {
    expect(targetSize(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  });

  it('AC-14 1600 × 900 不變（長邊剛好 1600）', () => {
    expect(targetSize(1600, 900)).toEqual({ width: 1600, height: 900 });
  });

  it('AC-14 比 1600 小的不放大', () => {
    expect(targetSize(1200, 800)).toEqual({ width: 1200, height: 800 });
  });

  it('AC-14 除不盡時四捨五入、至少 1 像素', () => {
    expect(targetSize(4032, 3024)).toEqual({ width: 1600, height: 1200 });
    expect(targetSize(5000, 1)).toEqual({ width: 1600, height: 1 });
  });

  it('AC-14 可以指定別的長邊上限', () => {
    expect(targetSize(1000, 500, 400)).toEqual({ width: 400, height: 200 });
  });
});

describe('chooseOutput：縮小後用什麼格式輸出', () => {
  it('AC-14 jpg → jpg', () => {
    expect(chooseOutput('jpg', 500_000)).toBe('jpg');
    expect(chooseOutput('jpg', MB2 + 1)).toBe('jpg');
  });

  it('AC-14 png 縮小後超過 2 MB → jpg', () => {
    expect(chooseOutput('png', MB2 + 1)).toBe('jpg');
  });

  it('AC-14 png 沒超過 2 MB（剛好等於也算沒超過）→ png', () => {
    expect(chooseOutput('png', 800_000)).toBe('png');
    expect(chooseOutput('png', MB2)).toBe('png');
  });

  it('AC-14 webp 同 png：沒超過 → webp、超過 → jpg', () => {
    expect(chooseOutput('webp', MB2)).toBe('webp');
    expect(chooseOutput('webp', MB2 + 1)).toBe('jpg');
  });
});

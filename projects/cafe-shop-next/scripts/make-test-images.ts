// 006 T7：產生 e2e 用的測試圖片（規格 AC-14；plan §3.5.4）。寫進 tests/fixtures/images/（已在 .gitignore，不 commit 大檔）。
// - big.jpg：4000 × 3000、約 3.5 MB 的 jpg（手機照片的大小）→ 要縮到長邊 1600、2 MB 以內
// - small.jpg：1200 × 800、約 200 KB 的 jpg → 不用縮，原檔送出
// - tiny.gif：約 1 KB 的 gif；fake.jpg：副檔名是 .jpg、內容是同一張 gif
// jpg 用 Playwright 的 Chromium 畫雜訊圖再用 canvas 壓縮（調整品質到接近目標大小）；gif 直接組位元組。
// 用法：npx tsx scripts/make-test-images.ts [--force]。Playwright 的 globalSetup（tests/e2e/global-setup.ts）在 e2e 開始前呼叫，
// 檔案都在就不重做。
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

export const TEST_IMAGES_DIR = path.join(process.cwd(), 'tests', 'fixtures', 'images');

export const TEST_IMAGES = {
  big: { file: 'big.jpg', width: 4000, height: 3000, minBytes: 3_300_000, maxBytes: 3_700_000 },
  small: { file: 'small.jpg', width: 1200, height: 800, minBytes: 180_000, maxBytes: 220_000 },
  gif: { file: 'tiny.gif' },
  fakeJpg: { file: 'fake.jpg' },
} as const;

type JpgSpec = { width: number; height: number; minBytes: number; maxBytes: number };

/** 在瀏覽器裡畫「漸層 + 一格一格的雜訊」，用二分法找品質，讓 jpg 落在 [minBytes, maxBytes]。回傳 base64 */
async function makeJpg(spec: JpgSpec): Promise<Buffer> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const result = await page.evaluate(async ({ width, height, minBytes, maxBytes }) => {
      // 這裡面不宣告具名的函式：tsx（esbuild）會包一層 __name(...)，瀏覽器裡沒有這個函式。
      // 固定種子的亂數（線性同餘）：每次產生的圖一樣
      let seed = 20261218;

      // 雜訊格子越小、幅度越大，檔案越大；先用品質二分，不夠再換雜訊
      for (const [cell, amp] of [[2, 60], [2, 90], [1, 60], [1, 100], [3, 60], [4, 40]] as const) {
        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext('2d')!;
        const img = ctx.createImageData(width, height);
        const d = img.data;
        for (let y = 0; y < height; y += cell) {
          for (let x = 0; x < width; x += cell) {
            seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
            const n = (seed / 2 ** 32 - 0.5) * amp;
            const r = (x / width) * 200 + 30 + n;
            const g = (y / height) * 160 + 50 + n;
            const b = 140 + n;
            for (let yy = y; yy < Math.min(y + cell, height); yy++) {
              for (let xx = x; xx < Math.min(x + cell, width); xx++) {
                const i = (yy * width + xx) * 4;
                d[i] = r;
                d[i + 1] = g;
                d[i + 2] = b;
                d[i + 3] = 255;
              }
            }
          }
        }
        ctx.putImageData(img, 0, 0);
        let lo = 0.05;
        let hi = 1;
        for (let k = 0; k < 14; k++) {
          const q = (lo + hi) / 2;
          const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: q });
          if (blob.size >= minBytes && blob.size <= maxBytes) {
            const bytes = new Uint8Array(await blob.arrayBuffer());
            let s = '';
            for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
            return { ok: true as const, base64: btoa(s) };
          }
          if (blob.size < minBytes) lo = q;
          else hi = q;
        }
      }
      return { ok: false as const };
    }, spec);
    if (!result.ok) throw new Error(`產生不出 ${spec.width} × ${spec.height}、${spec.minBytes}～${spec.maxBytes} 位元組的 jpg`);
    return Buffer.from(result.base64, 'base64');
  } finally {
    await browser.close();
  }
}

/** 1 × 1 的 GIF89a，用註解區塊補到大約 1 KB（還是合法的 gif） */
export function makeGif(): Buffer {
  const header = Buffer.from('GIF89a', 'ascii');
  const screen = Buffer.from([0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00]); // 1 × 1、有 2 色的全域色盤
  const palette = Buffer.from([0x00, 0x00, 0x00, 0xff, 0xff, 0xff]);
  const comment: number[] = [0x21, 0xfe];
  for (let i = 0; i < 4; i++) comment.push(240, ...Buffer.alloc(240, 0x61)); // 4 個 240 位元組的子區塊
  comment.push(0x00);
  const image = Buffer.from([
    0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, // 影像描述
    0x02, 0x02, 0x44, 0x01, 0x00, // LZW 資料
  ]);
  return Buffer.concat([header, screen, palette, Buffer.from(comment), image, Buffer.from([0x3b])]);
}

export async function makeTestImages({ force = false } = {}): Promise<void> {
  const all = Object.values(TEST_IMAGES).map((t) => path.join(TEST_IMAGES_DIR, t.file));
  if (!force && all.every((f) => existsSync(f))) return;
  await mkdir(TEST_IMAGES_DIR, { recursive: true });
  const gif = makeGif();
  await writeFile(path.join(TEST_IMAGES_DIR, TEST_IMAGES.gif.file), gif);
  await writeFile(path.join(TEST_IMAGES_DIR, TEST_IMAGES.fakeJpg.file), gif);
  await writeFile(path.join(TEST_IMAGES_DIR, TEST_IMAGES.small.file), await makeJpg(TEST_IMAGES.small));
  await writeFile(path.join(TEST_IMAGES_DIR, TEST_IMAGES.big.file), await makeJpg(TEST_IMAGES.big));
}

// 直接執行（npx tsx scripts/make-test-images.ts）
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  makeTestImages({ force: process.argv.includes('--force') }).then(
    () => console.log(`測試圖片在 ${TEST_IMAGES_DIR}`),
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
}

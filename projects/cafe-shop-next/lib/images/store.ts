// 商品圖片存在哪裡（規格 006 R3、002 R6；plan §3.5.3）。依環境變數 IMAGE_STORE 選：
// - blob：Vercel Blob（public store）。正式與 preview 用。權限走 Vercel 連接 store 時自動加的 OIDC 變數
//   （BLOB_STORE_ID、VERCEL_OIDC_TOKEN），@vercel/blob 自己讀；.env 不放 BLOB_READ_WRITE_TOKEN。
// - local：寫進 public/uploads/（已在 .gitignore），網址是 /uploads/...。只給本機開發、e2e 用
//   （Vercel Function 的檔案系統是唯讀的，正式環境不能用，plan §3.5.1）。
// - memory：記憶體，給整合測試用（不連 Blob、不寫檔案）。
// 沒設 IMAGE_STORE：production 直接丟錯（不能默默寫進唯讀的檔案系統）；其他環境當作 local。
//
// 檔名（key）由 service 產生（products/{productId}/{uuid}.{jpg|png|webp}），這裡不再改名，也不加亂數後綴。
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { del, put } from '@vercel/blob';

export interface ImageStore {
  /** 存一張圖，回傳之後放進 products.image_url 的網址。同一個 key 已經有檔案 → 丟錯（不覆寫） */
  put(key: string, bytes: Uint8Array, contentType: string): Promise<string>;
  /** 刪掉 put 回傳過的網址。不是這個圖片空間的網址 → 丟錯 */
  delete(url: string): Promise<void>;
}

export class BlobImageStore implements ImageStore {
  async put(key: string, bytes: Uint8Array, contentType: string): Promise<string> {
    try {
      const blob = await put(key, Buffer.from(bytes), { access: 'public', contentType, addRandomSuffix: false });
      return blob.url;
    } catch (e) {
      throw withoutDetails(e);
    }
  }

  async delete(url: string): Promise<void> {
    try {
      await del(url);
    } catch (e) {
      throw withoutDetails(e);
    }
  }
}

/**
 * @vercel/blob 的錯誤物件可能帶著請求內容。只留 name、message 往外丟，runAdminAction 的 log（lib/http.ts loggable）
 * 和刪圖失敗的 log 都不會印出其他欄位（006 T17，security-checklist S5、S12）。
 */
function withoutDetails(e: unknown): Error {
  const clean = new Error(e instanceof Error ? e.message : '圖片空間發生錯誤');
  clean.name = e instanceof Error ? e.name : 'Error';
  return clean;
}

const LOCAL_URL_PREFIX = '/uploads/';

export class LocalImageStore implements ImageStore {
  constructor(private readonly root = path.join(process.cwd(), 'public', 'uploads')) {}

  /** key 或網址 → public/uploads/ 底下的實際路徑；跑出 public/uploads/ 外面 → 丟錯 */
  private fileOf(key: string): string {
    const file = path.resolve(this.root, key);
    if (!file.startsWith(this.root + path.sep)) throw new Error('圖片路徑不在 public/uploads/ 底下');
    return file;
  }

  // contentType 不用存：next dev／start 依副檔名回 Content-Type
  async put(key: string, bytes: Uint8Array): Promise<string> {
    const file = this.fileOf(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes, { flag: 'wx' }); // wx：已經有同名檔案就丟錯，不覆寫
    return LOCAL_URL_PREFIX + key;
  }

  async delete(url: string): Promise<void> {
    if (!url.startsWith(LOCAL_URL_PREFIX)) throw new Error('不是本機圖片空間的網址');
    await unlink(this.fileOf(url.slice(LOCAL_URL_PREFIX.length)));
  }
}

export type StoredImage = { key: string; bytes: Uint8Array; contentType: string };

const MEMORY_URL_PREFIX = 'https://memory-image-store.test/';

/** 整合測試用：檔案放在 files（網址 → 內容），測試直接檢查 */
export class MemoryImageStore implements ImageStore {
  readonly files = new Map<string, StoredImage>();

  async put(key: string, bytes: Uint8Array, contentType: string): Promise<string> {
    const url = MEMORY_URL_PREFIX + key;
    if (this.files.has(url)) throw new Error(`圖片已經存在：${key}`);
    this.files.set(url, { key, bytes: new Uint8Array(bytes), contentType });
    return url;
  }

  async delete(url: string): Promise<void> {
    if (!this.files.delete(url)) throw new Error('圖片空間裡沒有這個網址');
  }

  reset(): void {
    this.files.clear();
  }
}

/** IMAGE_STORE=memory 時用的那一個（整個行程共用，測試在 beforeEach 呼叫 reset()） */
export const memoryImageStore = new MemoryImageStore();

let blobStore: BlobImageStore | undefined;
let localStore: LocalImageStore | undefined;

/** 每次呼叫都重新看 IMAGE_STORE（測試可以在執行時切換） */
export function getImageStore(): ImageStore {
  const kind = process.env.IMAGE_STORE;
  switch (kind) {
    case 'blob':
      return (blobStore ??= new BlobImageStore());
    case 'local':
      return (localStore ??= new LocalImageStore());
    case 'memory':
      return memoryImageStore;
    case undefined:
    case '':
      if (process.env.NODE_ENV === 'production') {
        throw new Error('請設定 IMAGE_STORE（正式環境用 blob）');
      }
      return (localStore ??= new LocalImageStore());
    default:
      throw new Error(`IMAGE_STORE 只能是 blob、local 或 memory`);
  }
}

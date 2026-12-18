// 圖片大小的上限（規格 006 R3；plan §3.7.1）。畫面的預先檢查、伺服器的檢查、next.config.ts 共用同一組數字。
// next.config.ts 會 import 這個檔案：不要在這裡 import 別的模組（尤其是 `@/` 開頭的路徑）。

/** 圖片最多幾個位元組（2 MB，剛好等於可以；AC-02） */
export const MAX_IMAGE_BYTES = 2_097_152;

/**
 * Server Action 的 body 上限（next.config.ts 的 experimental.serverActions.bodySizeLimit）。
 * '2100kb' = 2,150,400 位元組，比 MAX_IMAGE_BYTES 多 53,248 位元組給 multipart 的分隔線、標頭和其他欄位。
 * 這個設定全站共用（登入、註冊也是），不要再調高（plan §3.7.1 選項 A 的缺點 ①）。
 */
export const ACTION_BODY_LIMIT = '2100kb';

// seed 帳號的檢查（001 T14、審查 F5）。決定見 specs/001-auth/tasks.md「已決定（2026-12-15，T14 開工前）」。
// 寫成不碰資料庫、不讀 process.env 的函式，讓 npm test 可以直接測；seed.ts 傳 process.env 進來。
export type SeedEnv = Record<string, string | undefined>;

const OLD_EXAMPLE_PASSWORD = 'Admin1234';
const MIN_PRODUCTION_LENGTH = 12;

export function isProductionEnv(env: SeedEnv): boolean {
  return env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production';
}

function isStrong(password: string): boolean {
  return [...password].length >= MIN_PRODUCTION_LENGTH && /[A-Za-z]/.test(password) && /[0-9]/.test(password);
}

/** 回傳去掉前後空白的管理員密碼；空值、舊範例值、正式環境的弱密碼都丟錯。 */
export function seedAdminPassword(env: SeedEnv): string {
  const password = env.SEED_ADMIN_PASSWORD?.trim();
  if (!password) throw new Error('請在 .env 設定 SEED_ADMIN_PASSWORD');
  if (password === OLD_EXAMPLE_PASSWORD) {
    throw new Error(`SEED_ADMIN_PASSWORD 不能用範例值 ${OLD_EXAMPLE_PASSWORD}，請換一組`);
  }
  if (isProductionEnv(env) && !isStrong(password)) {
    throw new Error(
      `正式環境的 SEED_ADMIN_PASSWORD 至少要 ${MIN_PRODUCTION_LENGTH} 個字元，而且要有英文字母和數字`,
    );
  }
  return password;
}

/** 示範會員：正式環境一律不建立；其他環境有設定 Email 和密碼才建立。 */
export function seedDemoUser(env: SeedEnv): { email: string; password: string } | null {
  if (isProductionEnv(env)) return null;
  const email = env.SEED_USER_EMAIL?.trim();
  const password = env.SEED_USER_PASSWORD?.trim();
  return email && password ? { email, password } : null;
}

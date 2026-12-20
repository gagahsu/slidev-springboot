// JWT 的簽發與驗證（ADR-002、plan §3.4）：HS256、sub = 會員 id、role、有效 120 分鐘。
// 驗證失敗（被改過、過期、別的密鑰、alg: none、格式不對）一律回 null，由呼叫的地方當作沒登入。
import { SignJWT, jwtVerify } from 'jose';
import type { SessionUser } from '@/lib/types';

export const TOKEN_TTL_SECONDS = 7200;
const ALG = 'HS256';
const MIN_SECRET_BYTES = 32;

export type TokenPayload = { userId: number; role: SessionUser['role']; iat: number; exp: number };

// 每次呼叫才讀環境變數：import 時不丟錯，build 不會因為沒設 JWT_SECRET 而壞掉。
function secretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('請在環境變數設定 JWT_SECRET（至少 32 bytes）');
  const key = new TextEncoder().encode(secret);
  if (key.byteLength < MIN_SECRET_BYTES) {
    throw new Error(`JWT_SECRET 太短：至少要 ${MIN_SECRET_BYTES} bytes`);
  }
  return key;
}

const toSeconds = (d: Date) => Math.floor(d.getTime() / 1000);

export async function signToken(user: Pick<SessionUser, 'id' | 'role'>, now: Date = new Date()): Promise<string> {
  const key = secretKey();
  const iat = toSeconds(now);
  return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: ALG })
    .setSubject(String(user.id))
    .setIssuedAt(iat)
    .setExpirationTime(iat + TOKEN_TTL_SECONDS)
    .sign(key);
}

export async function verifyToken(token: string, now: Date = new Date()): Promise<TokenPayload | null> {
  const key = secretKey(); // 密鑰設定錯誤要丟出來，不能當成「沒登入」蓋過去
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: [ALG], currentDate: now });
    const { sub, role, iat, exp } = payload;
    if (typeof sub !== 'string' || !/^[1-9]\d*$/.test(sub)) return null;
    const userId = Number(sub);
    if (!Number.isSafeInteger(userId)) return null;
    if (role !== 'USER' && role !== 'ADMIN') return null;
    if (typeof iat !== 'number' || typeof exp !== 'number') return null;
    return { userId, role, iat, exp };
  } catch {
    return null;
  }
}

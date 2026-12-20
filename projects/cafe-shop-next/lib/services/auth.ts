// 會員（001）的商業規則：註冊、登入。route.ts 與 Server Action 都呼叫這裡（constitution §2）。
// 回傳契約的 Login（{ token, name, role }），不回 Prisma 的 model（不含 passwordHash）。
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { BizError } from '@/lib/http';
import { signToken } from '@/lib/auth/token';
import { Prisma } from '@/lib/generated/prisma/client';
import type { Login, SessionUser } from '@/lib/types';
import type { LoginInput, RegisterInput } from '@/lib/validation/auth';

export const DUPLICATE_EMAIL_MESSAGE = '這個 Email 已經註冊過了';
const BCRYPT_ROUNDS = 10; // plan §3.2、§5 風險

/** 撞到 unique（同時註冊）；只看 code，不看 meta.target（driver adapter 的格式不同，plan §3.2） */
function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

async function toLogin(user: { id: number; name: string; role: Login['role'] }): Promise<Login> {
  return { token: await signToken(user), name: user.name, role: user.role };
}

/**
 * 註冊（R1、R2、R3、R5a）；成功等於登入（R4），回傳跟登入一樣的 { token, name, role }。
 * input 要先用 registerInput 整理過（Email 已經去空白、轉小寫；姓名已經 trim；手機沒填是 null）。
 */
export async function register(input: RegisterInput): Promise<Login> {
  const exists = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (exists) throw new BizError(409, DUPLICATE_EMAIL_MESSAGE);

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  try {
    const user = await prisma.user.create({
      // role 不從輸入拿，用資料庫預設的 USER（R2、AC-02）
      data: { email: input.email, passwordHash, name: input.name, phone: input.phone },
      select: { id: true, name: true, role: true },
    });
    return await toLogin(user);
  } catch (e) {
    // 兩個請求同時通過「先查」：後到的 create 撞 unique → 409，不是 500（R5a、AC-14）
    if (isUniqueViolation(e)) throw new BizError(409, DUPLICATE_EMAIL_MESSAGE);
    throw e;
  }
}

/**
 * 目前登入的人（R7、ADR-002）：token 驗證過之後，每次都查資料庫確認帳號還在，角色用資料庫的。
 * 帳號不存在回 null，由 lib/auth.ts 決定要回 401 還是當作沒登入。
 */
export async function findSessionUser(id: number): Promise<SessionUser | null> {
  return prisma.user.findUnique({ where: { id }, select: { id: true, name: true, role: true } });
}

/**
 * 結帳頁帶入的會員資料（004 R12、AC-17；004 plan §3.8）：只回姓名、手機（沒填是 null），不回其他欄位。
 * 帳號不存在回 null（頁面當作沒登入）。
 */
export async function getCheckoutProfile(id: number): Promise<{ name: string; phone: string | null } | null> {
  return prisma.user.findUnique({ where: { id }, select: { name: true, phone: true } });
}

export const LOGIN_FAILED_MESSAGE = '帳號或密碼錯誤';

// 帳號不存在時拿來比對的假雜湊（成本跟正式的一樣是 10），讓兩種失敗花的時間差不多（R5、plan §3.3）。
// 不是任何帳號的密碼；比對結果一律當作失敗。
const DUMMY_HASH = '$2b$10$WFlBiYrCQoikTGMFXKTkYenjCw14Jwx1r7QhjRBjoQYZlOt9SnYrq';

/**
 * 登入（R4、R4a、R5）：回傳 { token, name, role }。
 * input 要先用 loginInput 整理過（Email 已經去空白、轉小寫；密碼原樣）。
 * 帳號不存在、密碼錯都是 401 帳號或密碼錯誤，不區分。
 */
export async function login(input: LoginInput): Promise<Login> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, name: true, role: true, passwordHash: true },
  });
  // 帳號不存在也跑一次 compare（security-checklist S9）
  const matched = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matched) throw new BizError(401, LOGIN_FAILED_MESSAGE);
  return toLogin(user);
}

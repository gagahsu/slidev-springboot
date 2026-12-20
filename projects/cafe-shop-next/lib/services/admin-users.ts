// 後台的會員列表（唯讀；規格 006 R10、AC-36；plan §2）。頁面（app/admin/users/page.tsx）呼叫這裡（constitution §2）。
// 只 select 明確的欄位，**沒有 passwordHash**（constitution §2：不直接回 Prisma 的 model）。
// 規格 §1：不能改會員資料、不能新增管理員，所以這裡只有讀。
// 規格 v2.1 R10：只列一般會員（role = USER），管理員帳號不列，總筆數也不算。
import { prisma } from '@/lib/db';
import type { Prisma } from '@/lib/generated/prisma/client';
import { toTaipeiLocalIso } from '@/lib/orders/time';
import type { AdminPage, AdminUserListItem } from '@/lib/types';
import { ADMIN_PAGE_SIZE, type AdminUserListQuery } from '@/lib/validation/admin';

/** Prisma 的 contains 不會跳脫 % 和 _（跟 002 lib/services/catalog.ts 同一個做法） */
function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * 會員列表（R10）：新註冊的在前（一樣時 id 大的在前），每頁 20 筆；可以用姓名或 Email 的一段搜尋（大小寫不分）。
 * 訂單數算全部狀態。query 要先用 parseAdminUserListQuery 整理過。
 */
export async function listUsers(query: AdminUserListQuery): Promise<AdminPage<AdminUserListItem>> {
  const { page, q } = query;
  const where: Prisma.UserWhereInput =
    q === undefined
      ? { role: 'USER' }
      : {
          role: 'USER',
          OR: [
            { name: { contains: escapeLike(q), mode: 'insensitive' } },
            { email: { contains: escapeLike(q), mode: 'insensitive' } },
          ],
        };

  const [totalElements, rows] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: page * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      select: { id: true, name: true, email: true, phone: true, createdAt: true, _count: { select: { orders: true } } },
    }),
  ]);

  return {
    content: rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      phone: r.phone,
      createdAt: toTaipeiLocalIso(r.createdAt),
      orderCount: r._count.orders,
    })),
    page,
    size: ADMIN_PAGE_SIZE,
    totalElements,
    totalPages: Math.ceil(totalElements / ADMIN_PAGE_SIZE),
  };
}

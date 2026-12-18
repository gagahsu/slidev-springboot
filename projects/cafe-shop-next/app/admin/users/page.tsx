// 後台：會員列表（唯讀；規格 006 R10、AC-36；plan §3.8.1）。不顯示密碼（service 本來就沒有選 passwordHash）。
// 第一行 requireAdminPage()：沒登入轉 /login?next=/admin、USER 看 403（AC-07）；不靠 layout。
// instant = false：權限要在回應開始前決定，整頁在請求時算完；searchParams 直接 await，不另外包 <Suspense>（plan §3.8.1）。
import { AdminPagination } from '@/components/admin/AdminPagination';
import { displayTime } from '@/components/orders/format';
import { requireAdminPage } from '@/lib/auth';
import { listUsers } from '@/lib/services/admin-users';
import { parseAdminUserListQuery } from '@/lib/validation/admin';

export const instant = false;

export default async function AdminUsersPage({ searchParams }: PageProps<'/admin/users'>) {
  await requireAdminPage();
  const query = parseAdminUserListQuery(await searchParams);
  const result = await listUsers(query);
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold">會員</h1>

      <form method="get" action="/admin/users" className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <label htmlFor="user-q">搜尋</label>
        <input
          id="user-q"
          name="q"
          defaultValue={query.q ?? ''}
          placeholder="姓名或 Email"
          className="rounded border border-black/20 px-3 py-1.5 dark:border-white/25 dark:bg-transparent"
        />
        <button type="submit" className="rounded border border-black/20 px-3 py-1.5 dark:border-white/25">
          查詢
        </button>
      </form>

      {result.content.length === 0 ? (
        <p className="mt-6 text-zinc-500">沒有符合的會員。</p>
      ) : (
        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="border-b border-black/10 text-left text-zinc-500 dark:border-white/15">
              <th className="py-2 font-normal">姓名</th>
              <th className="py-2 font-normal">Email</th>
              <th className="py-2 font-normal">手機</th>
              <th className="py-2 font-normal">註冊時間</th>
              <th className="py-2 text-right font-normal">訂單數</th>
            </tr>
          </thead>
          <tbody>
            {result.content.map((u) => (
              <tr key={u.id} className="border-b border-black/5 dark:border-white/10" data-testid="admin-user-row">
                <td className="py-2">{u.name}</td>
                <td className="py-2">{u.email}</td>
                <td className="py-2">{u.phone ?? '—'}</td>
                <td className="py-2">{displayTime(u.createdAt)}</td>
                <td className="py-2 text-right">{u.orderCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <AdminPagination basePath="/admin/users" params={{ q: query.q }} page={result.page} totalPages={result.totalPages} />
    </main>
  );
}

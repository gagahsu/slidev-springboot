// 後台版面：只有導覽（006 T3）。
// **這裡不做權限檢查**：layout 在換頁時不一定重新執行，擋不住人（plan §3.1 第 2 點、§3.8.1）。
// 權限放在每一個 page.tsx 的第一行 await requireAdminPage()，和每一個 action 的 runAdminAction。
// layout 也不讀 cookies()，保持靜態；各頁自己 export const instant = false。
// 還沒做的頁面（商品、訂單、會員、報表）在 006 後面的任務補上，連結先放著。
import Link from 'next/link';

const NAV = [
  { href: '/admin', label: '摘要' },
  { href: '/admin/products', label: '商品' },
  { href: '/admin/categories', label: '分類' },
  { href: '/admin/orders', label: '訂單' },
  { href: '/admin/users', label: '會員' },
  { href: '/admin/reports', label: '報表' },
] as const;

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <div className="flex flex-1 flex-col">
      <nav aria-label="後台選單" className="border-b border-black/10 bg-zinc-50 dark:border-white/15 dark:bg-zinc-900">
        <ul className="mx-auto flex w-full max-w-5xl flex-wrap gap-4 px-4 py-2 text-sm">
          {NAV.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="hover:underline">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {children}
    </div>
  );
}

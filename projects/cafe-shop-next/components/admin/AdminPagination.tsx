// 後台列表的分頁（訂單、會員；規格 006 R10）。page 從 0 開始，畫面上顯示從 1 開始；換頁時保留其他的網址參數（篩選、搜尋）。
import Link from 'next/link';

type Props = {
  /** 例如 /admin/orders */
  basePath: string;
  /** 換頁時要保留的參數（沒有值的不放進網址） */
  params: Record<string, string | undefined>;
  page: number;
  totalPages: number;
};

function href(basePath: string, params: Props['params'], page: number): string {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') search.set(k, v);
  if (page > 0) search.set('page', String(page));
  const s = search.toString();
  return s ? `${basePath}?${s}` : basePath;
}

export function AdminPagination({ basePath, params, page, totalPages }: Props) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="分頁" className="mt-4 flex items-center justify-center gap-3 text-sm">
      {page > 0 && page < totalPages && <Link href={href(basePath, params, page - 1)}>上一頁</Link>}
      <span>
        第 {Math.min(page + 1, totalPages)} / {totalPages} 頁
      </span>
      {page < totalPages - 1 && <Link href={href(basePath, params, page + 1)}>下一頁</Link>}
    </nav>
  );
}

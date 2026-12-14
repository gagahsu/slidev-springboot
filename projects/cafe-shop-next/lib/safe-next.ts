// 登入、註冊成功後去哪裡（規格 R11；plan §3.6）。
// 只接受本站的路徑：字串、`/` 開頭、第二個字不是 `/` 也不是 `\`
// （瀏覽器會把 `/\evil.example` 當成 `//evil.example`，也就是別的網站）；其他一律回首頁，避免 open redirect。
export function safeNext(next: unknown): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return '/';
  if (next[1] === '/' || next[1] === '\\') return '/';
  return next;
}

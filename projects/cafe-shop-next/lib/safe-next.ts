// 登入、註冊成功後去哪裡（規格 R11；plan §3.6）。
// 只接受本站的路徑：字串、`/` 開頭、第二個字不是 `/` 也不是 `\`
// （瀏覽器會把 `/\evil.example` 當成 `//evil.example`，也就是別的網站）；其他一律回首頁，避免 open redirect。
// 含控制字元（\x00-\x1F、\x7F）的一律回首頁：瀏覽器解析網址時會刪掉 tab／換行，
// `/\t/evil.example` 會變成 `//evil.example`（T10，安全審查 F1）。
// 最後再用 URL 解析確認結果還是本站。
const CONTROL_CHARS = /[\x00-\x1F\x7F]/;
const BASE = 'http://x';

export function safeNext(next: unknown): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return '/';
  if (next[1] === '/' || next[1] === '\\') return '/';
  if (CONTROL_CHARS.test(next)) return '/';
  try {
    if (new URL(next, BASE).origin !== BASE) return '/';
  } catch {
    return '/';
  }
  return next;
}

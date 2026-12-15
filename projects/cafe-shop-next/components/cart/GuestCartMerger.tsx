'use client';
// 登入（或註冊）後把訪客購物車合併進資料庫（003 R7、R10；AC-09、AC-10；plan §3.3）。
// 放在 SiteHeader 的 <AccountNav> 已登入分支：登入、註冊、登入過期後重新登入都會經過這裡。
// - 瀏覽器的購物車是空的 → 什麼都不做。
// - navigator.locks 讓同一個瀏覽器的多個分頁只有一個在合併；拿到鎖之後再讀一次 localStorage
//   （另一個分頁可能已經合併完清掉了）。不支援的瀏覽器就不鎖。
// - 只送 variantId、quantity（價格不送，constitution §3），最多 50 行（MAX_MERGE_LINES）。
// - 200 → 清掉 localStorage、router.refresh()（畫面改用資料庫的購物車，金額以後端為準）；被調整或略過的不通知（規格 §3）。
// - 400 → 資料本身有問題，再送也一樣：清掉。401、5xx、網路錯誤 → 保留，下次換頁再試（pathname 變了會再跑一次）。
// - 403 → 只會是 Origin 不符（網域或 proxy 設定），重新登入、換頁都解決不了：保留 localStorage（不是客人造成的，
//   不能讓購物車不見），這個分頁不再重試（記在 sessionStorage），console.error 留紀錄，畫面不顯示訊息（T15）。
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { MAX_MERGE_LINES } from '@/lib/cart/rules';
import { clearGuestCart, readGuestCart } from './guest-cart-store';

const LOCK_NAME = 'cafe-shop.cart-merge';

type MergeResult = 'merged' | 'kept' | 'nothing';

/** 同一個分頁裡同時只跑一次（開發模式的 StrictMode 會讓 effect 跑兩次） */
let inFlight: Promise<MergeResult> | null = null;

/** 這個分頁收過 403，不再送合併（sessionStorage：換頁、重新整理都還在，關掉分頁就沒了） */
const FORBIDDEN_KEY = 'cafe-shop.cart-merge.forbidden';

function isForbiddenInThisTab(): boolean {
  try {
    return window.sessionStorage.getItem(FORBIDDEN_KEY) !== null;
  } catch {
    return false; // sessionStorage 不能用：照常合併
  }
}

function markForbiddenInThisTab() {
  try {
    window.sessionStorage.setItem(FORBIDDEN_KEY, '1');
  } catch {
    // 記不住就算了：下次換頁會再送一次，跟原本一樣
  }
}

async function mergeOnce(): Promise<MergeResult> {
  // 拿到鎖之後才讀：另一個分頁可能剛合併完
  const items = readGuestCart();
  if (items.length === 0) return 'nothing';

  const body = {
    items: items.slice(0, MAX_MERGE_LINES).map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
  };
  let res: Response;
  try {
    res = await fetch('/api/cart/merge', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return 'kept'; // 網路錯誤：下次再試
  }
  if (res.ok || res.status === 400) {
    clearGuestCart();
    return res.ok ? 'merged' : 'nothing';
  }
  if (res.status === 403) {
    markForbiddenInThisTab();
    console.error('[GuestCartMerger] 合併購物車被拒絕（403，Origin 不符？），這個分頁不再重試；訪客購物車保留在 localStorage');
  }
  return 'kept'; // 401、403、5xx
}

function mergeWithLock(): Promise<MergeResult> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks) return mergeOnce();
  // TypeScript 的 DOM 型別把 async callback 的結果標成 Promise<Promise<T>>；實際上會攤平，.then 只是讓型別對上
  return locks.request(LOCK_NAME, mergeOnce).then((r) => r);
}

export function GuestCartMerger() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isForbiddenInThisTab() || readGuestCart().length === 0) return;
    if (!inFlight) {
      inFlight = mergeWithLock()
        .catch((): MergeResult => 'kept')
        .finally(() => {
          inFlight = null;
        });
    }
    let active = true;
    inFlight.then((result) => {
      if (active && result === 'merged') router.refresh();
    });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  return null;
}

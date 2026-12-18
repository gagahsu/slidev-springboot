import type { NextConfig } from "next";
import { ACTION_BODY_LIMIT } from "./lib/images/limits";

/**
 * 商品圖片的 Vercel Blob 主機名（006 plan §3.5.3、§3.8.4）：`<store-id>.public.blob.vercel-storage.com`。
 * 建立 Blob store 之後才知道，preview 和正式是不同的 store，所以從環境變數帶入。
 * 寫完整的主機名（不用萬用字元），只放行 /products/** 底下的圖（security-checklist S10）。
 * 沒設（本機 IMAGE_STORE=local，圖片在 /uploads/ 底下）就不加。
 */
function blobRemotePatterns(): URL[] {
  const host = process.env.BLOB_PUBLIC_HOST?.trim();
  if (!host) return [];
  if (!/^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/i.test(host)) {
    throw new Error("BLOB_PUBLIC_HOST 要是 <store-id>.public.blob.vercel-storage.com（不含 https:// 和路徑）");
  }
  return [new URL(`https://${host}/products/**`)];
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // forbidden() 要用（001 plan §3.5；2026-12-14 同意使用 experimental）
    authInterrupts: true,
    // Server Action 的 body 上限：預設 1 MB 會擋掉 2 MB 的商品圖片（006 plan §3.7.1，T-Q5 同意使用 experimental）。
    // 全站共用（登入、註冊也是），只放寬到 '2100kb'，不要再調高。
    serverActions: { bodySizeLimit: ACTION_BODY_LIMIT },
  },
  images: {
    remotePatterns: blobRemotePatterns(),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

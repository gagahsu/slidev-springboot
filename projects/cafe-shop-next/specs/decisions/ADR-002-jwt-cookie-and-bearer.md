# ADR-002 登入憑證：瀏覽器用 httpOnly cookie，`/api/**` 也接受 Bearer

- 狀態：已採用（2026-12-14）
- 參與：你（接案工程師）

## 背景
001-auth 原本寫「之後每個請求帶 `Authorization: Bearer <token>`」。後台改用 `/admin` 頁面 + Server Actions（006-admin v1.2）之後，瀏覽器直接打開頁面、呼叫 Server Action 都不會自動帶這個 header，001 的 AC-06、AC-11、AC-12 做不到。同時 `openapi.yaml` 的契約是 Bearer，登入 API 也要在回應裡回傳 token。

## 選項
1. **只用 Bearer**：符合契約；但伺服器端畫的頁面、Server Action 拿不到登入狀態，token 只能放在 localStorage（XSS 讀得到）。不採用。
2. **只用 cookie**：瀏覽器最方便；但契約與 API 測試（curl、Playwright 的 request）都以 Bearer 為準，要改契約。不採用。
3. **兩個都接受**：登入時設 httpOnly cookie，同時照契約在回應裡回傳 token；瀏覽器的頁面與 Server Action 用 cookie，`/api/**` 也接受 Bearer。

## 決定
選 3（你拍板）。細節：
- **同一個 JWT**：HS256，`sub` = 會員 id、`role`，有效 120 分鐘（001 R4）。密鑰 `JWT_SECRET` 只在環境變數。
- **cookie**：名稱 `session`；`HttpOnly`、`SameSite=Lax`、`Path=/`、`Max-Age=7200`；正式環境加 `Secure`。登入、註冊成功時設定。
  - 用 `Lax` 不用 `Strict`：綠界付款完成後是從綠界的網域把客人的瀏覽器帶回我們的網站（005 流程第 4 步），`Strict` 會讓客人回來時看起來像沒登入。
- **讀取順序**：有 `Authorization: Bearer` 就用它；沒有才看 cookie。兩個都沒有、或驗證失敗（過期、被改過、帳號不存在）一律當作沒登入（001 R7）。
- **每次都查資料庫確認帳號還在、角色用資料庫的**（不只相信 token 裡的 `role`）。
- **共用一支 `lib/auth.ts`**：`getSession()`（頁面、Server Action，用 `cookies()`）與 `requireUser(req)` / `requireAdmin()`；route.ts 和 Server Action 不自己解析 token。

## 後果
- **CSRF**：cookie 會被瀏覽器自動帶上，所以
  - Server Action：Next.js 內建比對 `Origin` 與 `Host`（有 `x-forwarded-host` 時用它），不能關掉。但**請求沒帶 `Origin` 時 Next 不比對、直接放行**（`node_modules/next/dist/docs/app/api-reference/config/next-config-js/serverActions.md` 的 `allowedOrigins`）。這種情況靠 `SameSite=Lax` 擋：別的網站發出的跨站 POST 不會帶 `session` cookie，`getSession()` 讀不到登入狀態，後台 Server Action 回 403 `沒有權限`（`requireAdminAction`）。
  - `/api/**` 用 cookie 認證的非 GET 請求：檢查 `Origin` 必須是自己的網站，否則 403；用 Bearer 的請求不需要（別的網站拿不到 token）。
  - **登入、註冊 API（`POST /api/auth/login`、`/api/auth/register`）**：它們不用 cookie 認證，但會**設定** cookie，別的網站可以用表單讓客人在不知情下登入攻擊者的帳號（login CSRF）。所以：
    - 只收 `Content-Type: application/json`，其他一律 400 `資料格式不正確`（別的網站的表單送不出 JSON 的 Content-Type，用 `fetch` 送又會先被 CORS 預檢擋下）。
    - 有帶 `Origin` 而且不是自己的網站 → 403 `沒有權限`。
    - 沒帶 `Origin` 放行：給瀏覽器以外的程式（curl、App）用。
  - `SameSite=Lax` 再擋一層跨站 POST。
- **登出**：要有清掉 cookie 的方式。~~001 目前沒有「登出」的規則與 AC，要另外補規格~~ → 已補：001-auth v1.3 R9、R10、AC-22（登出清 cookie、回首頁；Bearer 的 token 不撤銷，到期為止，林店長接受）。
- **測試**：API 的整合測試用 Bearer（照契約）；Playwright 的畫面流程走真的登入，靠 cookie。
- `docs/security-checklist.md` 審登入、route.ts、Server Action 時，多看一項「cookie 認證的非 GET 有沒有檢查 Origin」。
- 001-auth R4 改成不綁技術的寫法，指到這份 ADR（001 v1.2）。

## 修訂紀錄
| 日期 | 內容 | 同意 |
| ---- | ---- | ---- |
| 2026-12-14 | 001-auth T9 安全審查（F2）：登入、註冊 API 只收 `Content-Type: application/json`（否則 400 `資料格式不正確`）；有帶 `Origin` 而且不是本站 → 403 `沒有權限`；沒帶 `Origin` 放行。實作見 001 tasks T11 | 接案工程師 |
| 2026-12-15 | 001-auth T9 安全審查（F3）：「後果／CSRF／Server Action」補上 Next 在沒帶 `Origin` 時不比對，這種情況靠 `SameSite=Lax` 擋。只改文件，程式不變。見 001 tasks T12 | 接案工程師 |

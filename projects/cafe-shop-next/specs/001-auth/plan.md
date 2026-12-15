# 001 會員與權限：技術計畫

> 對應規格 v1.6。規格寫「做什麼」，這份寫「怎麼做」。不可以違反 `specs/constitution.md`。
> 登入憑證的做法照 `decisions/ADR-002`（同一個 JWT：瀏覽器用 httpOnly cookie，`/api/**` 也接受 Bearer）。
> API 欄位以 `specs/contracts/openapi.yaml` 1.3.0 為準（`/api/auth/register`、`/api/auth/login`、`Unauthorized`、`Forbidden`）。

## 1. 做法摘要
註冊、登入有兩個入口，共用同一個 service：契約裡的 `POST /api/auth/register`、`/api/auth/login`（給 API 用，回 token 也設 cookie），以及 `/register`、`/login` 頁面的 Server Action（只設 cookie）。
所有「誰在登入」的判斷都在 `lib/auth.ts`：產生／驗證 JWT（jose，HS256，120 分鐘）、讀 Bearer 或 cookie、每次查資料庫確認帳號還在、角色以資料庫為準。route.ts、頁面、Server Action 只呼叫 `requireUser` / `requireAdmin*`，不自己解析 token。
要特別小心的地方：Email 的整理要在註冊與登入**同一個函式**裡做（R1、R4a）；同時註冊靠資料庫的 unique 擋，把 Prisma 的 `P2002` 轉成 409（R5a）；401／403 的訊息集中成常數（R8）。
另外先修 002 留下的問題：`handle()` 會把 Next 的內部錯誤（prerender 中斷、`notFound()`、`redirect()`）當成錯誤印出來（T0）。

## 2. 檔案
| 層 | 檔案 | 做什麼 |
| -- | ---- | ------ |
| 資料庫 | `prisma/schema.prisma` | 不用改（`User.email @unique`、`name VarChar(20)`、`phone VarChar(10)?`、`role` 已經有） |
| 共用 | `lib/http.ts` | T0：`handle()` 的 catch 第一行 `unstable_rethrow(e)`（`next/navigation`） |
| 契約 | `lib/contract/openapi.d.ts` | 重新產生（openapi 1.2.0）；`npm run contract:check` 要過 |
| 契約 | `lib/types.ts` | 加 `Login`、`RegisterRequest`、`LoginRequest`、`SessionUser`（`{ id, name, role }`，不含 `passwordHash`） |
| 請求檢查 | `lib/validation/auth.ts` | `normalizeEmail()`、`registerInput`、`loginInput`（zod）；錯誤訊息常數 `AUTH_MESSAGES`（規格 R8a） |
| 共用 | `lib/safe-next.ts` | `safeNext(next)`：站內路徑才回傳，否則 `'/'`（規格 R11） |
| 登入憑證 | `lib/auth/token.ts` | `signToken(user, now?)`、`verifyToken(token, now?)`（jose）；`JWT_SECRET` 少於 32 bytes 直接丟錯 |
| 登入憑證 | `lib/auth/session.ts` | `SESSION_COOKIE = 'session'`、cookie 選項（ADR-002）、`setSessionCookie(token)`、`clearSessionCookie()` |
| 權限 | `lib/auth.ts` | `UNAUTHORIZED_MESSAGE = '請先登入'`、`FORBIDDEN_MESSAGE = '沒有權限'`；`requireUser(req)`（route.ts）、`getSession()`（頁面／Server Action，讀 `cookies()`）、`requireAdminPage()`、`requireAdminAction()`（§3.5） |
| service | `lib/services/auth.ts` | `register(input)`、`login(input)`：回 `{ token, name, role }`；`P2002` → 409 |
| API | `app/api/auth/register/route.ts`、`app/api/auth/login/route.ts` | 讀 JSON、zod、呼叫 service、設 cookie、`handle()` |
| Server Action | `app/actions/auth.ts` | `registerAction`、`loginAction`（給 `useActionState`）、`logoutAction`（清 cookie、`redirect('/')`） |
| 頁面 | `app/login/page.tsx`、`app/register/page.tsx`、`components/auth/LoginForm.tsx`、`RegisterForm.tsx` | 表單（client component，`useActionState` 顯示錯誤訊息） |
| 頁面 | `components/layout/SiteHeader.tsx`、`app/layout.tsx` | 頁首：沒登入顯示「登入」「註冊」；登入後顯示姓名與「登出」按鈕（`<form action={logoutAction}>`） |
| 頁面 | `app/admin/page.tsx`（暫時的空殼，006 會換掉）、`app/forbidden.tsx` | `requireAdminPage()`；403 頁面顯示「沒有權限」 |
| 設定 | `next.config.ts` | `experimental.authInterrupts: true`（`forbidden()` 要用，§3.5） |
| 測試工具 | `tests/integration/helpers/auth-fixtures.ts` | `createUser({ role })`（直接寫資料庫、bcrypt）、`bearer(user)`、`expiredToken(user)` |

不在這份計畫：後台的實際功能（006）、購物車合併（003 會在登入成功後呼叫 `/api/cart/merge`）、`/api/cron/**` 的密鑰驗證（004 做，`requireCronSecret()` 也放 `lib/auth.ts`）。

## 3. 關鍵設計

### 3.1 欄位整理（R1、R4a、R8a、AC-13、AC-15～AC-21、AC-23～AC-25）
- `normalizeEmail(s) = s.trim().toLowerCase()`，註冊與登入都用它；資料庫只存整理後的值（AC-03、AC-13）。
- 長度一律用「字」算：`[...s].length`（code point），不用 `s.length`（UTF-16，emoji 會算成 2）。跟 PostgreSQL `VarChar(20)` 的算法一樣，不會發生「檢查過了、存的時候爆掉」。
- 姓名：`trim()` 後 1～20 字，存 trim 後的值。密碼：原樣，8～50 字。手機：`undefined`／`null`／`""` → `null`；其他要符合 `^09\d{8}$`。
- Email 格式：zod `z.email()`，在 trim + 小寫**之後**檢查。
- 只取允許的欄位（`name, email, password, phone`），`role` 等多餘欄位直接丟掉、不報錯（AC-02，security-checklist S3）。
- 訊息照規格 R8a 一字不差，集中在 `AUTH_MESSAGES`，zod 與測試都引用它；測試另外寫死規格的字串比一次，避免常數被改了測試還過。
- 錯誤一次只回第一個（R8），檢查順序：姓名 → Email → 密碼 → 手機（AC-23）。zod 的 `issues[0]` 就是第一個（object 的欄位照定義順序檢查），`handle()` 已經會轉成 400。
  - 同一個欄位的檢查順序：先「沒填」（trim 後是空的 → `請填寫…`），再長度／格式。密碼沒填 = 空字串（不 trim，`"   "` 算 3 個字元 → `密碼至少要 8 個字元`）。
- `資料格式不正確`（AC-25）：route 先 `req.json()`，失敗 → `BizError(400, AUTH_MESSAGES.badRequest)`；body 不是物件、欄位型別不對（`z.string()` 的型別錯誤）也用這個訊息。欄位**沒給**（`undefined`）當作沒填，回 `請填寫…`。
- NUL 字元（R8a v1.6，T13）：PostgreSQL 的 `text`／`varchar` 不能存 `\u0000`，查詢參數含 NUL 也會被拒絕（原本回 500）。註冊的姓名、Email 與登入的 Email 含 `\u0000` → `資料格式不正確`，放在該欄位「沒填」的檢查之前，所以照姓名 → Email 的順序當作該欄位的第一個錯誤。密碼只做 bcrypt 不存、手機有 regex，不另外擋；其他控制字元不擋。
- 登入的 `loginInput` 只檢查「有填」（trim 後的 Email 或密碼是空字串 → `請填寫 Email 和密碼`）：Email 格式不對**不回 400**，照樣去查、查不到回 401 `帳號或密碼錯誤`（AC-24）。

### 3.2 註冊與同時註冊（R2、R3、R5a、AC-01～AC-03、AC-10、AC-14）
- `register()`：先 `findUnique({ email })` 有就 409（一般情況訊息清楚）；再 `create`，`role` 不從輸入拿，用資料庫預設 `USER`。
- 兩個請求同時通過「先查」：第二個 `create` 會撞 `email` 的 unique → Prisma 丟 `PrismaClientKnownRequestError`，`code === 'P2002'` → 轉成 `BizError(409, '這個 Email 已經註冊過了')`。只看 `code`，不看 `meta.target`（driver adapter 的 `meta` 格式不一樣）。
- 密碼：`bcrypt.hash(password, 10)`（bcryptjs）。成本 10 在 Vercel 上大約 50～100ms，見 §5 風險。
- 超過 72 bytes 的部分不作用：規格 §4 接受，不先做 SHA-256、不擋。不要用 `bcrypt.truncates()` 去擋或警告（那會變成新規則）。
- 註冊成功等於登入（R4）：回傳跟登入一樣的 `{ token, name, role }`，route 與 Server Action 都設 cookie。

### 3.3 登入（R4、R4a、R5、AC-04、AC-13）
- `login()`：`normalizeEmail` → `findUnique` → `bcrypt.compare`。帳號不存在時**也跑一次** `bcrypt.compare`（跟一個固定的假雜湊比），讓兩種失敗花的時間差不多，訊息都是 `帳號或密碼錯誤`（R5、security-checklist S9）。
- 失敗次數不限制（規格 §4 不做）。

### 3.4 token、cookie、讀取順序（ADR-002、R7、AC-05、AC-08）
- JWT：`{ sub: String(user.id), role }`，`iat`、`exp = iat + 7200`；`jose` 的 `jwtVerify` 指定 `algorithms: ['HS256']`（擋 `alg: none`）。`signToken`／`verifyToken` 可以傳 `now`，測試用來做「過期」，不用真的等。
- cookie：`session`；`httpOnly`、`sameSite: 'lax'`、`path: '/'`、`maxAge: 7200`、`secure: process.env.NODE_ENV === 'production'`。
- `requireUser(req)`：
  1. 有 `Authorization: Bearer xxx` 就用它（**有帶但驗證失敗就是 401，不再退回去看 cookie**）；沒有才看 `req.cookies.get('session')`。
  2. 驗證失敗、過期、`sub` 不是正整數、資料庫查不到 → `BizError(401, UNAUTHORIZED_MESSAGE)`（AC-05、AC-08）。
  3. 用 cookie 認證、而且不是 GET／HEAD：`Origin` 要等於自己的網站（比對 `req.nextUrl.origin`；`Origin` 沒帶也當作不符），否則 `BizError(403, FORBIDDEN_MESSAGE)`。用 Bearer 不檢查。
  4. 回 `SessionUser`（角色用資料庫的）。
- `getSession()`：頁面、Server Action 用；讀 `cookies()`，失敗回 `null`（不丟錯），由呼叫的地方決定要轉址還是 403。
- `handle()` 已經把 `BizError` 轉成 `{ code, message, data: null }`，所以 401 的 body 自然是 `{ code: 401, message: "請先登入", data: null }`（R8）。

### 3.5 後台權限（R6、AC-06、AC-07、AC-11、AC-12）
- `requireAdminPage()`（`/admin` 底下每個 page 都呼叫，不只放 layout）：`getSession()` 是 `null` → `redirect('/login?next=/admin')`（AC-11）；不是 `ADMIN` → `forbidden()`，由 `app/forbidden.tsx` 顯示「沒有權限」，HTTP 403（AC-06）。
  - `forbidden()` 要開 `experimental.authInterrupts`（2026-12-14 你同意使用）。這是 experimental；如果之後版本有問題，退路是 page 直接畫「沒有權限」，AC-06 只要求「看到 403 頁面」。
- `requireAdminAction()`（後台每個 Server Action 第一行，security-checklist S11）：沒登入或不是 `ADMIN` → 回 `{ code: 403, message: '沒有權限', data: null }`，action 直接 return，不改資料（AC-12）。後台 Server Action 的回傳格式統一用 `AppResponse`，006 沿用。
  - 沒登入呼叫後台 Server Action 也回 403（不是 401）：Server Action 只會從後台頁面發出，頁面本身已經擋了沒登入的人。
- 001 只做一個暫時的 `app/admin/page.tsx`（標題「後台」）讓 AC-06／07／11 能測；AC-12 在 001 用一個測試專用的 action 呼叫 `requireAdminAction()` 驗證，真正的後台 action 由 006 AC-07 再驗一次。

### 3.6 頁面與登出（R9、R11、AC-22、AC-26～AC-28）
- `/login`、`/register`：Server Component 外框 + client 表單；`next` 用 hidden input 帶進 Server Action，成功後 `redirect(safeNext(next))`。
- `safeNext(next)`：字串、`/` 開頭、第二個字不是 `/` 也不是 `\`（瀏覽器會把 `/\evil.example` 當成 `//evil.example`），否則回 `'/'`（AC-27，避免 open redirect）。純函式，單元測試。
  - 含控制字元（`\x00-\x1F`、`\x7F`）一律回 `'/'`：瀏覽器解析網址時會刪掉 tab／換行，`/\t/evil.example` 會變成 `//evil.example`（T10，安全審查 F1）。
  - 最後用 `new URL(next, 'http://x').origin === 'http://x'` 再確認一次解析結果是本站（解析失敗也回 `'/'`），不只靠字串規則。
- 已經登入的人打開 `/login`、`/register`：`getSession()` 有值就 `redirect('/')`（AC-28）。
- 註冊頁也接受 `next`（從登入頁的「註冊」連結帶過去），規則一樣。
- 頁首：`SiteHeader` 讀 `getSession()`，因為讀了 `cookies()`，在 `cacheComponents: true` 底下要包 `<Suspense>`（寫之前先查 `node_modules/next/dist/docs/`）。
- 登出：`<form action={logoutAction}>` 的按鈕；`logoutAction` = `clearSessionCookie()` + `redirect('/')`。只清這個瀏覽器的 cookie，token 本身不作廢（R10）。
- 003 要的「登入後合併購物車」：003 的計畫再決定掛在哪裡（登入成功後的頁面或 client 端），001 不先做。

### 3.7 T0：`handle()` 不要吞掉 Next 的內部錯誤
- 現況：route 在 build／prerender 時呼叫 `connection()` 等 request-time API，Next 會丟一個內部錯誤來中斷 prerender；`handle()` 的 catch 把它 `console.error` 後回 500。`notFound()`、`redirect()`、`forbidden()` 也會被吃掉。
- 修法：catch 第一行 `unstable_rethrow(e)`（照 `node_modules/next/dist/docs/app/api-reference/functions/unstable_rethrow.md`），再判斷 `BizError`／`ZodError`／其他。
- 001 之後 `requireAdmin*` 會用 `redirect()`／`forbidden()`，所以 T0 要在其他任務前做完。
- 非預期錯誤的 log（T13，security-checklist S12）：Prisma 的錯誤物件可能帶著查詢內容（例如 Email），`console.error` 只印 `name` 和 `code`，不印整個物件；其他錯誤照舊印出。

## 4. 測試計畫
| AC | 測試檔 | 種類 |
| -- | ------ | ---- |
| — | `tests/unit/http.test.ts`（加） | 單元（T0）：`handle()` 裡丟 `notFound()`／`redirect()` 會原樣丟出去、不印 `console.error`；一般錯誤仍是 500 |
| AC-01、AC-02、AC-03、AC-10、AC-16、AC-18、AC-19 | `tests/integration/auth-register.test.ts` | 資料庫：打 `POST /api/auth/register`；200 有 token、角色 `USER`、有 `Set-Cookie: session=…; HttpOnly; SameSite=Lax`；多塞 `role` 還是 `USER`；大小寫／空白不同的 Email 409；密碼 `$2` 開頭；姓名存 trim 後的值；手機 `""`／`null`／不給都存 `null`；`expectContract` |
| AC-14 | 同上 | 資料庫：`Promise.all` 同時送兩個相同 Email → 狀態碼排序後是 `[200, 409]`、`count = 1`；另外直接測 service：`create` 丟 `P2002` 會變成 409 |
| AC-13、AC-04、AC-18 | `tests/integration/auth-login.test.ts` | 資料庫：`  User@Cafe.TEST  ` 能登入；不存在／密碼錯都是 401 `帳號或密碼錯誤`；8 字、50 字的密碼能登入；`expectContract` |
| AC-15、AC-17、AC-20、AC-21、AC-23、AC-24（400 部分）、R1 整理規則 | `tests/unit/auth-validation.test.ts` | 單元：`registerInput`／`loginInput` 的整理結果與第一個錯誤訊息（一字不差）；emoji 姓名用 code point 算 |
| AC-15、AC-17、AC-20、AC-21、AC-23、AC-25（API） | `tests/integration/auth-register.test.ts` | 資料庫：每種錯誤 400、訊息一字不差、`data: null`、資料庫沒有新帳號；body 不是 JSON、姓名是數字 → `資料格式不正確` |
| AC-24 | `tests/integration/auth-login.test.ts` | 資料庫：Email 或密碼空字串 → 400 `請填寫 Email 和密碼`；Email `abc` → 401 `帳號或密碼錯誤` |
| AC-27、R11 | `tests/unit/safe-next.test.ts` | 單元：`/admin`、`/products?page=2` 照回；`//evil.example`、`/\evil.example`、`https://evil.example`、空字串、`undefined` → `/` |
| AC-08（token 部分） | `tests/unit/auth-token.test.ts` | 單元：改過一個字、過期（`now` + 7201 秒）、別的密鑰簽的、`alg: none` → `null`；密鑰短於 32 bytes 丟錯 |
| AC-05、AC-08 | `tests/integration/auth-require-user.test.ts` | 資料庫：`handle(() => requireUser(req))` 沒帶 token、token 被改、過期、帳號被刪 → 401 `{ code: 401, message: "請先登入", data: null }`，用契約的 `Unauthorized` 驗；Bearer 優先於 cookie；cookie + POST + 別的 Origin → 403 `沒有權限`；Bearer + 別的 Origin → 通過；角色以資料庫為準（token 裡寫 ADMIN、資料庫是 USER → USER） |
| AC-12 | `tests/integration/auth-admin-action.test.ts` | 資料庫：`requireAdminAction()`（mock `cookies()`）USER／沒登入 → `{ code: 403, message: '沒有權限', data: null }`；ADMIN → 通過。006 AC-07 再對真的 action 測一次 |
| AC-06、AC-07、AC-11 | `tests/e2e/auth-admin.spec.ts` | Playwright（seed 的帳號）：沒登入開 `/admin` → `/login?next=/admin`；USER → 403、看到「沒有權限」；ADMIN → 看到「後台」 |
| AC-22、AC-26～AC-28、R4、R9 | `tests/e2e/auth-pages.spec.ts` | Playwright：註冊後頁首顯示姓名；登出後回到首頁、看到「登入」，再開 `/admin` 轉到 `/login?next=/admin`；從 `/admin` 被轉去登入、登入後回到 `/admin`；`next=//evil.example`、`next=https://evil.example` 登入後回首頁；已登入開 `/login`、`/register` 轉首頁；錯誤訊息顯示在表單上 |
| AC-09 | 002 的測試已涵蓋商品、分類；綠界通知由 005 測 | — |

資料庫測試前：`npm run test:db:prepare`。`.env` 要有 `JWT_SECRET`（≥ 32 字元）；測試在 `tests/integration/setup.ts` 沒有設定時給一個測試用的值（不寫真的密鑰）。

## 5. 已決定與風險

### 已決定（2026-12-14）
- **Q1 格式錯誤的訊息文字**：照提案定案，寫在規格 R8a（v1.4）。
- **Q2 登入／註冊後去哪裡**：林店長同意提案，寫在規格 R11（v1.4）。
- **Q3 密碼超過 72 bytes**：接受，寫在規格「這一版不做」（v1.4）；程式不另外處理（§3.2）。
- **Email 長度**：先不限制，寫在規格「這一版不做」（v1.4）。
- **`forbidden()`**：可以用（§3.5）。

### 風險
- **`authInterrupts` 是 experimental**：見 §3.5 的退路。
- **頁首讀 cookie 讓整頁變成動態**：`cacheComponents` 底下用 `<Suspense>` 包住頁首，商品頁其他部分仍可預先產生。T8 做完跑一次 `npm run build` 確認 002 的頁面沒有因此出錯。
- **bcrypt 成本**：10 輪在 serverless 冷啟動時會慢一點；先用 10，上線後看登入時間再調。
- **登出不撤銷 token**（R10，已接受）：cookie 被偷的話，到期前都能用。`httpOnly` + `SameSite=Lax` 降低被偷的機會。
- **`P2002` 的判斷**：Prisma 7 + driver adapter 的錯誤物件跟舊版不完全一樣；AC-14 的整合測試會實際撞一次 unique，確認 `code` 真的是 `P2002`。
- **Email 長度沒有上限**（規格 §4 不做）：資料庫是 `text`，很長的 Email 也存得進去；Next 的 request body 本身有大小上限，不會無限大。
- **新套件**：不用裝（`jose`、`bcryptjs`、`zod` 已經有）。

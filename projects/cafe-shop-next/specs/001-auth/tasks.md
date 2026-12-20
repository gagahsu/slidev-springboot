# 001 會員與權限：工作清單

> 一次做一個任務。做完：跑測試、在任務前打勾、commit（`feat(001-auth): T? … [AC-..]`），然後停下來讓人檢查。
> 每個任務都寫對應的 AC；先寫測試看到紅燈，再實作。做法見 `plan.md`（對應規格 v1.4）。
> 畫面任務沒有新的 AC 時，Playwright 測試名稱以 `smoke:` 開頭；有 AC 的照 AC 編號開頭。
> 冒煙測試要測的功能如果已經實作好，照 002 tasks.md 開頭的做法（記錄實際結果、暫時改錯一個預期值確認會失敗、再改回來，回報時註明）。
>
> **已決定（2026-12-14）**：格式錯誤訊息（規格 R8a）、登入後去哪裡（R11）、密碼超過 72 bytes 與 Email 長度不處理（規格 §4）、可以用 `forbidden()`。見 plan §5。
>
> **已決定（2026-12-14，T9 安全審查之後，接案工程師）**：
> - T10：照寫的做（必修）。
> - T11：要做。登入、註冊 API 只收 `Content-Type: application/json`（其他回 400 `資料格式不正確`）；有帶 `Origin` 而且不是本站 → 403 `沒有權限`；沒帶 `Origin` 放行（給瀏覽器以外的程式）。ADR-002 已改（「後果／CSRF」與修訂紀錄）。契約要改：`openapi.yaml` 的 `/api/auth/login`、`/api/auth/register` 都加 403（`Forbidden`），版本 1.2.0 → 1.3.0，由 T11 做。
> - plan.md 已改成「對應規格 v1.5」。
> - T12、T13、T14：照寫的做。
> - 後台 Server Action 沒登入回 403：程式不改，規格 R8 補一句「後台操作沒登入也回 403 `沒有權限`」（規格 v1.5，接案工程師同意，客人看不到後台）。
> - 驗收紀錄「規格沒寫，但程式這樣做」的其他項目都接受，不改規格也不改程式。
> - T10 開始由下一個對話做。
>
> **已決定（2026-12-15，T13 開工前，接案工程師）**：
> - 規格 R8a 補一句「姓名、Email 含 NUL 字元（`\u0000`）也算 `資料格式不正確`」，規格升 v1.6（接案工程師同意）；plan.md 改成「對應規格 v1.6」。T13 的測試名稱用 `AC-25` 開頭。
> - 登入也擋：登入的 Email 含 `\u0000` → 400 `資料格式不正確`（不是 401）。
> - 只擋姓名、Email（密碼只做 bcrypt 不存、手機有 regex），只擋 `\u0000`（不擋其他控制字元）。
> - S12 在 T13 一起修：`lib/http.ts` 遇到 Prisma 錯誤只印 `code` 和 `name`，不印整個錯誤物件。
> - 順手補 plan.md §3.6：`safeNext()` 擋控制字元、用 `new URL` 確認 origin（T10 回報時發現 plan 沒寫）。
>
> **已決定（2026-12-15，T14 開工前，接案工程師）**：
> - 「正式環境」＝ `NODE_ENV === 'production'` 或 `VERCEL_ENV === 'production'`（任一成立）。
> - 弱密碼＝少於 12 個字元，或沒有同時包含英文字母和數字。正式環境的管理員密碼是弱密碼就拒絕。
> - `Admin1234`（舊的範例值）在任何環境都拒絕。
> - 空值：維持現狀，任何環境都拒絕（`請在 .env 設定 SEED_ADMIN_PASSWORD`）。
> - `.env.example` 的 `SEED_USER_PASSWORD` 也改成空值；正式環境不建立示範會員（就算有設定也略過）。
> - 沒有 AC，測試名稱用 `S5` 開頭（security-checklist 的密鑰項目）。

- [x] **T0 `handle()` 不吞掉 Next 的內部錯誤（002 留下的問題）** — `lib/http.ts`：catch 第一行 `unstable_rethrow(e)`（`next/navigation`；先讀 `node_modules/next/dist/docs/app/api-reference/functions/unstable_rethrow.md`）。先在 `tests/unit/http.test.ts` 加：`http: handle 裡呼叫 notFound() 會原樣丟出、不印 console.error`、`http: handle 裡呼叫 redirect() 會原樣丟出`；原本五個測試都要還是綠燈。做完跑 `npm run build`，確認 build 的輸出不再印出 prerender 中斷的錯誤（把修改前後的那一段輸出貼在回報裡）。[沒有 AC；plan §3.7]
- [x] **T1 契約與型別** — 跑 `npm run contract:types` 重新產生 `lib/contract/openapi.d.ts`（openapi 1.2.0，001 v1.3 的規格 commit 沒有重新產生），`npm run contract:check` 要過；`lib/types.ts` 加 `Login`、`RegisterRequest`、`LoginRequest`、`SessionUser`。先在 `tests/unit/contract.test.ts` 加：`Unauthorized` 回應只接受 `{ code: 401, message: "請先登入", data: null }`（`message` 不同、`data` 不是 null 都失敗）；`Forbidden` 同理；`/api/auth/login` 的 401 可以是 `帳號或密碼錯誤`；確認 `tests/helpers/contract.ts` 處理得了 `const` 和行內的 401 回應。[契約基礎；R8]
- [x] **T2 token 與 cookie** — `lib/auth/token.ts`（`signToken`、`verifyToken`，可傳 `now`）、`lib/auth/session.ts`（`SESSION_COOKIE`、cookie 選項、`setSessionCookie`、`clearSessionCookie`）。先寫 `tests/unit/auth-token.test.ts`：正常簽發與驗證、`exp - iat = 7200`；改過一個字元、過期（+7201 秒）、別的密鑰、`alg: none` → `null`；`JWT_SECRET` 沒設或短於 32 bytes 丟錯；cookie 選項是 `httpOnly`、`lax`、`path=/`、`maxAge=7200`、正式環境 `secure`。`tests/integration/setup.ts` 沒有 `JWT_SECRET` 時給測試用的值。[AC-08 的 token 部分；ADR-002]
- [x] **T3 註冊、登入的欄位整理** — `lib/validation/auth.ts`（`normalizeEmail`、`registerInput`、`loginInput`、`AUTH_MESSAGES`）、`lib/safe-next.ts`。先寫 `tests/unit/auth-validation.test.ts`（預期訊息直接寫規格 R8a 的字串，不引用常數）：`AC-13 Email 去空白轉小寫`；`AC-15 姓名只有空白 → 請填寫姓名、21 個字 → 姓名最多 20 個字`；`AC-16 姓名前後空白被去掉、剛好 20 字可以`（含 emoji 用 code point 算）；`AC-17 密碼空字串 → 請填寫密碼、7 字元 → 密碼至少要 8 個字元、51 字元 → 密碼最多 50 個字元`；`AC-18 密碼 8／50 字元可以、不去空白`；`AC-19 手機 ""／null／不給 → null`；`AC-20 手機 0912345／0812345678／09123456789 → 手機號碼要是 09 開頭的 10 碼數字`；`AC-21 Email 空字串／只有空白 → 請填寫 Email、abc／a@ → Email 格式不正確`；`AC-23 全部錯只回 請填寫姓名`；`AC-24 登入 Email 或密碼空字串 → 請填寫 Email 和密碼、Email abc 通過檢查`；`AC-25 姓名是數字 → 資料格式不正確`；`role` 等多餘欄位被丟掉。再寫 `tests/unit/safe-next.test.ts`：`AC-27` `/admin`、`/products?page=2` 照回；`//evil.example`、`/\evil.example`、`https://evil.example`、空字串、`undefined` → `/`。[AC-13, AC-15..AC-21, AC-23..AC-25, AC-27]
- [x] **T4 註冊 API** — `lib/services/auth.ts` 的 `register`、`app/api/auth/register/route.ts`、`tests/integration/helpers/auth-fixtures.ts`。先寫 `tests/integration/auth-register.test.ts`：`AC-01` 200、有 token、`USER`、有 `Set-Cookie`（HttpOnly、SameSite=Lax）；`AC-02` 多塞 `role: ADMIN` 還是 `USER`；`AC-03` 大小寫／空白不同的 Email 409；`AC-10` 密碼 `$2` 開頭；`AC-14` `Promise.all` 同時註冊 → `[200, 409]`、資料庫只有一筆，另外 mock `create` 丟 `P2002` → 409；`AC-15`、`AC-17`、`AC-20`、`AC-21`、`AC-23` 打 API 回 400、訊息一字不差、`data: null`、沒有新帳號；`AC-25` body 不是 JSON、姓名是數字 → 400 `資料格式不正確`；`AC-16` 存 trim 後的姓名；`AC-19` 手機存 `null`；每個都 `expectContract`。[AC-01..AC-03, AC-10, AC-14..AC-21, AC-23, AC-25]
- [x] **T5 登入 API** — `login`（帳號不存在也跑一次 `bcrypt.compare`）、`app/api/auth/login/route.ts`。先寫 `tests/integration/auth-login.test.ts`：`AC-04` 帳號不存在／密碼錯都是 401 `帳號或密碼錯誤`；`AC-13` `  User@Cafe.TEST  ` 能登入；`AC-18` 8 字與 50 字密碼註冊後能登入；`AC-24` Email 或密碼空字串 → 400 `請填寫 Email 和密碼`、Email `abc` → 401 `帳號或密碼錯誤`；成功有 `Set-Cookie`；`expectContract`（200、400、401）。[AC-04, AC-13, AC-18, AC-24]
- [x] **T6 誰在登入：`requireUser`、`getSession`** — `lib/auth.ts`（`UNAUTHORIZED_MESSAGE`、`FORBIDDEN_MESSAGE`、`requireUser(req)`、`getSession()`）。先寫 `tests/integration/auth-require-user.test.ts`（用 `handle(() => requireUser(req))` 包起來打）：`AC-05` 沒帶 token → 401 `{ code: 401, message: "請先登入", data: null }`；`AC-08` token 被改、過期、帳號被刪 → 同樣的 401；Bearer 優先於 cookie、Bearer 錯了不退回 cookie；cookie + POST + 別的 Origin（或沒有 Origin）→ 403 `沒有權限`；Bearer + 別的 Origin → 通過；token 裡寫 `ADMIN`、資料庫是 `USER` → `USER`。401 用契約的 `Unauthorized`、403 用 `Forbidden` 驗。[AC-05, AC-08；R7、R8]
- [x] **T7 後台權限** — `requireAdminPage()`、`requireAdminAction()`；`next.config.ts` 開 `experimental.authInterrupts`（先讀 `node_modules/next/dist/docs/app/api-reference/config/next-config-js/authInterrupts.md`）；`app/forbidden.tsx`（「沒有權限」）；暫時的 `app/admin/page.tsx`（標題「後台」，006 會換掉）。先寫 `tests/integration/auth-admin-action.test.ts`：`AC-12` 沒登入／`USER` → `{ code: 403, message: '沒有權限', data: null }`、資料不變；`ADMIN` 通過。再寫 `tests/e2e/auth-admin.spec.ts`（先 `npx prisma db seed`，用 seed 的帳號經 `POST /api/auth/login` 取得 cookie）：`AC-11` 沒登入開 `/admin` 轉到 `/login?next=/admin`；`AC-06` `USER` 看到 403 與「沒有權限」；`AC-07` `ADMIN` 看到「後台」。[AC-06, AC-07, AC-11, AC-12]
- [x] **T8 登入、註冊頁與登出** — `app/actions/auth.ts`（`registerAction`、`loginAction`、`logoutAction`）、`app/login/page.tsx`、`app/register/page.tsx`、`components/auth/*`、`components/layout/SiteHeader.tsx`（包 `<Suspense>`，先查 `node_modules/next/dist/docs/`）、`app/layout.tsx`。`next` 用 T3 的 `safeNext()`（plan §3.6）。先寫 `tests/e2e/auth-pages.spec.ts`：`smoke: 註冊後頁首顯示姓名`、`smoke: 登入失敗在表單上顯示 帳號或密碼錯誤`、`smoke: 註冊格式錯誤在表單上顯示 請填寫姓名`、`AC-22 登出回到首頁、顯示登入連結、再開 /admin 轉到 /login?next=/admin`、`AC-26 從 /admin 被轉去登入，登入後回到 /admin`、`AC-27 next=//evil.example 和 next=https://evil.example 登入後回首頁`、`AC-28 已登入開 /login、/register 轉到首頁`。做完跑 `npm run build`，確認 002 的頁面沒有因為頁首讀 cookie 而出錯。[AC-22, AC-26..AC-28；R4、R9、R11]
- [x] **T9 安全審查與驗收** — 用 `security-reviewer` 代理照 `docs/security-checklist.md` 審 `lib/auth*`、`lib/services/auth.ts`、`app/api/auth/**`、`app/actions/auth.ts`、`app/admin/**`（特別看 S1、S3、S5、S6、S9、S11、S12，以及 ADR-002 的「cookie 認證的非 GET 有沒有檢查 Origin」）；要修的另開任務。然後跑 `/acceptance 001-auth`，結果寫進下面的驗收紀錄。[全部 AC]

### T9 安全審查另開的任務（2026-12-14）
- [x] **T10 `safeNext()` 擋掉控制字元（必修，審查 F1）** — `next=/%09/evil.example` 解碼後是 `"/\t/evil.example"`，第二個字是 tab 所以通過檢查；瀏覽器解析網址時會刪掉 tab／換行，變成 `//evil.example`，造成 open redirect（已用 `new URL("/\t/evil.example", base)` 確認解析結果是 `https://evil.example/`）。先在 `tests/unit/safe-next.test.ts` 加 `AC-27 /\t/evil.example、/\n/evil.example、/\r/evil.example → /`，再改 `lib/safe-next.ts`：含 `\x00-\x1F`、`\x7F` 的一律回 `/`，並用 `new URL(next, 'http://x').origin` 確認是本站。`tests/e2e/auth-pages.spec.ts` 的 AC-27 加 `next=/%09/evil.example`。[AC-27；R11；S1]
- [x] **T11 登入、註冊 API 擋 login CSRF（審查 F2；ADR-002 修訂 2026-12-14）** — 別的網站可以用 `enctype="text/plain"` 的表單 POST 到 `/api/auth/login`，讓客人在不知情下登入攻擊者的帳號；`req.json()` 不看 Content-Type。做法照 ADR-002「後果／CSRF」：兩支 route 先檢查 `Origin`（有帶而且不等於 `req.nextUrl.origin` → 403 `沒有權限`），再檢查 `Content-Type` 是 `application/json`（可以帶 `; charset=utf-8`；不是就 400 `資料格式不正確`），通過才讀 JSON。檢查寫成 `lib/` 裡的一個共用函式，兩支 route 呼叫。先在 `tests/integration/auth-register.test.ts`、`auth-login.test.ts` 加（測試名稱以 `ADR-002` 開頭，註冊的 Content-Type 用 `AC-25` 開頭）：`Content-Type: text/plain` 送合法 JSON → 400 `資料格式不正確`、沒有新帳號、沒有 `Set-Cookie`；`Origin: https://evil.example` → 403 `沒有權限`、沒有 `Set-Cookie`；`Origin` 是本站 → 200；沒帶 `Origin` → 200；都要 `expectContract`（403 用 `Forbidden`）。**第一步先改契約**：`specs/contracts/openapi.yaml` 的 `/api/auth/login`、`/api/auth/register` 都加 `'403': { $ref: '#/components/responses/Forbidden' }`，`info.version` 1.2.0 → 1.3.0；跑 `npm run contract:types` 重新產生 `lib/contract/openapi.d.ts`，`npm run contract:check` 要過；plan.md 開頭的「openapi.yaml 1.2.0」改成 1.3.0。現有的測試 helper 如果沒帶 `Content-Type: application/json` 要補上。[AC-25；ADR-002]
- [x] **T12 ADR-002 補一句（審查 F3）** — Next 的 Server Action Origin 檢查在「沒帶 Origin」時不比對（`node_modules/next/dist/docs/app/api-reference/config/next-config-js/serverActions.md`），這種情況靠 `SameSite=Lax` 擋。只改文件。
- [x] **T13 欄位含 NUL 字元回 500（審查 F4；2026-12-15 已確認，見上面「已決定」）** — 姓名、Email 含 `\u0000` 時 zod 放行、PostgreSQL 拒存 → 500。先寫測試確認，再在 `lib/validation/auth.ts` 擋成 `資料格式不正確`（註冊的姓名、Email；登入的 Email）；另外確認 `lib/http.ts` 的 `console.error(e)` 會不會把 Prisma 錯誤裡的 Email 印進 log（S12），會的話改成 Prisma 錯誤只印 `code` 和 `name`。規格 R8a 補一句、升 v1.6。[AC-25；R8a；S12]
- [x] **T14（低）`.env.example` 的 `SEED_ADMIN_PASSWORD="Admin1234"`（審查 F5）** — 範例改成空值，seed 在正式環境拒絕空值或弱密碼。

## 驗收紀錄
- AC-09：商品、分類不帶 token 200 由 002 的測試涵蓋（`tests/integration/catalog-*.test.ts`、`tests/e2e/catalog-public.spec.ts`）；綠界通知等 005。
- `/acceptance 001-auth`（2026-12-14，照 `.claude/skills/acceptance/SKILL.md` 的步驟手動執行）：`npm test` 6 個檔案、82 個測試全部通過。照 skill 的規定，`npm run test:db`（integration）和 Playwright（e2e）這次沒有跑，標成 🖐，要手動跑這兩個指令驗證（T4～T8 完成時都跑過）。

| AC | 情境 | 測試 | 結果 |
| -- | ---- | ---- | ---- |
| AC-01 | 正常註冊 | `integration/auth-register.test.ts` | 🖐 |
| AC-02 | 多塞 role 還是 USER | `integration/auth-register.test.ts` | 🖐 |
| AC-03 | Email 重複 409 | `integration/auth-register.test.ts` | 🖐 |
| AC-04 | 帳號不存在／密碼錯 401 | `integration/auth-login.test.ts` | 🖐 |
| AC-05 | 不帶 token 401 | `integration/auth-require-user.test.ts` | 🖐 |
| AC-06 | USER 開 /admin 403 | `e2e/auth-admin.spec.ts` | 🖐 |
| AC-07 | ADMIN 開 /admin | `e2e/auth-admin.spec.ts` | 🖐 |
| AC-08 | token 改過／過期／帳號刪除 401 | `unit/auth-token.test.ts`；`integration/auth-require-user.test.ts` | ✅（unit）＋🖐 |
| AC-09 | 公開 API 200 | 002 的 `catalog-*`（測試名稱是 002 的 AC-07） | 🖐；綠界等 005 |
| AC-10 | 密碼 BCrypt | `integration/auth-register.test.ts` | 🖐 |
| AC-11 | 沒登入開 /admin 轉登入 | `e2e/auth-admin.spec.ts` | 🖐 |
| AC-12 | USER 呼叫後台 action 403 | `integration/auth-admin-action.test.ts` | 🖐 |
| AC-13 | Email 去空白轉小寫可登入 | `unit/auth-validation.test.ts`；`integration/auth-login.test.ts` | ✅＋🖐 |
| AC-14 | 同時註冊 [200, 409] | `integration/auth-register.test.ts` | 🖐 |
| AC-15 | 姓名空白／21 字 | `unit/auth-validation.test.ts`；`integration/auth-register.test.ts` | ✅＋🖐 |
| AC-16 | 姓名去空白、20 字 | 同上 | ✅＋🖐 |
| AC-17 | 密碼空／7／51 字元 | 同上 | ✅＋🖐 |
| AC-18 | 密碼 8／50 字元可登入 | `unit/auth-validation.test.ts`；`integration/auth-register`、`auth-login` | ✅＋🖐 |
| AC-19 | 手機沒填 → null | `unit/auth-validation.test.ts`；`integration/auth-register.test.ts` | ✅＋🖐 |
| AC-20 | 手機格式錯 | 同上 | ✅＋🖐 |
| AC-21 | Email 沒填／格式錯 | 同上 | ✅＋🖐 |
| AC-22 | 登出 | `e2e/auth-pages.spec.ts` | 🖐 |
| AC-23 | 全部錯只回第一個 | `unit/auth-validation.test.ts`；`integration/auth-register.test.ts` | ✅＋🖐 |
| AC-24 | 登入欄位檢查 | `unit/auth-validation.test.ts`；`integration/auth-login.test.ts` | ✅＋🖐 |
| AC-25 | 資料格式不正確 | `unit/auth-validation.test.ts`；`integration/auth-register.test.ts` | ✅＋🖐 |
| AC-26 | 登入後回 /admin | `e2e/auth-pages.spec.ts` | 🖐 |
| AC-27 | next 是外站 → 首頁 | `unit/safe-next.test.ts`；`e2e/auth-pages.spec.ts` | ✅＋🖐；**夾 tab／換行的情況沒擋，見 T10** |
| AC-28 | 已登入開 /login、/register 轉首頁 | `e2e/auth-pages.spec.ts` | 🖐 |

沒有 ⚠️（每條 AC 都有測試）、沒有 ❌。

**規格沒寫，但程式這樣做**（2026-12-14 接案工程師決定：第一項改規格，其餘全部接受，不改規格也不改程式）：
- 後台 Server Action「沒登入」回 403 `沒有權限`（`requireAdminAction`，照 T7 與 plan §3.5）；但規格 R8 寫「需要登入卻沒登入：一律 401 `請先登入`」，R6 只寫了 `USER` 回 403。→ **已處理**：規格 v1.5 的 R8 補上「後台操作沒登入也回 403 `沒有權限`」，程式不改。
- 用 cookie 認證的非 GET／HEAD 請求，Origin 不是本站或沒帶 Origin → 403 `沒有權限`（ADR-002）。規格 R8 的 403 只定義成「權限不夠」。
- Email「格式正確」用的是 zod 的 `z.email()` 規則（例如帶引號的 local part、IP 網域會被擋）；規格沒定義格式。
- 「字」「字元」都用 code point 算（plan 的決定）：組合 emoji（例如 👨‍👩‍👧）算好幾個字。
- 手機不去空白：`" "`、`"0912 345 678"` 回 `手機號碼要是 09 開頭的 10 碼數字`（只有 `""` 算沒填，符合 R1 的字面）。
- 登入 API 的 body 不是 JSON、不是物件、型別不對 → 400 `資料格式不正確`（R8a 沒有限定只適用註冊，應該符合，列出來供確認）。

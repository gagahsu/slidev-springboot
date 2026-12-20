---
title: 會員與權限
routeAlias: ch10
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code · A 線
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    會員與權限
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「會員卡放哪裡、誰能進後場，要先寫下來」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
這一集做會員：註冊、登入、登出，還有誰能進後台。登入是整個網站最容易出安全問題的地方，所以這一集的重點有兩個：技術決定要寫成 ADR，還有讓另一個 AI 專門做安全審查。我們會看到它真的抓到一個漏洞。
-->

---

# 今天要學會的三件事

<v-clicks>

- **ADR**：「登入憑證放哪裡」這種技術決定，寫成一頁決策紀錄
- **AI 自己做的突變測試**：拿掉一段程式，確認測試會變紅
- **安全審查**：另一個代理照清單審，找到的問題另開任務，由你決定

</v-clicks>

<!--
三件事。

（下一步）ADR，決策紀錄。「登入之後，憑證放在哪裡」這種決定，會影響好幾份規格，寫成一頁紀錄，以後的人和以後的 AI 都看得到。

（下一步）AI 自己做的突變測試。它把一段處理拿掉，看測試會不會變紅，證明測試真的有在檢查。

（下一步）安全審查。讓另一個代理照安全清單審程式，找到的問題不直接修，另開任務，由你決定。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 會員卡與後場的門

<!--
先講故事。
-->

---

# 故事：轉角咖啡的會員卡

<v-clicks>

- 客人註冊後，店裡發一張**會員卡**，放在客人自己的錢包裡（瀏覽器）
- 合作的外送平台沒有錢包，店裡給它一組**代碼**，每次打電話來先報代碼
- 進**後場**（後台）要看卡上的身分：店長可以，一般客人不行
- 小心：有人在別家店，偷偷拿客人錢包裡的卡來點東西——所以要看**是從哪個門進來的**

</v-clicks>

<v-click>

<div class="mt-3 p-3 bg-orange-50 border-l-4 border-orange-400 text-gray-700">
「卡放錢包、還是報代碼」這個決定，會影響好幾份規格。阿凱把它寫成一頁<b>決策紀錄</b>，貼在吧台。
</div>

</v-click>

<!--
轉角咖啡的會員卡。

（下一步）客人註冊之後，店裡發一張會員卡，放在客人自己的錢包裡。錢包，就是瀏覽器。

（下一步）合作的外送平台沒有錢包，店裡給它一組代碼，每次打電話來先報代碼。外送平台，就是瀏覽器以外的程式。

（下一步）進後場要看卡上的身分。店長可以進，一般客人不行。

（下一步）還要小心一件事：有人在別家店，偷偷拿客人錢包裡的卡來點東西。所以除了看卡，還要看這個人是從哪個門進來的。

（下一步）「卡放錢包，還是報代碼」，這個決定會影響登入、後台、金流好幾份規格。阿凱把它寫成一頁決策紀錄，貼在吧台。
-->

---

# 對應到網站

<Pairs left="轉角咖啡" right="網站" rows="card,放在錢包的會員卡=browser,httpOnly cookie|key,外送平台報代碼=code,Authorization: Bearer token|guard,看卡上的身分=lock,角色 USER 或 ADMIN|shop,看是從哪個門進來=browser,檢查 Origin 是不是本站|paper,貼在吧台的決策紀錄=doc,ADR-002" />

<!--
對應到網站。

（下一步）放在錢包的會員卡，是 httpOnly cookie。瀏覽器每次自動帶上，網頁上的 JavaScript 讀不到。

（下一步）外送平台報代碼，是 Authorization 標頭裡的 Bearer token。curl、測試程式這種沒有瀏覽器的，用這個。

（下一步）看卡上的身分，是角色：一般客人 USER，管理員 ADMIN。

（下一步）看是從哪個門進來，是檢查請求的 Origin，是不是我們自己的網站。

（下一步）貼在吧台的決策紀錄，是 ADR-002。
-->

---

<Poll question="規格原本寫「每個請求帶 Bearer token」。後台改成 /admin 頁面加 Server Actions 之後，會出什麼問題？" options="沒問題｜瀏覽器直接打開頁面、送出表單時，不會自動帶 Bearer 標頭，後台認不出是誰｜token 太長｜資料庫存不下" answer="2" />

<!--
想一想：規格原本寫，每個請求都帶 Bearer token。後台改成頁面加 Server Actions 之後，會出什麼問題？

（下一步）瀏覽器直接打開一個頁面、送出一個表單，不會自動帶 Bearer 標頭。後台根本認不出你是誰。這個矛盾不是我發現的，是第三集改規格的時候，AI 在回報裡指出來的。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# ADR：一頁決策紀錄

<!--
來看這份決策紀錄。
-->

---

# ADR-002：三個選項，選一個，寫理由

| 選項 | 結果 |
| ---- | ---- |
| 只用 Bearer | token 只能放 localStorage，網頁被注入 JavaScript 就被偷。不採用 |
| 只用 cookie | 契約和 API 測試都以 Bearer 為準，要改契約。不採用 |
| **兩個都接受** | 登入時設 httpOnly cookie，回應裡也照契約給 token |

<v-click>

讀取順序：**有 Bearer 先用 Bearer，沒有才看 cookie**；兩個都沒有或驗不過，一律當作沒登入。

</v-click>

<!--
ADR-002 長這樣：背景、選項、決定、後果。

三個選項。只用 Bearer：token 只能放在瀏覽器的 localStorage，網頁只要被注入一段 JavaScript，token 就被偷走，不採用。只用 cookie：契約和 API 測試都是 Bearer，要改契約，不採用。兩個都接受：登入時設 httpOnly cookie，回應裡也照契約給 token。

（下一步）讀取順序也寫清楚：有 Bearer 先用 Bearer，沒有才看 cookie。兩個都沒有、或驗證失敗，一律當作沒登入。
-->

---

# AI 寫 ADR 時多想到的三件事

<v-clicks>

- **`SameSite=Lax`，不是 `Strict`**：綠界付款完把客人從綠界的網站帶回來，`Strict` 會讓客人變成沒登入
- **cookie 認證的非 GET 請求要檢查 Origin**：別的網站拿得到客人的 cookie 效果，拿不到 token
- **角色每次從資料庫讀**：token 裡寫 ADMIN，資料庫已經改成 USER，就當 USER
- 最後一句：「**還缺登出的規格**」→ 補進 001 v1.3

</v-clicks>

<!--
我只請它寫「cookie 加 Bearer」，它多想到幾件事，都列出來請我確認。

（下一步）SameSite 用 Lax，不用 Strict。因為第九集的綠界付款，付款完會把客人從綠界的網站帶回來。用 Strict 的話，那一刻瀏覽器不帶 cookie，客人看起來就沒登入。這是跨規格的考量，005 金流影響到 001 登入。

（下一步）用 cookie 認證的、不是 GET 的請求，要檢查 Origin。別的網站可以讓瀏覽器自動帶上客人的 cookie，但拿不到 token。這就是故事裡「看從哪個門進來」。

（下一步）角色每次從資料庫讀。token 裡寫 ADMIN，可是資料庫已經把他改成 USER，就當他是 USER。

（下一步）最後它說：還缺登出的規格。這一條我拿去問林店長，補成 001 的 v1.3。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 測試有沒有在檢查？

<!--
接著看實作。001 一共做了十個任務，挑幾個值得看的。
-->

---

# T4：同時註冊，AI 自己做突變測試

AC-14：**兩個人同時用同一個 Email 註冊** → 一個 200、一個 409，資料庫只有一筆。

<v-clicks>

- 測試用 `Promise.all` 同時送兩個註冊 → `[200, 409]` ✔
- 它還做了一件事：「**暫時拿掉 P2002 的處理**，3 個 AC-14 測試都變紅燈（回 500），連 `Promise.all` 那個也是。」
- 「這表示同時註冊真的會繞過『先查』。」→ 「先查 Email 有沒有人用」不夠，要靠資料庫的唯一索引

</v-clicks>

<!--
T4，註冊。AC-14 說：兩個人同時用同一個 Email 註冊，一個成功、一個 409，資料庫只有一筆。

（下一步）測試用 Promise.all，同時送兩個註冊請求，結果是 200 和 409，通過。

（下一步）可是這個測試有沒有在檢查？它自己做了一個實驗：暫時把處理「資料庫唯一索引衝突」的那段程式拿掉，P2002 是 Prisma 的錯誤代碼。三個 AC-14 的測試都變紅燈，回 500，連 Promise.all 那個也是。

（下一步）它的結論：同時註冊真的會繞過「先查 Email 有沒有人用」。兩個請求同時查，都說沒人用，都去新增。只有資料庫的唯一索引擋得住。這個實驗叫突變測試：故意弄壞程式，看測試會不會發現。
-->

---

# T5～T7：規格沒寫，但它想到了

<v-clicks>

- T5 登入：**帳號不存在也照樣做一次 bcrypt 比對**，自己加了測試——不然回應時間會洩漏「這個 Email 有沒有註冊」
- T6：Origin 的測試一次列齊：外站 POST → 403、沒帶 Origin → 403、GET 外站 → 放行、Bearer 加外站 → 放行、cookie 無效加外站 → **先 401**
- T7：`/admin` 印出 `encountered the unstable value new Date() while prerendering` → 查 Next 文件，在 `getSession()` 加 `connection()`

</v-clicks>

<!--
T5 到 T7。

（下一步）T5，登入。帳號不存在的時候，它還是照樣做一次密碼比對。因為比對密碼要花時間，如果帳號不存在就馬上回，壞人量回應時間，就知道哪些 Email 有註冊。這是它自己加的測試，規格沒寫，回報裡請我確認。

（下一步）T6，檢查 Origin。測試一次列齊：外站 POST 擋 403；沒帶 Origin 也擋；GET 不擋；用 Bearer 的不擋；cookie 本身就無效的，先回 401。這張表就是 ADR-002 的「後果」那一段，一條變一個測試。

（下一步）T7，後台頁面。開發伺服器印出一個錯誤：預先產生頁面時遇到 new Date 這個不穩定的值。原因是 token 過期要看現在時間。它去查 Next 的文件，在讀登入狀態的地方加 connection，讓它只在真正的請求時執行。
-->

---

# T8：註解和文件對不上

登入頁的註解寫：`instant = false` 可以讓已登入的人「在回應開始前轉址（HTTP 307）」。

<v-click>

<div class="mt-2 p-3 bg-gray-50 border-l-4 border-teal-400 text-gray-700 text-sm">
但 <code>node_modules/next/dist/docs/…/loading.md</code> 寫的是：開了 Cache Components 之後，頁面裡的 <code>redirect()</code> 在 shell 送出之後才跑，狀態碼還是 200，就算設了 <code>instant = false</code> 也一樣。<br>
轉址本身還是會發生，AC-28 只要求「轉到首頁」，所以功能沒問題，是註解寫錯了。要不要把註解改正，請你決定。
</div>

</v-click>

<v-click>

我同意後它改了註解，最後補一句：「這個 200 是照文件寫的，**我沒有實際量 HTTP 狀態碼**。」

</v-click>

<!--
T8，登入和註冊頁面。這是前一個對話寫的程式，註解說：設定 instant 等於 false，已登入的人會在回應開始前就被轉址，狀態碼 307。

（下一步）新的對話來做驗證，讀了 Next 的文件，發現不對。文件說：開了 Cache Components 之後，頁面裡的 redirect 在畫面骨架送出之後才執行，狀態碼還是 200。功能沒問題，是註解寫錯了。它沒有自己改，請我決定。

（下一步）我同意，它改了。最後它補一句：這個 200 是照文件寫的，我沒有實際量。分清楚「我查到的」和「我量到的」，這種誠實比答案本身更重要。上一個對話寫錯的註解，下一個對話抓到，這就是每個任務開新對話的另一個好處：新的眼睛。
-->

---

# T8：資料庫沒開，它不打勾

那天我的資料庫容器停了。T8 的新對話回報：

<v-clicks>

- `npm run test:db`：「115 個測試都失敗，原因是 `Can't reach database server at 127.0.0.1:5432`，資料庫沒開，不是程式的問題」
- 「全部通過後才在 T8 打勾。」→ 沒打勾，請我開資料庫
- 我開好資料庫後：115 個、e2e 21 個通過；紅燈用「每個測試暫時改錯一個預期值」補驗，**8 個都停在被改錯的那一行**，改回後 `git diff` 沒有變動

</v-clicks>

<!--
T8 還有一段插曲。那天我的資料庫容器停了。

（下一步）新的對話跑資料庫測試，115 個全部失敗。它看了錯誤訊息：連不到資料庫，不是程式的問題。

（下一步）它沒有因為「不是程式的問題」就打勾。tasks.md 的規則是全部通過才打勾，所以它停下來，請我開資料庫。

（下一步）我開好之後，資料庫測試 115 個、瀏覽器測試 21 個全部通過。功能早就做好了，看不到「還沒實作」的紅燈，所以它用上一集的做法：每個測試暫時改錯一個預期值，8 個都失敗，而且都停在被改錯的那一行。改回來之後，git diff 是空的，證明測試檔沒有被偷改。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 4
# 安全審查

<!--
最後一個任務，安全審查。
-->

---

# T9：另一個代理，照清單審

`security-reviewer` 代理照 `docs/security-checklist.md` 的 S1～S12 審登入相關的程式：

<v-clicks>

- **F1（必修）**：`next=/%09/evil.example` 可以把登入後的客人帶到別的網站
- **F2**：登入、註冊 API 不檢查 Origin → 別的網站可以讓客人「登入攻擊者的帳號」
- **F3**：Next 對沒帶 Origin 的 Server Action 不比對 → 靠 `SameSite=Lax` 擋，ADR 補一句
- **F4**：姓名或 Email 夾 `\u0000` → PostgreSQL 拒存 → 500
- **F5**：`.env.example` 的管理員範例密碼是 `Admin1234`

</v-clicks>

<!--
T9，安全審查。用另一個代理 security-reviewer，照安全清單的 S1 到 S12，審所有登入相關的程式。為什麼用另一個代理？寫程式的對話，會傾向相信自己寫的東西；審查的代理只拿到清單和程式，沒有包袱。

（下一步）F1，必修：登入網址後面的 next 參數，可以把登入後的客人帶到別的網站。等一下細看。

（下一步）F2：登入和註冊 API 不檢查 Origin。別的網站可以偷偷送一個表單，讓客人登入成攻擊者的帳號，之後客人填的地址、下的訂單，攻擊者都看得到。ADR-002 照字面只要求「用 cookie 認證的」請求檢查，登入時還沒有 cookie，所以沒違反，但風險是真的。

（下一步）F3：Next 本身對沒帶 Origin 的 Server Action 不比對，這種情況要靠 SameSite=Lax 擋，ADR 要寫清楚。

（下一步）F4：姓名或 Email 夾一個空字元，資料庫拒絕存，變成 500。

（下一步）F5：範例設定檔的管理員密碼太弱。
-->

---

# F1：一個 tab 字元

T3 寫好的 `safeNext()`：`/` 開頭、第二個字不是 `/` 也不是 `\`，才算本站路徑。

```ts {all|3}
export function safeNext(next: unknown): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return '/';
  if (next[1] === '/' || next[1] === '\\') return '/';
  return next;
}
```

<v-clicks>

- `next=/%09/evil.example` 解碼後是 `"/\t/evil.example"`，第二個字是 **tab**，通過檢查
- 瀏覽器解析網址時會**刪掉 tab 和換行**，變成 `//evil.example` → 別的網站
- 我自己驗證：`new URL("/\t/evil.example", "https://shop.example").href` → `https://evil.example/`

</v-clicks>

<!--
F1 細看。這是 T3 寫的函式，登入之後要去哪裡。規則是：要是斜線開頭，第二個字不能是斜線或反斜線，因為兩個斜線開頭在瀏覽器裡代表別的網站。

（下一步）看第三行。這個檢查只看第二個字。

（下一步）審查的代理找到：next 參數放百分比 09，解碼後是一個 tab 字元。第二個字是 tab，不是斜線，通過檢查。

（下一步）可是瀏覽器解析網址的時候，會把 tab 和換行刪掉。剩下兩個斜線開頭，就是別的網站。

（下一步）這種事我不會只聽 AI 說。我自己用 Node 跑一行，結果真的是 evil.example。T3 的測試寫了雙斜線、反斜線、完整網址，都擋住了，就是沒想到控制字元。這就是為什麼要另一個代理、照清單、從攻擊者的角度再看一次。
-->

---

# 找到問題之後：另開任務，你決定

審查的對話**沒有改程式**，把五個發現寫成 T10～T14，加上一個規格不一致：

<v-clicks>

- 「後台 Server Action 在沒登入時回 403，但規格 R8 寫的是 401。要改規格還是改程式，需要你決定。」
- 我的決定寫進 tasks.md 的「已決定」：F2 要做（只收 JSON、外站 Origin 回 403）；R8 補一句，規格升 v1.5
- 它再提醒：「`openapi.yaml` 的登入只定義了 200、400、401，沒有 T11 要回的 403」→ 契約一起改
- 「`plan.md` 還寫『對應規格 v1.4』：你說只改 tasks、spec、ADR，所以我沒動。」

</v-clicks>

<!--
找到問題之後怎麼辦？審查的對話沒有改程式，它把五個發現寫成 T10 到 T14，還加上一個規格不一致。

（下一步）後台的 Server Action 在沒登入時回 403，但規格 R8 寫的是 401。要改哪一邊，它不決定。

（下一步）我的決定寫進 tasks.md 的「已決定」。登入 CSRF 要做：只收 JSON，外站的 Origin 回 403。後台沒登入回 403 是合理的，客人看不到後台，所以規格補一句，升到 v1.5，同意人寫接案工程師，因為不影響客人。

（下一步）它接著提醒：契約裡登入只定義了 200、400、401，沒有 403。要回 403，契約要先改。契約先行，第四集講過。

（下一步）還有一句很老實的話：plan.md 的版本號沒跟著改，因為我說只改三個檔案，所以它沒動。你給的範圍，它照字面守。範圍外的東西，它會告訴你。
-->

---

# T10：修 F1

下一個新對話照 `/next-task` 做 T10：

<v-clicks>

- 先寫測試：`AC-27 /\t/evil.example、/\n/evil.example、/\r/evil.example → /`
- 紅燈：`expected '/\t/evil.example' to be '/'`，4 個裡 1 個失敗——**原因就是實作還沒擋 tab**
- 修法：含控制字元就回 `/`，再用 `new URL(next, 'http://x').origin` 確認是本站
- 綠燈：單元 83 個、e2e 的 AC-27 三個（`//`、`https://`、tab）全過
- 它沒做到的也寫出來：「e2e 沒有看到紅燈」（要換回舊版需要授權）；「plan.md 跟程式對不上……T10 沒有寫要改 plan，所以我沒動」

</v-clicks>

<!--
T10 交給下一個新對話。

（下一步）先寫測試，tab、換行、歸位字元三種，都要回首頁。

（下一步）紅燈：4 個測試裡 1 個失敗，tab 那個。失敗的原因正是漏洞本身，舊程式真的放行了。這個紅燈證明測試抓得到這個漏洞。

（下一步）修法有兩層：含控制字元直接回首頁；再用瀏覽器同一套規則解析一次網址，確認來源還是本站。

（下一步）綠燈：單元測試 83 個，瀏覽器測試的三種外站網址都通過。

（下一步）它也老實寫出沒做到的事：瀏覽器測試沒看到紅燈，因為要把舊版換回來需要我授權；計畫書裡描述的規則沒更新，因為任務沒寫要改。單元測試的紅燈已經夠了，計畫書我請下一個任務順手補。
-->

---

# T11～T14：它先查證，再問

<v-clicks>

- T11 登入 CSRF：契約先加 403（1.3.0），10 個測試；紅燈 4 個（`HTTP 狀態碼是 200，預期 403`），**另外 6 個本來就該通過，它照實說**
- T13 NUL 字元：開工前先拿 zod 實際跑一次——「會出問題的是『註冊姓名』和『登入 Email』，**不是任務寫的『姓名、Email』**」
- T13 的 log 疑慮：「用一個暫時的測試看了真正的 NUL 錯誤，看完已刪掉……log 裡**沒有** Email」
- T14 範例密碼：「讀 `.env` 的權限被拒絕……如果管理員密碼還是 `Admin1234`，seed 現在會直接失敗」——我的 `.env` 真的還是

</v-clicks>

<v-click>

<div class="mt-2 text-gray-600">001 做完：<code>npm test</code> 98、<code>test:db</code> 128、<code>e2e</code> 22，build 成功。</div>

</v-click>

<!--
剩下的四個任務，共同點是：它先查證，再問。

（下一步）T11，登入 CSRF。照契約先行，先把 403 加進契約，再寫 10 個測試。紅燈 4 個，原因是 API 回 200。另外 6 個測的是本來就該通過的情況，它照實說，沒有把它們算成紅燈。

（下一步）T13，名字裡夾空字元。它沒有照任務的字面做，先拿驗證程式實際跑一次，發現會出問題的欄位跟審查寫的不一樣。審查也會錯，查證之後再動手。

（下一步）審查說 log 可能印出 Email。它寫了一個暫時的測試，看真正的錯誤長什麼樣，看完刪掉。結果沒有印出 Email。不過我決定還是改，因為別種錯誤可能會。

（下一步）T14，範例密碼。.env 我設定成 AI 讀不到，它就說：我看不到你的 .env，如果還是舊密碼，seed 會失敗。我的 .env 真的還是舊密碼。

（下一步）001 會員全部做完：單元 98 個、資料庫 128 個、瀏覽器 22 個，build 成功。
-->

---

<Poll question="安全審查找到一個漏洞，最好的處理方式是？" options="讓審查的對話馬上修掉｜寫成一個任務：先寫會失敗的測試，再修，下一個對話做｜記在心裡，上線後再說｜刪掉 next 參數的功能" answer="2" />

<!--
想一想：安全審查找到一個漏洞，最好怎麼處理？

（下一步）寫成一個任務。先寫一個會失敗的測試，重現這個漏洞，再修，交給下一個對話做。審查的對話直接修，就沒有紅燈證明這個測試抓得到它，修完也沒有人審。測試留下來，以後誰改了這個函式，漏洞回來，測試會先叫。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="網站" rows="card,會員卡和代碼=browser,cookie 加 Bearer，寫成 ADR-002|shop,看是從哪個門進來=lock,cookie 認證的非 GET 檢查 Origin|no,拿掉一段看會不會變紅=code,AI 自己做突變測試|guard,老店長巡店=doc,另一個代理照安全清單審|paper,發現寫成工作單=doc,另開任務，先寫會失敗的測試" />

<!--
整理一下。

會員卡和代碼，是 cookie 加 Bearer，寫成 ADR-002，三個選項、選一個、寫理由。看從哪個門進來，是檢查 Origin。拿掉一段程式看測試會不會變紅，是突變測試。老店長巡店，是另一個代理照安全清單審。發現的問題，寫成工作單，先寫會失敗的測試再修。
-->

---
layout: end
---

# 下一集：後台與報表

Server Actions、商品管理、銷售報表

<!--
下一集做後台：用 Server Actions 管理商品和訂單，再做銷售報表。我們下一集見。
-->

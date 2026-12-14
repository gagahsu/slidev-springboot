---
title: 安全性
routeAlias: ch13
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    安全性
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「保全顧問只寫報告，鎖要不要換，店長決定」
  </p>
  <Link to="home">← 返回目錄</Link>
</div>

<!--
歡迎來到第十三集：安全性。

AI 寫程式很快，但它寫的程式「能動」，不代表「安全」。這一集做兩件事：第一，把安全規則寫成驗收條件和測試，讓它每次都被檢查；第二，請一個只讀不寫的 AI 安全審查員，照清單把整個後端看一遍。我們會看這次真的跑出來的報告：它找到了什麼、哪裡需要人來判斷。
-->

---

# 今天要學會的三件事

<v-clicks>

- **安全規則也是規格**：寫成 AC，再寫成測試
- **審查清單 + 只讀的子代理**：照同一張清單看每一次變更
- **報告要人來判斷**：哪些是真的、哪些看部署、哪些是規格的矛盾

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，安全規則也是規格。「沒登入不能看購物車」這句話，要寫成驗收條件，再寫成測試。

（下一步）第二，審查清單加上只讀的子代理。照同一張清單，看每一次變更。

（下一步）第三，報告要人來判斷。AI 的安全報告有真的、有要看部署方式的、也有它發現規格自己矛盾的。這些都不是 AI 能決定的。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 夜班的保全

<!--
先講一個故事。
-->

---

# 故事：只檢查前門的保全

轉角咖啡開了網路商店，林店長請了一位夜班保全。

<v-clicks>

- 保全很認真，每晚都把**前門**檢查三遍
- 但後門的鑰匙還掛在門邊的釘子上，那把是**開店時的備用鑰匙**，所有人都知道
- 林店長換了做法：寫一張**巡查清單**（前門、後門、鑰匙、收銀機……），每晚照著勾
- 每季再請一位**保全顧問**來看：他只看、只寫報告，**不動任何一把鎖**
- 報告上寫「後門鑰匙要換」：要不要換、換成什麼，**店長決定**

</v-clicks>

<!--
轉角咖啡開了網路商店，林店長請了一位夜班保全。

（下一步）保全很認真，每晚都把前門檢查三遍。

（下一步）但後門的鑰匙還掛在門邊的釘子上。那是開店時的備用鑰匙，所有人都知道。保全從來沒看那裡，因為沒有人叫他看。

（下一步）林店長換了做法：寫一張巡查清單，前門、後門、鑰匙、收銀機，每晚照著勾。

（下一步）每季再請一位保全顧問來看。他只看、只寫報告，不動任何一把鎖。

（下一步）報告上寫「後門鑰匙要換」。要不要換、換成什麼，店長決定。
-->

---

# 對應到我們的專案

<Pairs left="轉角咖啡" right="SDD × Claude Code" rows="guard,夜班保全每晚巡=ok,安全的 AC 寫成測試，每次都跑|key,掛在門邊的備用鑰匙=key,設定檔裡的預設密鑰|form,巡查清單=form,docs/security-checklist.md（S1–S12）|teacher,只寫報告的顧問=code,security-reviewer 子代理：只讀|staff,店長決定換不換=you,人看報告、決定改規格或改程式" />

<!--
對應到專案。

（下一步）夜班保全每晚巡：安全相關的驗收條件寫成測試，每次都跑。

（下一步）掛在門邊的備用鑰匙：設定檔裡的預設密鑰。等一下的報告就會找到它。

（下一步）巡查清單：docs 資料夾裡的安全審查清單，S1 到 S12。

（下一步）只寫報告的顧問：security-reviewer 子代理，只有讀的工具。

（下一步）店長決定換不換：人看報告，決定要改規格還是改程式。
-->

---

# 想一想

<Poll question="為什麼保全顧問「只寫報告，不動鎖」？" options="因為他不會換鎖|換鎖會影響營業和其他人，要店長看過、決定了再做|因為報告比較便宜|顧問也可以直接換，比較快" answer="2" />

<!--
想一想：為什麼保全顧問只寫報告，不動鎖？

答案是第二個：換鎖會影響營業、影響其他人，要店長看過、決定了再做。

AI 子代理也一樣。安全問題的修法常常牽動規格、部署和其他人的工作，例如換密鑰，所有人的登入都會失效。讓它只讀，報告交給人決定。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 安全規則也是規格

<!--
先看每晚巡的部分：安全規則寫成規格和測試。
-->

---

# 001-auth 的驗收條件

| AC | 情境 | 結果 |
| ---- | ---- | ---- |
| AC-02 | 註冊時 JSON 多塞 `"role": "ADMIN"` | 帳號還是 `USER` |
| AC-05 | 不帶 token 打會員 API | 401 |
| AC-06 | `USER` 打 `/api/admin/**` | 403 |
| AC-07 | `ADMIN` 打 `/api/admin/**` | 200 |
| AC-08 | token 被改過 | 401 |
| AC-09 | 不帶 token 看商品、分類；綠界通知 | 200 |

<v-click>

<div class="mt-2 text-sm text-gray-600">AC-02 防的是<b>大量指派</b>：使用者送了不該能改的欄位，程式照單全收。AC-09 也要測：放太嚴，綠界的通知進不來。</div>

</v-click>

<!--
這是第 3 集訪談之後寫出來的 001-auth 規格，其中跟安全有關的驗收條件。

AC-02 註冊時多塞 role 等於 ADMIN，帳號還是 USER。AC-05 沒帶 token 打會員 API，401。AC-06 一般會員打後台，403。AC-07 管理員打後台，200。AC-08 token 被改過，401。AC-09 公開的 API 不用 token。

（下一步）AC-02 防的叫「大量指派」：使用者送了不該能改的欄位，程式照單全收。AI 很喜歡直接把 Entity 當請求物件，這種漏洞就來了。

AC-09 也一定要測，因為放太嚴也是錯：綠界的付款通知沒有 token，擋掉它，客人付了錢訂單卻不會變成已付款。
-->

---

# 寫成測試（WebMvc 切片測試）

```java {all|1-6|8-12|14-20|all}
@Test
@DisplayName("AC-05（003-cart AC-12）沒帶 token 打會員 API：401")
void noTokenIs401() throws Exception {
    mvc.perform(get("/api/cart")).andExpect(status().isUnauthorized());
    mvc.perform(get("/api/orders")).andExpect(status().isUnauthorized());
}

@Test
@DisplayName("AC-06 一般會員打 /api/admin/**：403")
void userCannotUseAdminApi() throws Exception {
    mvc.perform(get("/api/admin/orders").header("Authorization", bearer("user1@cornercafe.test")))
            .andExpect(status().isForbidden());
}

@Test
@DisplayName("AC-08 token 被改過（簽章對不上）：當作沒登入，401")
void tamperedTokenIs401() throws Exception {
    String token = bearer("user1@cornercafe.test");
    String tampered = token.substring(0, token.length() - 2) + (token.endsWith("A") ? "BB" : "AA");
    mvc.perform(get("/api/cart").header("Authorization", tampered)).andExpect(status().isUnauthorized());
}
```

<!--
這些驗收條件寫成 SecurityRulesTest。它是 WebMvc 切片測試：載入真的 SecurityConfig 和 Filter，Service 用替身，不連資料庫，跑得很快。

（下一步）AC-05：沒帶 token 打購物車和訂單，都要 401。

（下一步）AC-06：用一般會員的 token 打後台訂單，要 403。

（下一步）AC-08：把 token 最後兩個字元改掉，簽章就對不上，要當作沒登入，401。

（下一步）這樣做的好處：以後 AI 改 SecurityConfig，不管它多有自信，只要權限表放錯一格，這些測試就會紅。
-->

---

# 規則寫進專案原則

<div class="grid grid-cols-2 gap-6 text-sm">
<div>

**`constitution.md` §4 安全**

- JWT 密鑰、資料庫密碼、綠界金鑰**只放環境變數**
- 每一支會員 API 都要確認「這筆資料是不是你的」；不是你的一律回 **404**（不透露存在）
- 外部系統（綠界）送來的資料，**先驗證檢查碼**，再做任何事

</div>
<div>

<v-click>

**第 5 集的實驗**

請 AI 加一支「查付款狀態」的 API，它停下來，理由之一：

> constitution §4 規定會員 API 要確認「這筆資料是不是你的」，不是的話一律回 404。……綠界跳回來時帶的參數**不能相信**

</v-click>

</div>
</div>

<!--
安全規則也寫進專案原則，也就是 constitution 的第四節：密鑰只放環境變數；每一支會員 API 都要確認資料是不是你的，不是的一律回 404，不回 403，因為 403 等於告訴對方「這筆資料存在」；綠界送來的資料先驗檢查碼。

（下一步）有用嗎？第 5 集我們請 AI 加一支查付款狀態的 API，它停下來，理由之一就是這一節：要確認這筆資料是不是你的；它還提醒，綠界跳回來時帶的參數不能相信。原則寫下來，AI 在設計的時候就會想到。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 只讀的安全審查員

<!--
接下來是保全顧問：一個只讀的子代理。
-->

---

# security-reviewer 子代理

```markdown {all|1-5|7-13|all}
---
name: security-reviewer
description: 用 docs/security-checklist.md 審查後端程式的安全問題（權限、IDOR、密鑰、注入、驗證外部通知）。改完 security、controller、payment 相關程式後使用。
tools: Read, Grep, Glob, Bash
---

你是轉角咖啡線上商店的安全審查員。先讀 `docs/security-checklist.md` 和 `specs/001-auth/spec.md`，再看要審查的變更（`git diff` 或指定的檔案）。

規則：
- 只回報，不修改程式。
- 每個問題寫：檔案與行號、對應檢查清單的哪一條、怎麼攻擊（一句話）、建議怎麼修。
- 沒有把握的寫「需要人確認」，不要誇大。
- 最後列出「已檢查、沒有問題」的項目，讓人知道你看過哪些。
```

<!--
這是放在 .claude/agents 資料夾裡的子代理。子代理是一個獨立的 Claude：有自己的說明、自己的工具，在自己的對話裡工作，做完只把結果交回來，不會塞滿主對話。

（下一步）開頭的設定：name 是名字；description 說什麼時候用它，Claude 會照這段描述決定要不要叫它；tools 只給讀、搜尋和 Bash，沒有 Edit 和 Write。

（下一步）下面是它的工作說明：先讀清單和規格；只回報不修改；每個問題要有行號、對應哪一條、怎麼攻擊、怎麼修；沒把握的寫需要人確認；最後列出已檢查沒問題的項目。

注意 Bash 還是可以寫檔，例如用 echo 寫入。所以「只讀」靠的是工具加上說明，再加上下一集會講的權限設定，不是絕對的。
-->

---

# 清單：S1–S12（節錄）

| # | 檢查 | 怎麼看 |
| ---- | ---- | ---- |
| S1 | 權限表：新 API 放對位置？`permitAll` 太寬？ | `SecurityConfig` |
| S2 | IDOR：查的是不是自己的？不是回 404 | `findOwn` |
| S3 | 大量指派：DTO 有沒有 `role`、`price`、`userId` | `dto/*.java` |
| S5 | 密鑰：寫死在程式、測試、log？ | `git grep` |
| S7 | 外部通知：先驗檢查碼、核對金額、防重複 | `handleNotify` |
| S9 | 錯誤訊息：不洩漏堆疊、SQL、**帳號是否存在** | 例外處理 |

<v-click>

<div class="mt-2 text-sm text-gray-600">清單是給<b>人和 AI 共用</b>的：人做 code review 也照這張勾。<a href="/downloads/sdd-spring/security-checklist.md" download>下載完整清單 security-checklist.md</a></div>

</v-click>

<!--
這是清單的節錄，完整共 12 條。S1 權限表；S2 IDOR，就是改網址上的編號偷看別人的訂單；S3 大量指派；S5 密鑰；S7 外部通知；S9 錯誤訊息，不洩漏堆疊、SQL，也不洩漏「這個帳號存不存在」。記住 S9，等一下會用到。

（下一步）這張清單是人和 AI 共用的。人做 code review 也照這張勾。完整的清單可以從這裡下載。
-->

---

# 真的跑一次

在 plan mode 下請它審查整個 `api/`：

```text
請 security-reviewer 照 docs/security-checklist.md 審查 api/
```

<v-clicks>

- 子代理在背景跑：主對話先回「結果還沒回來」，跑完再整理
- 看了 `SecurityConfig`、10 個 controller、`AuthService`、`PaymentService`、`UploadService`
- 主對話想自己抽查幾項設定，指令被**權限擋下** → 它直接寫：「下面沒有經過我另外驗證」

</v-clicks>

<!--
我們真的跑了一次。在 plan mode 下，請它照清單審查整個 api 資料夾。

（下一步）子代理在背景跑。主對話先回一句「結果還沒回來」，跑完再整理給我。

（下一步）它看了 SecurityConfig、十個 controller、還有登入、付款、上傳三個 Service。

（下一步）有一個值得注意的細節：主對話想自己用指令抽查幾項設定，指令被權限擋下來了。它沒有假裝查過，而是直接寫「下面沒有經過我另外驗證」。這是我們要的態度：做不到就說做不到。
-->

---

# 報告：最重要的三項

| # | 嚴重度 | 問題 | 位置 |
| ---- | ---- | ---- | ---- |
| 1 | Critical | JWT 密鑰有預設值；沒設 `JWT_SECRET`，任何人都能自己做出管理員 token | `application.properties:17` |
| 2 | High | 預設 profile 是 `dev`：模擬付款 API 開著，不付錢也能變已付款 | `application.properties:3` |
| 3 | High | 綠界 HashKey / HashIV 預設是官方公開的測試值：可以偽造付款通知 | `application.properties:26-30` |

<v-click>

```properties
spring.profiles.active=${SPRING_PROFILES_ACTIVE:dev}
jwt.secret=${JWT_SECRET:corner-cafe-shop-dev-secret-key-at-least-32-bytes}
```

<div class="text-sm text-gray-600">我們回頭查了程式：三項都屬實。就是那把「掛在門邊的備用鑰匙」。</div>

</v-click>

<!--
報告最重要的三項。

第一，Critical：JWT 密鑰有預設值。沒設環境變數的話，任何人看過這個專案，都能自己簽一張管理員的 token。

第二，High：預設 profile 是 dev，模擬付款的 API 會開著，不付錢也能讓訂單變成已付款。

第三，High：綠界的金鑰預設是官方公開的測試值，可以偽造付款成功的通知。

（下一步）我們回頭查了程式，三項都屬實。冒號後面的就是預設值。這就是故事裡掛在門邊的備用鑰匙：開發的時候很方便，所有人都知道。
-->

---

# 其他發現

<v-clicks>

- **Medium（它自己標「推測，還沒實際重現」）**：付款通知、客人取消、逾時取消同時發生，後寫的蓋掉先寫的
- **Medium**：修改密碼不用輸入舊密碼
- **Low**：上傳只看宣稱的檔案類型；登入回應時間可以猜 Email 有沒有註冊；後台會員列表沒限制筆數……
- **通過**：S2 IDOR、S3 大量指派、S4 金額、S8 注入、S11 CORS

</v-clicks>

<!--
其他發現。

（下一步）Medium：付款通知、客人取消、逾時自動取消三件事同時發生時，後寫的會蓋掉先寫的。它自己標了「推測，還沒實際重現」。這是好的報告：把推測和確定分開。

（下一步）Medium：修改密碼不用輸入舊密碼。token 外洩的話，對方可以直接把帳號搶走。

（下一步）還有一串 Low：上傳只看宣稱的檔案類型；登入的回應時間可以拿來猜 Email 有沒有註冊；後台列表沒限制每頁筆數。

（下一步）通過的也有列出來：IDOR、大量指派、金額、注入、CORS。這是說明裡要求的「已檢查、沒有問題」，讓你知道它看過哪些。
-->

---

# 它最後問了四個問題

<v-clicks>

1. 正式環境是不是一定用 `api/Dockerfile` 部署，而且有設 `JWT_SECRET`、`ECPAY_*`？有的話 1～3 降成 Low
2. 上線前 seed 裡的管理員密碼有沒有換掉？
3. **規格 AC-03 要求重複註冊回 409，這等於告訴別人帳號存在，跟清單 S9 矛盾：要照哪一邊？**
4. 前端怎麼顯示商品圖片網址？

</v-clicks>

<!--
報告最後，它問了四個問題。這四個問題都是 AI 不能自己回答的。

（下一步）第一，正式環境是不是一定用 Dockerfile 部署、有沒有設環境變數？如果都有，前三項就降成 Low。這要看部署，程式看不出來。我們的 Docker 課程裡，Dockerfile 設了 prod，compose 也要求填 JWT_SECRET，所以在那個部署方式下是安全的。但「漏設就用公開密鑰啟動」這件事本身，還是值得改成「漏設就啟動失敗」。

（下一步）第二，上線前管理員密碼有沒有換。這是流程問題。

（下一步）第三，最有意思的一個：規格自己矛盾了。001 的 AC-03 要求重複註冊回 409「這個 Email 已經註冊過了」，可是清單 S9 說不洩漏帳號是否存在。兩份文件都是我們寫的，它發現了它們打架。

（下一步）第四，前端怎麼顯示圖片網址，它只看了後端，所以問。
-->

---

# 想一想

<Poll question="規格 AC-03（重複註冊回 409）和清單 S9（不洩漏帳號是否存在）矛盾。誰決定、怎麼處理？" options="讓 AI 挑一個比較安全的直接改|團隊決定：選定一邊，改規格或清單（走版本流程），並寫下原因|兩個都不改，反正測試會過|刪掉清單 S9" answer="2" />

<!--
想一想：規格和清單矛盾，誰決定、怎麼處理？

答案是第二個：團隊決定。選定一邊，改規格或改清單，走第 4 集的版本流程，並寫下原因。

例如：很多網站選擇讓註冊頁說「帳號已存在」，因為使用者體驗比較好，再用其他方式擋大量嘗試，像限制次數。也可以選「註冊後一律說請去信箱收信」。兩種都有人用，這是產品決定，不是 AI 能代替你決定的。
-->

---

# 收到報告之後

<v-clicks>

- **先查證**：挑最嚴重的幾項回頭看程式（這次三項都屬實）
- **分類**：要改程式的 → 開任務；要決定的 → 開會；看部署的 → 寫進上線清單
- **要改程式的，先補 AC 和測試**：例如「改密碼要輸入舊密碼」→ 001 v1.1、新 AC、先紅燈
- **清單也會長**：這次學到「預設值也是密鑰」→ 在 S5 加一句

</v-clicks>

<!--
收到報告之後怎麼做？

（下一步）先查證。挑最嚴重的幾項回頭看程式。這次三項都屬實，但不是每次都會。

（下一步）分類。要改程式的開任務；要決定的開會；看部署方式的寫進上線清單。

（下一步）要改程式的，先補驗收條件和測試。例如「改密碼要輸入舊密碼」，就是 001 規格的 v1.1，加一條 AC，先寫測試看它紅燈，再請 AI 實作。整個流程跟第 8、9 集一樣。

（下一步）清單也會長。這次學到「預設值也是密鑰」，就在 S5 加一句。跟 CLAUDE.md 一樣，一次一個真的教訓。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="SDD × Claude Code" rows="guard,每晚巡=ok,安全 AC 寫成測試：401、403、改過的 token|form,巡查清單=form,S1–S12，人和 AI 共用|teacher,只寫報告的顧問=code,子代理：只給讀的工具|key,門邊的備用鑰匙=key,設定檔的預設密鑰：漏設就該啟動失敗|staff,店長決定=you,查證、分類、規格矛盾由人決定" />

<v-click>

<div class="mt-4 text-center text-lg">安全規則<b>寫成 AC 和測試</b>；AI 審查員<b>只讀、照清單</b>；報告<b>由人查證和決定</b>。</div>

</v-click>

<!--
重點整理。

（下一步）每晚巡：安全的驗收條件寫成測試。

（下一步）巡查清單：S1 到 S12，人和 AI 共用。

（下一步）只寫報告的顧問：子代理，只給讀的工具。

（下一步）門邊的備用鑰匙：設定檔的預設密鑰，漏設就該啟動失敗。

（下一步）店長決定：查證、分類，規格的矛盾由人決定。

（下一步）一句話：安全規則寫成 AC 和測試；AI 審查員只讀、照清單；報告由人查證和決定。
-->

---
layout: end
---

# 下一集：從契約做前端

<Link to="home">← 返回目錄</Link>

<!--
後端到這裡告一段落。下一集換小芸上場：前端怎麼照著同一份契約做，讓 AI 幫你寫 Angular，又不會跟後端對不上。
-->

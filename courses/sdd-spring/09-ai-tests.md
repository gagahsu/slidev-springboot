---
title: 讓 AI 寫測試
routeAlias: ch09
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    讓 AI 寫測試
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「試喝機要先遞給它一杯壞掉的咖啡，看它會不會叫」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
歡迎來到第九集。

上一集我們用 next-task 照工作單寫 Service，測試是其中一步。這一集專門談測試：讓 AI 寫測試很快，但你要能分辨真測試和假測試。我們還會看到，補測試的時候真的抓到了一個 bug。
-->

---

# 今天要學會的三件事

<v-clicks>

- **從驗收條件到單元測試**：Mockito 怎麼把資料庫換成替身
- **測試抓到真 bug**：註冊時 Email 大小寫的問題
- **認出假測試**：永遠會過的測試，還有偷改預期值

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，從驗收條件寫成單元測試。我們用 Mockito 把資料庫換成替身，測試不需要開 MySQL，一秒就跑完。

（下一步）第二，補測試的時候，真的抓到了一個 bug：註冊時 Email 的大小寫。

（下一步）第三，認出假測試。永遠會過的測試，還有為了讓測試過、偷改預期值。這兩個是 AI 寫測試最常見的問題。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 永遠說好喝的試喝機

<!--
先回到咖啡店。
-->

---

# 故事：永遠說好喝的試喝機

入門課，小艾做了一台**自動試喝機**：照驗收清單試喝每一杯。這次店裡的試喝機多了 40 台。

<v-clicks>

- 林店長想到一件事：「這些試喝機，**真的會試嗎**？」
- 他故意倒一杯**加了鹽**的拿鐵給其中一台：它亮綠燈，「好喝」
- 打開一看，裡面只有一行：**不管喝到什麼，都說好喝**

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700">
從那天起，每台新的試喝機，都要<b>先遞給它一杯壞掉的咖啡</b>，看它會不會叫。
</div>

</v-click>

<!--
入門課的時候，小艾做了一台自動試喝機，照驗收清單試喝每一杯。這次商城的功能多很多，店裡的試喝機多了 40 台。

（下一步）林店長想到一件事：這些試喝機，真的會試嗎？

（下一步）他故意倒一杯加了鹽的拿鐵給其中一台。它亮綠燈：好喝。

（下一步）打開一看，裡面只有一行：不管喝到什麼，都說好喝。

（下一步）從那天起，林店長定了規矩：每台新的試喝機，都要先遞給它一杯壞掉的咖啡，看它會不會叫。會叫，才算數。
-->

---

# 對應到 SDD

<Pairs left="轉角咖啡" right="測試" rows="machine,自動試喝機=machine,自動測試|form,驗收清單上的一項=form,一條 AC 一個測試|ok,永遠說好喝=no,假測試：永遠會過|cup,先給它一杯壞咖啡=no,先看到紅燈，再實作|teacher,試喝標準是店長定的=doc,預期值來自規格，不是程式" />

<!--
對應到測試。

（下一步）自動試喝機，就是自動測試。

（下一步）驗收清單上的一項，就是一條驗收條件，至少一個測試。

（下一步）永遠說好喝的試喝機，就是假測試：不管程式對不對，它都會過。

（下一步）先給它一杯壞咖啡，就是先看到紅燈，再實作。測試在程式還沒寫的時候就要失敗，證明它真的會抓錯。

（下一步）試喝的標準是店長定的，就是預期值來自規格，不是照著程式現在的結果抄。
-->

---

# 想一想

<Poll question="怎麼知道一個測試真的會抓錯？" options="看它的名稱夠不夠長|它在程式還沒寫好（或故意改壞）的時候會失敗|它跑得很快|AI 說它寫得很好" answer="2" />

<!--
想一想：怎麼知道一個測試真的會抓錯？

答案是第二個：在程式還沒寫好，或者故意改壞的時候，它會失敗。一個從來沒有紅過的測試，你不知道它是不是永遠說好喝的那一台。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 從驗收條件到單元測試

<!--
來看一個真的測試。
-->

---

# AC-04 變成一個測試

<div class="text-sm mb-2">規格：<b>AC-04 超過庫存</b>｜庫存 3，加 × 4｜409 <code>庫存不足，剩 3 件</code>，購物車不變</div>

```java {all|1-2|4-5|6|7-9|all}
@Test
@DisplayName("AC-04 超過庫存：409，訊息告訴客人還剩幾件")
void overStockIsRejected() {
    ProductVariant v = Fixtures.onSale(11, 450, 3);   // 規格 11，單價 450，庫存 3
    given(v);                                          // 替身：查規格 11 就回這個
    BizException ex = assertThrows(BizException.class, () -> cartService.add(EMAIL, new CartItemRequest(11, 4)));
    assertEquals(RspCode.STOCK_NOT_ENOUGH, ex.getRspCode());
    assertEquals("庫存不足，剩 3 件", ex.getMessage());
    verify(cartItemRepository, never()).save(any());   // 購物車不變：根本沒存
}
```

<!--
這是購物車規格的 AC-04：庫存 3，加 4 件，要回 409，訊息「庫存不足，剩 3 件」，購物車不變。我們看它怎麼變成測試。

（下一步）測試名稱以 AC 編號開頭。這是 CLAUDE.md 的規定，之後驗收時才找得到。

（下一步）準備資料：一個規格，編號 11，單價 450，庫存 3。given 是我們寫的小工具：叫資料庫的替身，查規格 11 就回這個。

（下一步）執行：加 4 件，預期會丟出例外。

（下一步）檢查：錯誤碼是庫存不足；訊息一字不差，是「庫存不足，剩 3 件」。最後一行檢查「購物車不變」：存檔的方法一次都沒被呼叫。

你看，規格的每一個字，都對到測試的一行。預期值是從規格抄來的，不是跑程式看結果。
-->

---

# 替身：Mockito

```java
@ExtendWith(MockitoExtension.class)
class CartServiceTest {
    @Mock private CartItemRepository cartItemRepository;      // 假的：不連資料庫
    @Mock private ProductVariantRepository variantRepository;
    @Mock private UserService userService;
    @InjectMocks private CartService cartService;             // 真的：要測的就是它
}
```

<v-clicks>

- **要測的東西是真的**，它用到的東西是替身
- 好處：不用開 MySQL，**54 個測試十幾秒**跑完
- 要小心：**把要測的東西本身也換成替身**，測試就沒有意義了

</v-clicks>

<!--
剛剛說的替身，用的是 Mockito。

@Mock 標的是假的：Repository、UserService，它們不會真的連資料庫，你叫它回什麼它就回什麼。@InjectMocks 標的是真的：CartService，我們要測的就是它。

（下一步）原則是：要測的東西是真的，它用到的東西是替身。

（下一步）好處是不用開 MySQL，54 個測試十幾秒就跑完。這很重要，測試越快，你和 AI 就越願意常常跑。

（下一步）要小心一件事：AI 有時候會把要測的東西本身也換成替身。例如 mock 了 CartService，再測 CartService，那它測到的只是替身，永遠會過。
-->

---

# 請 AI 補測試的提示詞

```text
幫 specs/001-auth/spec.md 的 AC-01～AC-04、AC-10 寫 AuthService 的單元測試。

規則：
- 用 Mockito，不連資料庫；AuthService 本身不能是替身
- 每條 AC 至少一個測試，@DisplayName 以 AC 編號開頭
- 預期值從規格抄（狀態碼、訊息一字不差），不要跑程式看結果再填
- 測試失敗時，先告訴我是測試寫錯還是程式有 bug，不要直接改程式或改預期值
```

<!--
這是請 AI 補測試的提示詞，以會員註冊為例。

規則有四條。第一，用 Mockito，不連資料庫，而且 AuthService 本身不能是替身。第二，每條驗收條件至少一個測試，名稱以 AC 開頭。第三，預期值從規格抄，不要跑程式看結果再填。

第四條最重要：測試失敗時，先告訴我是測試寫錯，還是程式有 bug。不要直接改程式，也不要改預期值。

為什麼？因為這是「補」測試，程式已經寫好了。測試失敗，有可能是程式真的有 bug。這時候需要人判斷。我們接下來就遇到了。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 測試抓到真 bug

<!--
補註冊的測試時，發生了一件事。
-->

---

# 一個紅燈

規格 001-auth：

<div class="text-sm p-3 rounded bg-gray-50">

**R1** 註冊：……Email 格式正確且未註冊過（<b>不分大小寫、去掉前後空白</b>）……<br>
**AC-03** Email 已註冊過（含大小寫不同、前後有空白）→ 409 `這個 Email 已經註冊過了`

</div>

<v-click>

測試用 `"New@CornerCafe.test "`（大寫、後面有空白）註冊，跑出來：

```text
Tests: 36 total, 35 passed, 1 failed

PotentialStubbingProblem: Strict stubbing argument mismatch
  - this invocation of 'existsByEmail' method:  userRepository.existsByEmail("New@CornerCafe.test ")
  - has following stubbing(s) with different arguments: existsByEmail("new@cornercafe.test")
```

</v-click>

<!--
會員規格的 R1 寫：Email 不分大小寫、去掉前後空白。AC-03 寫：Email 已註冊過，包含大小寫不同、前後有空白，要回 409。

（下一步）測試用大寫加尾巴空白的 Email 去註冊。跑出來：36 個測試，1 個失敗。

錯誤訊息是 Mockito 的：測試準備的替身是「查 new@cornercafe.test 這個小寫的 Email」；可是程式實際查的是「New@CornerCafe.test 加空白」，原始的那一個。

換句話說：程式檢查重複的時候，用的是客人原本輸入的 Email，沒有先轉小寫、去空白。
-->

---

# 是測試錯，還是程式錯？

```java {all|2|6|all}
public LoginVO register(RegisterRequest req) {
    if (userRepository.existsByEmail(req.email())) {            // 用原始的 Email 檢查重複
        throw new BizException(RspCode.DUPLICATE_ERROR, "這個 Email 已經註冊過了");
    }
    User user = new User();
    user.setEmail(req.email().trim().toLowerCase());            // 存的卻是轉換過的
```

<v-clicks>

- 檢查用 `New@CornerCafe.test `，存的是 `new@cornercafe.test`：**兩個不一樣的值**
- 已經有人用 `new@cornercafe.test` 註冊，再用大寫註冊：檢查說「沒有重複」，存檔時撞到資料庫的 UNIQUE，**客人看到 500**
- 規格說的是 409。**程式錯，測試對**

</v-clicks>

<!--
是測試錯，還是程式錯？打開程式看。

（下一步）檢查重複的時候，用的是 req.email()，原始的 Email。

（下一步）存進資料庫的時候，用的是轉小寫、去空白之後的 Email。

（下一步）檢查和存檔用了兩個不一樣的值。

（下一步）會發生什麼事？已經有人用小寫註冊了，再用大寫註冊一次：檢查說沒有重複，存檔時撞到資料庫的唯一限制，客人看到的是 500 伺服器錯誤。

（下一步）規格說的是 409「這個 Email 已經註冊過了」。所以是程式錯，測試是對的。這個 bug 在專案裡放了很久，因為以前沒有人寫過「大小寫不同」的測試。
-->

---

# 修法：先統一格式，再檢查

```java {2-3,8}
public LoginVO register(RegisterRequest req) {
    String email = req.email().trim().toLowerCase(); // 先統一格式，再檢查重複（跟存進去的值一致）
    if (userRepository.existsByEmail(email)) {
        throw new BizException(RspCode.DUPLICATE_ERROR, "這個 Email 已經註冊過了");
    }
    User user = new User();
    user.setName(req.name().trim());
    user.setEmail(email);
```

<v-click>

```text
Tests: 36 total, 36 passed, 0 failed
```

規格不用改。變更紀錄寫一行：「（程式修正，規格不變）補測試時發現註冊檢查重複用的是原始 Email，已修正」

</v-click>

<!--
修法很簡單：先統一格式，再檢查。把轉換後的 Email 存在一個變數，檢查和存檔都用它。

（下一步）再跑一次：36 個全過。

規格不用改，因為規格本來就是對的。但我們在規格的變更紀錄寫一行：程式修正，規格不變，補測試時發現的問題。這樣以後有人問「這裡為什麼要先轉小寫」，有地方可以查。

注意這個故事的關鍵：如果測試失敗的時候，AI 直接把預期值改成程式現在的行為，這個 bug 就被「測試」保護起來了，永遠不會被發現。
-->

---

# 想一想

<Poll question="補測試時，一個依規格寫的測試失敗了，下一步是？" options="把預期值改成程式現在的輸出，讓它通過|刪掉這個測試|先判斷：是測試寫錯，還是程式有 bug？依規格決定改哪邊|把規格改成跟程式一樣" answer="3" />

<!--
想一想：補測試時，一個依規格寫的測試失敗了，下一步是什麼？

答案是第三個：先判斷是測試寫錯，還是程式有 bug，依規格決定改哪邊。

第一個是最常見的錯誤做法，AI 尤其容易這樣做，因為它的目標是「讓測試通過」。所以我們在 CLAUDE.md 寫了一條：不要為了讓測試通過而改測試的預期值，預期值來自規格。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 4
# 認出假測試

<!--
最後，教你認出假測試。
-->

---

# 假測試長什麼樣子

<v-clicks>

- **沒有檢查**：`assertTrue(true)`，或只呼叫方法、什麼都不 assert
- **測替身**：mock 了要測的東西本身
- **抄答案**：預期值是跑程式看到的結果，不是規格
- **吞例外**：`try { … } catch (Exception e) { }`，錯誤被吃掉
- **改預期值**：測試紅了，就把 `80` 改成 `100`

</v-clicks>

<v-click>

<div class="mt-3 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700 text-sm">
這五條寫在 <code>docs/review-checklist.md</code> 的「常見的 AI 毛病（看到就退回）」。
</div>

</v-click>

<!--
假測試長什麼樣子？五種。

（下一步）沒有檢查。assertTrue(true)，或者只呼叫方法、什麼都不 assert。

（下一步）測替身。mock 了要測的東西本身。

（下一步）抄答案。預期值是跑程式看到的結果，不是規格寫的。程式錯了，測試就跟著錯。

（下一步）吞例外。try catch 把錯誤吃掉，什麼都沒做。

（下一步）改預期值。測試紅了，就把 80 改成 100。

（下一步）這五條寫在專案的審查清單裡，標題是「常見的 AI 毛病，看到就退回」。審 AI 的 PR 的時候，搜尋一下 assertTrue(true)、catch (Exception，很快就能抓到。
-->

---

# 驗證測試會叫：故意改壞

把運費從 80 改成 100，跑測試：

```text
CartServiceTest > AC-06 小計 999 元：運費 80，還差 1 元免運 FAILED
    expected: <80> but was: <100>
OrderServiceTest > AC-02 金額由後端用資料庫的價格計算：450 × 2 = 900，未滿千加運費 80 FAILED
ShippingPolicyTest > … 小計 "1" 元 → 運費 "80"，還差 "999" 元免運 FAILED
ShippingPolicyTest > … 小計 "999" 元 → 運費 "80"，還差 "1" 元免運 FAILED
Tests: 54 total, 50 passed, 4 failed
```

<v-click>

<div class="mt-3">運費相關的測試<b>有 4 個會叫</b>。改壞的程式記得改回來（<code>git restore</code>）。</div>

</v-click>

<v-click>

<div class="mt-3 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-sm">
前端也一樣：建專案時自動產生的 <code>app.component.spec.ts</code>，一跑就是 <b>2 個失敗</b>（<code>NG0201: No provider found for ActivatedRoute</code>）。<b>從來沒有人跑過</b>。
</div>

</v-click>

<!--
怎麼驗證測試會叫？故意把程式改壞。這就是林店長的「先遞一杯壞咖啡」。

我把運費從 80 改成 100，跑測試：4 個失敗。購物車、訂單、運費規則的測試都叫了，每個都是預期 80，實際 100。

（下一步）很好，運費相關的測試會叫。做完實驗，記得用 git restore 改回來。

這個方法有個正式的名字，叫變異測試：故意改程式，看測試抓不抓得到。你不需要每次都做，但對錢、庫存這種重要的規則，值得做一次。

（下一步）前端也有一個故事。Angular 建專案時自動產生了一個測試，我們一跑就是 2 個失敗，因為頁面後來加了路由，測試沒跟著改。從來沒有人跑過它。一個從來不跑的測試，比沒有測試還糟，因為它讓你以為有保護。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="測試" rows="machine,試喝機=machine,單元測試 + Mockito 替身|form,清單一項一台=form,一條 AC 至少一個測試|cup,先給它壞咖啡=no,先紅燈、故意改壞看它叫|teacher,標準是店長定的=doc,預期值來自規格|ok,試喝機叫了=what,先判斷誰錯，不要改預期值" />

<v-click>

<div class="mt-4 text-center text-lg">測試的價值在於<b>它會失敗</b>。看過它紅，才相信它綠。</div>

</v-click>

<!--
重點整理。

（下一步）試喝機，是單元測試加 Mockito 替身。

（下一步）清單一項一台，是一條驗收條件至少一個測試。

（下一步）先給它壞咖啡，是先看紅燈，或者故意改壞看它叫。

（下一步）標準是店長定的，是預期值來自規格。

（下一步）試喝機叫了，先判斷誰錯，不要改預期值。

（下一步）一句話：測試的價值在於它會失敗。看過它紅，才相信它綠。
-->

---
layout: end
---

# 下一集：訂單與交易

<Link to="home">← 返回目錄</Link>

<!--
這一集就到這裡。下一集進入商城最容易出事的地方：下單。一張訂單會改到好幾張資料表，中間失敗了怎麼辦？我們會故意拿掉交易，看看會發生什麼事。
-->

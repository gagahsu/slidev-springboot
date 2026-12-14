---
title: 從契約做前端
routeAlias: ch14
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    SDD × Claude Code
  </p>
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    從契約做前端
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「點餐平板照著點餐單的樣本做，不用等廚房蓋好」
  </p>
  <Link to="home">← 返回目錄</Link>
</div>

<!--
歡迎來到第十四集，換前端的小芸上場。

前後端分開做，最常見的問題是：後端的欄位叫 freeShippingGap，前端寫成 remaining；後端回的錯誤訊息是一句，前端自己又寫了另一句。這一集看前端怎麼照著第 5 集的契約做，怎麼讓 AI 寫 Angular 的時候守住這些規矩，最後真的跑一次 contract-check，看它找到什麼。
-->

---

# 今天要學會的三件事

<v-clicks>

- **型別照契約抄**：`models.ts` 是契約的影子，一個欄位都不改名
- **一個出口、一種訊息**：API 只在 service 呼叫；錯誤訊息用後端的
- **定期對帳**：`/contract-check` 比對契約、後端、前端，並看懂它的盲點

</v-clicks>

<!--
今天要學會三件事。

（下一步）第一，型別照契約抄。前端的 models.ts 是契約的影子，一個欄位都不改名。

（下一步）第二，一個出口、一種訊息。呼叫 API 只寫在 service；錯誤訊息直接用後端回的。

（下一步）第三，定期對帳。用 contract-check 比對契約、後端、前端，也要看懂它檢查不到什麼。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 點餐平板

<!--
先講小芸的故事。
-->

---

# 故事：小芸做點餐平板

轉角咖啡要在店門口放一台**點餐平板**，小芸負責；廚房的出單系統由阿哲負責，兩邊同時開工。

<v-clicks>

- 兩人先講好一張**點餐單樣本**：每一格叫什麼、填什麼、哪些可以空著
- 小芸平板上的欄位名稱**照樣本抄**，不自己取名字
- 平板送出的單子**全部走同一個傳菜口**，不從後門塞進廚房
- 廚房退單時寫的原因，平板**照原話顯示**，不自己改寫
- 每週拿樣本、平板、廚房的單子**對一次帳**：有一次發現，平板的備註欄可以寫 60 個字，廚房的單子只印得下 50 個

</v-clicks>

<!--
轉角咖啡要在店門口放一台點餐平板，小芸負責；廚房的出單系統由阿哲負責，兩邊同時開工。

（下一步）兩個人先講好一張點餐單樣本：每一格叫什麼、填什麼、哪些可以空著。

（下一步）小芸平板上的欄位名稱照樣本抄，不自己取名字。

（下一步）平板送出的單子全部走同一個傳菜口，不會有人從後門把單子塞進廚房。

（下一步）廚房退單的時候寫的原因，平板照原話顯示，不自己改寫成另一句。

（下一步）每週拿樣本、平板、廚房的單子對一次帳。有一次就發現：平板的備註欄可以寫 60 個字，廚房的單子只印得下 50 個。兩邊各自看都沒錯，放在一起才看得出來。
-->

---

# 對應到前端

<Pairs left="轉角咖啡" right="Angular 前端" rows="paper,點餐單樣本=doc,openapi.yaml 的 schemas|form,欄位名稱照樣本抄=code,core/models.ts|staff,同一個傳菜口=code,core/shop-api.service.ts|no,退單原因照原話=browser,errorMessage()：顯示後端的 message|machine,每週對帳=machine,/contract-check" />

<!--
對應到前端。

（下一步）點餐單樣本，就是契約 openapi.yaml 裡的 schemas。

（下一步）欄位名稱照樣本抄，就是 core 資料夾的 models.ts。

（下一步）同一個傳菜口，就是 shop-api.service.ts：所有 API 呼叫都在這裡。

（下一步）退單原因照原話，就是 errorMessage 這個小函式：顯示後端回的 message。

（下一步）每週對帳，就是 contract-check。
-->

---

# 想一想

<Poll question="後端還沒做好，前端可以先開工嗎？" options="不行，要等後端做完才知道欄位|可以：契約已經寫好欄位和範例，照契約做，後端好了再接|可以，前端先自己取欄位名稱，之後再改|不行，前後端一定要同一個人做" answer="2" />

<!--
想一想：後端還沒做好，前端可以先開工嗎？

答案是可以。契約已經寫好每個欄位和範例資料，前端照契約做，後端好了再接上。這就是「契約先行」最大的好處：兩邊可以同時開工。

第三個選項最危險：先自己取名字，之後再改。之後通常不會改，就變成第 15 集的那種落差。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 型別、出口、訊息

<!--
來看程式。
-->

---

# 型別照契約抄

<div class="grid grid-cols-2 gap-4">
<div>

**契約 `openapi.yaml`**

```yaml
Cart:
  type: object
  required: [items, itemsAmount, shippingFee,
             totalAmount, freeShippingGap]
  properties:
    items:
      type: array
      items: { $ref: '#/components/schemas/CartItem' }
    itemsAmount: { type: integer }
    shippingFee: { type: integer, enum: [0, 80] }
    totalAmount: { type: integer }
    freeShippingGap: { type: integer }
```

</div>
<div>

**前端 `core/models.ts`**

```ts
export interface Cart {
  items: CartItem[];
  itemsAmount: number;
  shippingFee: number;
  totalAmount: number;
  freeShippingGap: number;
}
```

<v-click>

<div class="text-sm mt-2">

- 名稱一字不差；`integer` → `number`
- 可以是 null 的寫成 `string | null`（例如 `CartItem.imageUrl`）
- 所有 API 型別**只寫在這一個檔案**

</div>

</v-click>

</div>
</div>

<!--
左邊是契約裡的 Cart，右邊是前端的 Cart 介面。

欄位一個一個對：items、itemsAmount、shippingFee、totalAmount、freeShippingGap。

（下一步）規則三條：名稱一字不差，integer 對應 TypeScript 的 number；可以是 null 的寫成 string 或 null，例如商品圖片網址；所有 API 型別只寫在這一個檔案。

為什麼只寫一個檔案？因為對帳的時候，只要比對契約和這一個檔案就好。型別散在十個元件裡，就沒辦法對。
-->

---

# 一個出口：API service

```ts {all|1-3|5-7|9-11|all}
cart(): Observable<Cart> {
  return this.http.get<AppResponse<Cart>>(`${API}/cart`).pipe(map((r) => r.data));
}

addToCart(variantId: number, quantity: number): Observable<Cart> {
  return this.http.post<AppResponse<Cart>>(`${API}/cart/items`, { variantId, quantity }).pipe(map((r) => r.data));
}

updateCart(variantId: number, quantity: number): Observable<Cart> {
  return this.http.put<AppResponse<Cart>>(`${API}/cart/items/${variantId}`, { quantity }).pipe(map((r) => r.data));
}
```

<!--
這是 shop-api.service.ts 裡購物車的部分。所有 API 呼叫都在這裡，元件不直接用 HttpClient。

（下一步）查購物車：GET /api/cart。後端的回應都包在第 6 集講的 AppResponse 裡，有 code、message、data，這裡用 map 只取出 data。

（下一步）加入購物車：POST /api/cart/items，帶 variantId 和 quantity。

（下一步）改數量：PUT /api/cart/items/商品規格編號，帶 quantity。

（下一步）每一支都跟契約的路徑一一對應。契約改了某一條路徑，前端只要改這個檔案的一行。
-->

---

# 一種訊息：用後端的

```ts
export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return '目前無法連線，請稍後再試';
    }
    return err.error?.message ?? `發生錯誤（${err.status}）`;
  }
  return '發生錯誤';
}
```

<v-clicks>

- 後端已經照規格回「`這個商品已下架`」、「`每個規格最多 10 件`」：前端**直接顯示**
- 前端自己先檢查的（表單長度、手機格式），訊息也要**跟規格一字不差**
- 前端檢查只是讓客人**早點知道**；後端還會再擋一次

</v-clicks>

<!--
錯誤訊息只有一個函式處理。狀態 0 代表根本連不上伺服器；其他情況，後端有 message 就用後端的。

（下一步）後端已經照規格回了「這個商品已下架」、「每個規格最多 10 件」，前端直接顯示，不自己另外寫一句。不然規格改了訊息，前端那句就忘了改。

（下一步）前端自己先檢查的，例如表單長度、手機格式，訊息也要跟規格一字不差。

（下一步）前端的檢查只是讓客人早點知道。真正的關卡在後端，因為前端的檢查可以被跳過，例如直接用 curl 打 API。
-->

---

# 讓 AI 守住這些規矩

`.claude/rules/angular.md`：**只有在碰到前端檔案時**才載入

```markdown
---
paths:
  - "web/src/**/*.ts"
  - "web/src/**/*.html"
---
- 只用 standalone 元件；狀態用 Signals，不要引入 NgRx。
- API 的型別只寫在 core/models.ts，欄位名稱與 openapi.yaml 完全一樣。
- 呼叫 API 只寫在 core/*-api.service.ts；元件不直接用 HttpClient。
- 錯誤訊息顯示後端回傳的 message（用 core/error-message.ts）。
- 表單驗證規則（長度、手機格式）跟規格一樣。
```

<!--
這些規矩要寫給 AI 看。我們放在 rules 資料夾的 angular.md，開頭的 paths 指定：只有在碰到 web 底下的 ts 和 html 檔時才載入。做後端的時候，這幾行不會佔用它的注意力。

內容就是剛剛那幾條：standalone 和 Signals；型別只寫在 models.ts；API 只在 service；錯誤訊息用後端的；表單規則跟規格一樣。

最後一條，等一下的對帳會抓到我們自己沒做到。
-->

---

# 請 AI 做一個頁面：給它什麼

```text
照 specs/003-cart/spec.md 做購物車頁（web/src/app/pages/cart）。
- API 用 core/shop-api.service.ts 已經有的方法；需要新方法先跟我說
- 這頁要滿足的 AC：AC-06（運費）、AC-13（數量 1～10）、AC-15（訪客金額是估算）
- 錯誤訊息用 errorMessage()
- 先在 plan mode 列出要改的檔案和畫面上的元素，我確認了再寫
```

<v-click>

<div class="mt-3 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700 text-sm">
「需要新方法先跟我說」：新方法代表要打一支 API，那支 API <b>契約裡有沒有？</b>沒有的話，是規格的事，不是前端的事。
</div>

</v-click>

<!--
請 AI 做一個前端頁面，提示詞要給它什麼？

第一行：照哪份規格、做哪一頁。第二行：API 用 service 已經有的方法，需要新的先說。第三行：這一頁要滿足哪幾條 AC。第四行：錯誤訊息用 errorMessage。最後：先在 plan mode 列出要改的檔案和畫面元素，確認了再寫。

（下一步）「需要新方法先跟我說」這句很重要。前端需要新方法，代表要打一支新的 API。那支 API 契約裡有沒有？沒有的話，這是規格的事，要走第 4 集的流程，不是前端自己加一個方法就好。第 5 集 AI 在後端停下來，前端也要一樣。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 對帳：/contract-check

<!--
最後是對帳。
-->

---

# 真的跑一次

```text
/contract-check
```

<v-clicks>

- 後端：`ContractTest` 6 個全過
- 前端：`models.ts` 的欄位名稱和型別都跟 schemas 對得上
- 結論第一句：「前後端跟契約**沒有會讓程式出錯的不一致**」
- 然後列出比較小的落差，和**測試沒驗到的地方**

</v-clicks>

<!--
我們真的跑了一次 contract-check。

（下一步）後端的契約測試，6 個全過。

（下一步）前端的 models.ts，欄位名稱和型別都對得上。

（下一步）它的結論第一句是：前後端跟契約沒有會讓程式出錯的不一致。

（下一步）但它沒有停在這裡，接著列出比較小的落差，還有測試沒驗到的地方。這兩部分才是重點。
-->

---

# 它找到的落差

| 位置 | 契約 | 後端 | 前端 |
| ---- | ---- | ---- | ---- |
| 註冊密碼 | 8～50 碼 | `@Size(min=8, max=50, message="密碼至少 8 碼")`：超過 50 碼也說「至少 8 碼」 | 只檢查 `minLength(8)`，沒有 `maxLength(50)` |
| `imageUrl`、`description` 等 | 可以是 null，但不在 `required` | 一律送出（沒值是 `null`） | 寫成 `T` 或 `null` |
| `OrderDetail.payments` | 沒寫陣列元素的 schema | `PaymentVO` | 有 `Payment` 介面 |

<v-click>

<div class="mt-2 text-sm">第一列就是故事裡「備註欄 60 個字」：<b>後端訊息改成「密碼 8～50 碼」、前端加上 <code>maxLength(50)</code></b>，跑完測試：後端 54 個、前端 10 個全過。另外兩列它只寫<b>建議</b>，<b>沒有動 <code>openapi.yaml</code></b>。</div>

</v-click>

<!--
它找到三個落差。

第一列，註冊密碼。契約和規格都說 8 到 50 碼。後端檢查了 8 到 50，可是訊息寫「密碼至少 8 碼」，客人打了 60 碼，看到的卻是「至少 8 碼」，一頭霧水。前端只檢查至少 8 碼，沒檢查最多 50。

第二列，幾個可以是 null 的欄位，契約沒有列在 required 裡，照契約可以整個不出現；後端其實一律會送。它建議契約把它們加進 required，比較符合實際。

第三列，訂單裡的付款紀錄，契約沒寫元素的格式。

（下一步）第一列就是故事裡的備註欄。規格本來就寫 8 到 50，所以不用改規格，直接修：後端訊息改成「密碼 8～50 碼」，前端加上最多 50 碼的檢查。跑完測試，後端 54 個、前端 10 個全過。

另外兩列要改契約，它只寫建議，沒有動 openapi.yaml，因為指令裡寫了：契約要改，要前後端各一人同意。
-->

---

# 它說出了測試的盲點

> `ContractTest` **只比對欄位名稱**：契約要求的欄位有沒有出現、回應有沒有多出契約沒寫的欄位。它不檢查：

<v-clicks>

- **型別和能不能是 null**：`price` 如果被送成字串，測試照樣會過
- **請求的 DTO**：`RegisterRequest`、`CheckoutRequest`……（這次它用眼睛比過）
- **沒測到的 API**：綠界付款表單、註冊，以及寫入類的 API
- 建議：「最划算的是讓 `check()` 也比對 `type`，包含 `'null'`」

</v-clicks>

<!--
最有價值的是這一段：它說出了我們自己寫的契約測試的盲點。

ContractTest 只比對欄位名稱：契約要的欄位有沒有出現、回應有沒有多出契約沒寫的欄位。

（下一步）它不檢查型別和能不能是 null。price 如果被送成字串「333」，測試照樣會過，前端算總額就會變成字串相加。

（下一步）它不檢查請求的 DTO。剛剛的密碼問題就在請求這一側，所以測試抓不到。

（下一步）有些 API 沒測到：綠界付款表單、註冊、寫入類的 API。

（下一步）它的建議：最划算的是讓比對也檢查 type，包含 null。

測試全綠，不代表什麼都對了。知道測試「沒檢查什麼」，跟知道它檢查什麼一樣重要。這可以當作這一集的練習：照它的建議，幫 ContractTest 加上型別比對。
-->

---

# 想一想

<Poll question="/contract-check 建議把 imageUrl 等欄位加進契約的 required。接下來？" options="叫 AI 直接改 openapi.yaml|前後端各一人看過、同意，走契約的修改流程再改|不用理它，反正程式沒壞|前端自己把型別改掉就好" answer="2" />

<!--
想一想：contract-check 建議把幾個欄位加進契約的 required，接下來怎麼做？

答案是第二個：前後端各一人看過、同意，走契約的修改流程。

契約是前後端共同的約定，任何一邊單方面改，就是另一份「各寫各的價目表」。AI 這次也遵守了這條規則：只給建議，沒有動手。
-->

---

# 重點整理

<Pairs left="轉角咖啡" right="Angular 前端" rows="paper,點餐單樣本=doc,契約先寫好，前後端同時開工|form,欄位名稱照抄=code,models.ts：名稱一字不差、只寫一處|staff,同一個傳菜口=code,API 只在 service 呼叫|no,退單原因照原話=browser,錯誤訊息用後端的 message|machine,每週對帳=machine,/contract-check：落差、建議、盲點" />

<v-click>

<div class="mt-4 text-center text-lg">前端<b>照契約抄型別</b>、<b>只有一個出口</b>、<b>訊息用後端的</b>；定期對帳，也要知道<b>測試沒檢查什麼</b>。</div>

</v-click>

<!--
重點整理。

（下一步）點餐單樣本：契約先寫好，前後端同時開工。

（下一步）欄位名稱照抄：models.ts，名稱一字不差，只寫在一個地方。

（下一步）同一個傳菜口：API 只在 service 呼叫。

（下一步）退單原因照原話：錯誤訊息用後端的 message。

（下一步）每週對帳：contract-check，看落差、看建議、看盲點。

（下一步）一句話：前端照契約抄型別、只有一個出口、訊息用後端的；定期對帳，也要知道測試沒檢查什麼。
-->

---
layout: end
---

# 下一集：前後端對不上

<Link to="home">← 返回目錄</Link>

<!--
契約對上了，規格呢？下一集用 acceptance 指令做雙向驗收，看前端和後端各自「照規格做」，結果還是對不上的例子。
-->

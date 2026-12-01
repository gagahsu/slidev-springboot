---
theme: penguin
class: text-center
highlighter: shiki
lineNumbers: true
drawings:
  persist: false
transition: slide-left
title: "Spring Data JPA — 資料表關聯"
routeAlias: ch29
style: |
  .slidev-layout p,
  .slidev-layout li,
  .slidev-layout td,
  .slidev-layout th,
  .slidev-layout div {
    font-size: max(16px, 1em);
  }
  table {
    width: 100%;
    margin: 1rem 0;
    border-collapse: collapse;
  }
  th, td {
    padding: 8px !important;
    border: 1px solid #e2e8f0 !important;
  }
  .index-table td {
    text-align: center;
    font-family: monospace;
  }
---

<div class="flex flex-col justify-center items-center h-full" style="background: #ffffff;">
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">
    Spring Boot Backend Masterclass
  </p>
  <h1 style="color: #1a5c5c; font-size: 3.2rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    Spring Data JPA<br>資料表關聯
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「把簿子和簿子的關係告訴資深倉管」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
大家好，歡迎來到第二十九章。

前面三章，我們讓資深倉管（JPA）管理的都是「一本簿子」：原物料的庫存。上一章最後雖然用 join 把兩本簿子一起查，但是兩本簿子的關係，是我們自己寫在便條上的。

今天要學的是：把簿子和簿子之間的關係告訴資深倉管，之後存資料、拿資料，他都會自己處理。
-->

---

# 今天要搞懂的三件事

<v-clicks>

- **兩本簿子怎麼連起來？** 靠多出來的一格編號
- **怎麼告訴資深倉管？** `@ManyToOne`、`@OneToMany`、`@ManyToMany`
- **連起來之後，資深倉管會多幫什麼忙？** 一起存、一起刪，以及要注意的陷阱

</v-clicks>

<!--
今天要搞懂三件事。

（下一步）第一，兩本簿子怎麼連起來。答案很簡單：靠多出來的一格編號。

（下一步）第二，怎麼告訴資深倉管。有三個註解：@ManyToOne、@OneToMany、@ManyToMany。

（下一步）第三，連起來之後，資深倉管會多幫什麼忙。例如一起存、一起刪。也有幾個要注意的陷阱。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 一張進貨單，很多個品項

<!--
先看後場的新工作。
-->

---

# 進貨單要怎麼記？

供應商每次送貨來，後場都要記一張進貨單，上面寫著這次送了哪些品項、各幾瓶。

<v-clicks>

- 如果全部記在同一本簿子：欄位要有「全脂牛奶」「燕麥奶」「焦糖糖漿」……
- 但是每次送來的品項**數量不一樣**，以後還會有新的原物料
- 一本簿子的欄位是固定的，沒辦法「這一列多三格、那一列少兩格」

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 做法：拆成<b>兩本簿子</b>。一本記「進貨單」（哪一家送的），另一本記「進貨明細」（一個品項一列）。再想辦法把兩本連起來。
</div>

</v-click>

<!--
供應商每次送貨來，後場都要記一張進貨單。上面寫著這次送了哪些品項、各幾瓶。

（下一步）如果全部記在同一本簿子，欄位要有全脂牛奶、燕麥奶、焦糖糖漿等等。

（下一步）但是每次送來的品項數量不一樣。有時三項，有時八項。以後還會有新的原物料。

（下一步）一本簿子的欄位是固定的。沒辦法這一列多三格、那一列少兩格。

（下一步）所以做法是拆成兩本簿子。一本記進貨單，只寫這張進貨單是哪一家送的。另一本記進貨明細，一個品項一列，要幾列就有幾列。再想辦法把兩本連起來。
-->

---

# 多一格編號，就連起來了

<LinkTables />

<!--
後場有兩本簿子。左邊是進貨單，每一列是一張進貨單：1 號是綠野牧場的，2 號是甜蜜糖漿行的。右邊是進貨明細，每一列是一個品項的數量。

現在的問題是：右邊這三筆，各是哪一張進貨單的？看不出來。

（下一步）做法是：每一筆進貨明細，都多一格，叫做「進貨單編號」。寫著它屬於哪一張進貨單。全脂牛奶 24 瓶和燕麥奶 12 瓶寫的是 1，所以是綠野牧場的。焦糖糖漿 6 瓶寫的是 2，是甜蜜糖漿行的。

（下一步）從進貨單這邊看：1 號進貨單，有很多筆進貨明細。

（下一步）從進貨明細這邊看：每一筆，只屬於一張進貨單。

同一個關係，從兩邊看，說法不一樣。
-->

---

# 對照到程式

<LinkTables terms />

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 <b>外鍵</b>（Foreign Key）：一個欄位，裡面存的是「另一張資料表某一筆資料的主鍵」。兩張資料表就是靠它連起來的。
</div>

</v-click>

<!--
同一張圖，換成程式的名字。進貨單的類別叫 Restock，進貨明細叫 RestockItem。

（下一步）多出來的那一格「進貨單編號」，在資料庫裡有一個正式的名字，叫做外鍵。

（下一步）從進貨單這邊看，一張對多筆，叫做一對多，註解是 @OneToMany。

（下一步）從進貨明細這邊看，多筆對一張，叫做多對一，註解是 @ManyToOne。

（下一步）外鍵，英文是 Foreign Key。它是一個欄位，裡面存的是另一張資料表某一筆資料的主鍵。主鍵是第二十六章學過的，用來辨認每一筆資料的編號。兩張資料表就是靠外鍵連起來的。
-->

---

# 整理：一個關係，兩種說法

<Pairs left="咖啡店後場" right="程式" rows="doc,進貨單=code,Restock（一）|form,進貨明細=code,RestockItem（多）|card,多出來的「進貨單編號」=code,外鍵 restock_id|what,每一筆進貨明細屬於一張進貨單=code,多對一 @ManyToOne|book,一張進貨單有很多筆進貨明細=code,一對多 @OneToMany" />

<!--
我們把對應整理一次。

（下一步）進貨單，是 Restock。它是「一」的那一邊。

（下一步）進貨明細，是 RestockItem。它是「多」的那一邊。

（下一步）多出來的進貨單編號，是外鍵。欄位名稱會叫 restock_id。

（下一步）每一筆進貨明細屬於一張進貨單，是多對一。

（下一步）一張進貨單有很多筆進貨明細，是一對多。
-->

---

# 想一想

<Poll question="「進貨單編號」這一格，是加在哪一本簿子上？" options="進貨單（一的那邊）|進貨明細（多的那邊）|兩本都要加|另外開第三本" answer="2" />

<!--
來想一題。

「進貨單編號」這一格，是加在哪一本簿子上？

（等大家作答）

（下一步）答案是：進貨明細，也就是「多」的那一邊。

道理是這樣的：一格只能寫一個編號。每一筆進貨明細只屬於一張進貨單，所以寫得下。反過來，一張進貨單有很多筆進貨明細，一格寫不下那麼多編號。所以請記得：外鍵永遠在「多」的那一邊。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 多對一：@ManyToOne

<!--
來寫程式。先從進貨明細這一邊開始，因為外鍵在這一邊。
-->

---

# 先寫進貨單

在 `entity`（放 `Supply` 的地方）新增 `Restock`：

```java
@Getter
@Setter
@Entity
public class Restock {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    private String supplierName;
}
```

```java
public interface RestockRepository extends JpaRepository<Restock, Integer> {
}
```

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 到這裡都是第二十六章學過的寫法，沒有新東西。
</div>

</v-click>

<!--
先寫進貨單。和 Supply 放在同一個地方，新增 Restock 類別。

@Entity、主鍵、一個欄位 supplierName，記這張進貨單是哪一家送的。

下面是它的 Repository，繼承 JpaRepository。

（下一步）到這裡都是第二十六章學過的寫法，沒有新東西。為了專心看關聯，這裡直接存供應商的名字，沒有去連 Supply。
-->

---

# 進貨明細：我屬於哪一張進貨單

<CodeSteps>

```java {4-8|10|11|12}
@Getter
@Setter
@Entity
public class RestockItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    private String itemName;
    private Integer quantity;

    @ManyToOne
    @JoinColumn(name = "restock_id")
    private Restock restock;
}
```

- 前面都一樣：主鍵、品名、數量
- `@ManyToOne`：很多筆進貨明細，對到一張進貨單
- `@JoinColumn`：外鍵的欄位名稱叫 `restock_id`
- 變數的型別是 **`Restock`**，不是 `Integer`

</CodeSteps>

<!--
接著寫進貨明細，RestockItem。

（下一步）前面都一樣：主鍵、品名 itemName、數量 quantity。

（下一步）新的部分。@ManyToOne，意思是：很多筆進貨明細，對到一張進貨單。讀法是站在自己這個類別的角度：Many 是我，One 是對方。

（下一步）@JoinColumn，指定外鍵的欄位名稱。這裡叫 restock_id。

（下一步）最特別的是這一行。變數的型別是 Restock，不是 Integer。在資料表裡，這一格存的是一個編號。但是在 Java 裡，我們直接放一整張進貨單的物件。編號和物件之間的轉換，資深倉管會處理。

這就是 ORM 的精神：在 Java 這邊，我們只管物件和物件的關係。
-->

---

# 存一筆進貨明細

```java
public interface RestockItemRepository extends JpaRepository<RestockItem, Integer> {
}
```

<CodeSteps>

```java {3|4|5}
// RestockDao
public RestockItem addItem(Integer restockId, RestockItem item) {
    Restock restock = restockRepository.findById(restockId).orElse(null);
    item.setRestock(restock);
    return restockItemRepository.save(item);
}
```

- 先把那一張進貨單找出來
- 告訴這筆進貨明細：你屬於這一張
- 存檔。資深倉管會自動把進貨單的編號填進 `restock_id`

</CodeSteps>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
🔍 啟動後到 MySQL Workbench 看 <code>restock_item</code> 資料表：多了一個 <code>restock_id</code> 欄位，是資深倉管依照 <code>@JoinColumn</code> 建立的。
</div>

</v-click>

<!--
進貨明細也要有自己的 Repository。

然後新增一個倉管 RestockDao，寫一個方法：在某一張進貨單底下，加一筆進貨明細。

（下一步）第一步，用編號把那一張進貨單找出來。findById 和 orElse(null) 是第二十七章學過的。

（下一步）第二步，setRestock。告訴這筆進貨明細：你屬於這一張。放進去的是整個物件。

（下一步）第三步，存檔。資深倉管會自動從進貨單物件拿出編號，填進 restock_id 這個欄位。

（下一步）啟動之後，到 MySQL Workbench 看 restock_item 資料表。多了一個 restock_id 欄位。它是資深倉管依照 @JoinColumn 建立的。

往上的店長和櫃台，接法和前面一樣，這裡就不重複了。
-->

---

# 要用到的時候才去拿：LAZY

```java {1}
@ManyToOne(fetch = FetchType.LAZY)
@JoinColumn(name = "restock_id")
private Restock restock;
```

<v-clicks>

- 沒有寫的時候：每次查一筆進貨明細，資深倉管都**順便**把進貨單也查出來
- 很多時候我們只要數量，並不需要進貨單，這一趟就白跑了
- `FetchType.LAZY`：先不拿。等程式真的用到 `getRestock()` 的時候，才去倉庫拿

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 習慣：<code>@ManyToOne</code> 都加上 <code>fetch = FetchType.LAZY</code>。LAZY 是「懶惰」的意思：不到必要的時候不動。
</div>

</v-click>

<!--
@ManyToOne 有一個常用的設定。

（下一步）沒有寫的時候，每次查一筆進貨明細，資深倉管都會順便把它的進貨單也查出來。

（下一步）但是很多時候，我們只要數量，並不需要進貨單。這一趟就白跑了。資料一多，會拖慢速度。

（下一步）加上 fetch 等於 FetchType.LAZY 之後，資深倉管會先不拿。等程式真的用到 getRestock() 的時候，才去倉庫拿。

（下一步）所以習慣是：@ManyToOne 都加上這個設定。LAZY 是懶惰的意思，不到必要的時候不動。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 一對多：@OneToMany

<!--
現在可以從進貨明細找到進貨單。接下來讓進貨單也能找到它的進貨明細。
-->

---

# 進貨單：我有哪些進貨明細

回到 `Restock`，加一個清單：

<CodeSteps>

```java {7|8|all}
public class Restock {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    private String supplierName;

    @OneToMany(mappedBy = "restock")
    private List<RestockItem> items = new ArrayList<>();
}
```

- `@OneToMany`：一張進貨單，對到很多筆進貨明細。`mappedBy` 下一頁說明
- 型別是 `List`，而且先給一個空的清單，之後才能直接往裡面加
- 資料表**沒有**多任何欄位：關係早就記在進貨明細那一邊了

</CodeSteps>

<!--
回到 Restock，加一個清單。

（下一步）@OneToMany，站在進貨單的角度：One 是我，Many 是對方。括號裡的 mappedBy 下一頁說明。

（下一步）因為對方有很多筆，所以型別是 List。後面先 new 一個空的 ArrayList。這樣新的進貨單一開始就有一個空清單，之後才能直接往裡面加東西，不會遇到 null。

（下一步）很重要的一點：加了這個清單，restock 資料表沒有多任何欄位。因為兩本簿子的關係，早就記在進貨明細那一邊的外鍵了。這個清單只是讓我們在 Java 裡，可以從進貨單走到進貨明細。
-->

---

# mappedBy：關係記在對方那裡

```java
// Restock
@OneToMany(mappedBy = "restock")
private List<RestockItem> items = new ArrayList<>();

// RestockItem
@ManyToOne(fetch = FetchType.LAZY)
@JoinColumn(name = "restock_id")
private Restock restock;
```

<v-clicks>

- `mappedBy = "restock"` 的意思：這個關係，請看對方類別裡**叫做 `restock` 的那個變數**
- 引號裡寫的是對方的**變數名稱**，不是類別名稱，也不是欄位名稱
- 有 `@JoinColumn` 的那一邊負責記錄關係；有 `mappedBy` 的這一邊只是「看得到」

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700 text-left">
⚠️ 如果忘了寫 <code>mappedBy</code>，資深倉管會以為這是另一個新的關係，自己多建一張對照用的資料表。
</div>

</v-click>

<!--
把兩邊放在一起看。

（下一步）mappedBy 等於 restock 的意思是：這個關係，請看對方類別裡，叫做 restock 的那個變數。那邊已經寫清楚了。

（下一步）引號裡寫的是對方的變數名稱。不是類別名稱，也不是資料表的欄位名稱。打錯的話，啟動會失敗。

（下一步）所以兩邊的角色不一樣。有 @JoinColumn 的那一邊，負責記錄關係。有 mappedBy 的這一邊，只是看得到。

（下一步）如果忘了寫 mappedBy，資深倉管會以為這是另一個新的關係，自己多建一張對照用的資料表。看到資料庫裡出現奇怪的資料表，通常就是這個原因。
-->

---

# 一起存：cascade

希望「存進貨單的時候，裡面的進貨明細也一起存」：

```java {1}
@OneToMany(mappedBy = "restock", cascade = CascadeType.ALL)
private List<RestockItem> items = new ArrayList<>();
```

<CodeSteps>

```java {3-5|6}
// RestockDao
public Restock create(Restock restock) {
    for (RestockItem item : restock.getItems()) {
        item.setRestock(restock);
    }
    return restockRepository.save(restock);
}
```

- 每一筆進貨明細，都要告訴它「你屬於這一張」
- 只存進貨單。因為有 `cascade`，資深倉管會把清單裡的進貨明細也一起存

</CodeSteps>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 <b>cascade</b> 是「連帶」的意思：對進貨單做的動作（新增、修改、刪除），連帶套用到它底下的進貨明細。
</div>

</v-click>

<!--
現在有一個很實用的需求。前端一次送來一張進貨單，裡面帶著好幾個品項。希望存進貨單的時候，裡面的進貨明細也一起存。

在 @OneToMany 加上 cascade 等於 CascadeType.ALL。

然後看 RestockDao 的 create 方法。

（下一步）先用 for 迴圈，把清單裡每一筆進貨明細拿出來，告訴它：你屬於這一張進貨單。這一步不能省，原因下一頁說明。

（下一步）接著只存進貨單。因為有 cascade，資深倉管會把清單裡的進貨明細也一起存。而且順序他會安排好：先存進貨單拿到編號，再存進貨明細、填上外鍵。

（下一步）cascade 是連帶的意思。對進貨單做的動作，新增、修改、刪除，都連帶套用到它底下的進貨明細。所以刪除一張進貨單的時候，底下的進貨明細也會一起刪掉。
-->

---

# 用 Postman 試試看

`POST /restocks`，Body：

```json
{
  "supplierName": "綠野牧場",
  "items": [
    { "itemName": "全脂牛奶", "quantity": 24 },
    { "itemName": "燕麥奶", "quantity": 12 }
  ]
}
```

<v-clicks>

- `restock` 資料表多一列：1、綠野牧場
- `restock_item` 資料表多兩列，`restock_id` 都是 1
- 我們只呼叫了一次 `save()`

</v-clicks>

<!--
把櫃台和店長接好之後，用 Postman 試試看。POST /restocks，Body 是一個 JSON。裡面除了 supplierName，還有一個 items，用中括號包著兩筆進貨明細。中括號是第十五章學過的寫法，代表「好幾個」，對應到 Java 的 List。

（下一步）送出之後，restock 資料表多一列：1 號，綠野牧場。

（下一步）restock_item 資料表多兩列，restock_id 都是 1。

（下一步）我們只呼叫了一次 save。三筆資料、兩張資料表，都是資深倉管幫我們存的。
-->

---

# 陷阱一：兩邊都要顧到

```java
for (RestockItem item : restock.getItems()) {
    item.setRestock(restock);
}
```

<v-clicks>

- 前端送來的 JSON 裡，進貨明細是放在進貨單的清單裡，但是每一筆**自己並不知道**它屬於誰
- 資深倉管填外鍵的時候，看的是**進貨明細那一邊**的 `restock`（有 `@JoinColumn` 的那一邊）
- 沒有 `setRestock()` → `restock_id` 會是空的，這筆明細變成「沒有主人」

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 口訣：把東西放進清單之後，也要回頭告訴它「你的主人是誰」。<b>兩邊都要設定</b>。
</div>

</v-click>

<!--
剛才那個 for 迴圈，為什麼不能省？

（下一步）前端送來的 JSON 裡，進貨明細是放在進貨單的清單裡。但是每一筆進貨明細，自己並不知道它屬於誰。它的 restock 是 null。

（下一步）而資深倉管填外鍵的時候，看的是進貨明細那一邊的 restock。也就是有 @JoinColumn 的那一邊。上一頁說過，那一邊才負責記錄關係。

（下一步）所以沒有 setRestock 的話，restock_id 會是空的。這筆明細存進去了，但是沒有主人，之後也查不到它是誰的。

（下一步）口訣是：把東西放進清單之後，也要回頭告訴它，你的主人是誰。兩邊都要設定。這是使用關聯最常見的錯誤。
-->

---

# 從清單拿掉，就刪除：orphanRemoval

```java {1}
@OneToMany(mappedBy = "restock", cascade = CascadeType.ALL, orphanRemoval = true)
private List<RestockItem> items = new ArrayList<>();
```

```java {4|5}
// RestockDao
public void removeItem(Integer restockId, int index) {
    Restock restock = restockRepository.findById(restockId).orElse(null);
    restock.getItems().remove(index);
    restockRepository.save(restock);
}
```

<v-clicks>

- 從清單拿掉一筆，再存進貨單 → 資深倉管會把那一筆從資料庫**刪除**
- 沒有 `orphanRemoval` 的話：那一筆還留在資料庫裡

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 orphan 是「孤兒」的意思：失去主人的資料。<code>orphanRemoval = true</code> 就是「孤兒自動清掉」。
</div>

</v-click>

<!--
再加一個設定：orphanRemoval 等於 true。

看 removeItem 這個方法。

（下一步）找出進貨單之後，從清單裡把第 index 筆拿掉。index 從 0 開始。

（下一步）然後存進貨單。

（下一步）有了 orphanRemoval，資深倉管發現清單裡少了一筆，就會把那一筆從資料庫刪除。我們沒有呼叫任何 delete。

（下一步）如果沒有這個設定，那一筆還會留在資料庫裡。

（下一步）orphan 是孤兒的意思，指的是失去主人的資料。orphanRemoval 等於 true，就是孤兒自動清掉。

這兩個設定常常一起出現。意思是：進貨明細完全跟著進貨單走。進貨單在，它就在；從進貨單拿掉，它就消失。
-->

---

# 想一想

<Poll question="進貨單設定了 cascade = CascadeType.ALL。刪除 1 號進貨單的時候，它底下的進貨明細會怎麼樣？" options="留在資料庫，但是 restock_id 變成空的|一起被刪除|刪除失敗，程式出錯|自動搬到 2 號進貨單" answer="2" />

<!--
來想一題。

進貨單設定了 cascade 等於 CascadeType.ALL。刪除 1 號進貨單的時候，它底下的進貨明細會怎麼樣？

（等大家作答）

（下一步）答案是：一起被刪除。

ALL 包含了刪除。對進貨單做的動作，連帶套用到進貨明細。這在進貨單和進貨明細的關係裡是合理的。但是請小心使用：不是所有的關係都適合這樣。例如「供應商」和「原物料」，不再跟某一家供應商叫貨，並不應該把倉庫裡的原物料也刪掉。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 4
# 陷阱二：回傳 JSON 的時候

<!--
關聯還有一個一定會遇到的陷阱，發生在把資料回傳給前端的時候。
-->

---

# 你看我、我看你，停不下來

`GET /restocks/1`，回傳進貨單。Spring 要把它轉成 JSON：

<v-clicks>

1. 進貨單裡有 `items`，所以要轉每一筆進貨明細
2. 進貨明細裡有 `restock`，所以要轉它的進貨單
3. 進貨單裡有 `items`，所以要轉每一筆進貨明細
4. ……

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700 text-left">
⚠️ 兩邊互相指著對方，轉 JSON 的時候會<b>繞圈圈停不下來</b>。結果是一個錯誤，或是一份長到看不完的 JSON。
</div>

</v-click>

<!--
寫一個查詢的 API，GET /restocks/1，直接回傳進貨單。第十六章學過，Spring 會把物件轉成 JSON。

（下一步）進貨單裡有 items，所以要轉每一筆進貨明細。

（下一步）進貨明細裡有 restock，所以要轉它的進貨單。

（下一步）進貨單裡又有 items，所以又要轉每一筆進貨明細。

（下一步）就這樣一直下去。

（下一步）兩邊互相指著對方，轉 JSON 的時候會繞圈圈停不下來。結果是一個錯誤，或是一份長到看不完的 JSON。
-->

---

# 解法：其中一邊不要轉

```java {1}
@JsonIgnore
@ManyToOne(fetch = FetchType.LAZY)
@JoinColumn(name = "restock_id")
private Restock restock;
```

<v-clicks>

- `@JsonIgnore`：轉成 JSON 的時候，**跳過**這個變數
- 加在進貨明細的 `restock` 上：圈圈就斷開了
- 回傳的進貨單裡有進貨明細；進貨明細裡不會再出現進貨單

</v-clicks>

<v-click>

```json
{ "id": 1,
  "items": [ { "id": 1, "quantity": 24, "itemName": "全脂牛奶" }, { "id": 2, "quantity": 12, "itemName": "燕麥奶" } ],
  "supplierName": "綠野牧場" }
```

</v-click>

<!--
解法是：讓其中一邊不要轉。

在進貨明細的 restock 上面，加一個 @JsonIgnore。

（下一步）@JsonIgnore 的意思是：轉成 JSON 的時候，跳過這個變數。Ignore 是忽略的意思。

（下一步）加在進貨明細的 restock 上，圈圈就斷開了。

（下一步）回傳的進貨單裡有進貨明細。進貨明細裡不會再出現進貨單。

（下一步）結果像這樣。很乾淨。

這個註解不影響資料庫，只影響轉 JSON 這件事。它也常用在不想回傳給前端的欄位，例如密碼。之後在架構的單元，我們會學到另一個更正式的做法：不要直接回傳 Entity，另外準備一個專門回傳用的類別。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 5
# 多對多：@ManyToMany

<!--
最後一種關係。
-->

---

# 進貨單和標籤

<LinkTables mode="many" />

<!--
後場會在進貨單上貼標籤：冷藏、急件。一張進貨單可以有很多個標籤。一個標籤，也可以貼在很多張進貨單上。兩邊都是「多」。

（下一步）這時候，編號要寫在哪一邊？如果在標籤這邊加一格「進貨單編號」，冷藏要寫幾號？綠野牧場 和甜蜜糖漿行都有冷藏。一格只能寫一個編號。寫在進貨單那一邊，也是一樣的問題。

（下一步）所以要多準備一張對照表。它只有兩個欄位：進貨單編號、標籤編號。每一列記一組配對。

（下一步）綠野牧場 的進貨單是 1 號。看對照表裡 1 號的那兩列：標籤 1 和標籤 2。所以綠野牧場有冷藏和急件。

這種關係叫做多對多。
-->

---

# 對照到程式

<LinkTables mode="many" terms />

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 中間的對照表<b>不用寫成一個類別</b>。只要用 <code>@JoinTable</code> 告訴資深倉管它的名字和兩個欄位，資料表的建立和裡面的資料，資深倉管都會處理。
</div>

</v-click>

<!--
換成程式的名字。標籤的類別叫 Tag。

（下一步）編號寫在哪一邊都不對，這一步和剛才一樣。

（下一步）中間的對照表，用 @JoinTable 來設定。兩邊的關係，註解是 @ManyToMany。

（下一步）綠野牧場 的兩個標籤，一樣是看對照表裡 1 號的那兩列。

（下一步）中間的對照表，不用寫成一個類別。只要用 @JoinTable 告訴資深倉管它的名字和兩個欄位。資料表的建立和裡面的資料，資深倉管都會處理。
-->

---

# 多對多的寫法

```java
@Getter @Setter @Entity
public class Tag {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    private String name;
}
```

<CodeSteps>

```java {2|3|4|5|6}
// Restock 再加一個清單
@ManyToMany
@JoinTable(name = "restock_tag",
        joinColumns = @JoinColumn(name = "restock_id"),
        inverseJoinColumns = @JoinColumn(name = "tag_id"))
private List<Tag> tags = new ArrayList<>();
```

- `@ManyToMany`：多對多
- `name`：對照表的名稱
- `joinColumns`：對照表裡，指向「我自己」（進貨單）的欄位
- `inverseJoinColumns`：對照表裡，指向「對方」（標籤）的欄位
- 一樣是 `List`，一樣先給空的清單

</CodeSteps>

<!--
標籤 Tag 是一個很單純的 Entity，只有編號和名稱。為了省空間，註解寫在同一行。它也要有自己的 TagRepository。

然後在 Restock 再加一個清單。

（下一步）@ManyToMany，多對多。

（下一步）@JoinTable 的 name，是對照表的名稱。

（下一步）joinColumns，是對照表裡指向我自己的欄位。我自己是進貨單，所以叫 restock_id。

（下一步）inverseJoinColumns，是對照表裡指向對方的欄位。對方是標籤，所以叫 tag_id。inverse 是「另一邊」的意思。

（下一步）變數一樣是 List，一樣先給一個空的清單。

這裡沒有加 cascade。因為標籤是獨立存在的東西。刪掉一張進貨單，不應該把「冷藏」這個標籤也刪掉。
-->

---

# 幫進貨單加一個標籤

<CodeSteps>

```java {3-4|5|6}
// RestockDao
public Restock addTag(Integer restockId, Integer tagId) {
    Restock restock = restockRepository.findById(restockId).orElse(null);
    Tag tag = tagRepository.findById(tagId).orElse(null);
    restock.getTags().add(tag);
    return restockRepository.save(restock);
}
```

- 把進貨單和標籤各自找出來
- 把標籤加進進貨單的清單
- 存進貨單。資深倉管會在對照表新增一列

</CodeSteps>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
🔍 到 Workbench 看 <code>restock_tag</code>：多了一列 <code>1, 1</code>。<code>tag</code> 資料表沒有變。想移除標籤，就從清單 <code>remove()</code> 再存檔，對照表的那一列會被刪掉。
</div>

</v-click>

<!--
幫進貨單加一個標籤。

（下一步）先把進貨單和標籤各自找出來。

（下一步）把標籤加進進貨單的 tags 清單。

（下一步）存進貨單。資深倉管會在對照表新增一列。

（下一步）到 Workbench 看 restock_tag 這張對照表，多了一列 1 和 1。tag 資料表本身沒有變。想移除標籤的話，就從清單 remove 再存檔，對照表的那一列會被刪掉。

我們從頭到尾沒有直接碰對照表。只是在 Java 裡操作清單。
-->

---

# 補充：兩個小工具

<v-clicks>

- **`@OrderBy("quantity DESC")`**：加在清單上，拿出來的時候照指定的變數排序

```java
@OneToMany(mappedBy = "restock", cascade = CascadeType.ALL, orphanRemoval = true)
@OrderBy("quantity DESC")
private List<RestockItem> items = new ArrayList<>();
```

- **用外鍵查詢**：方法名稱可以「走進」關聯的物件

```java
List<RestockItem> findByRestockId(Integer restockId);
```

</v-clicks>

<!--
補充兩個小工具。

（下一步）第一個，@OrderBy。加在清單上，拿出來的時候會照指定的變數排序。這裡是照數量從多到少。DESC 是第二十八章學過的，從大到小。

（下一步）第二個，用外鍵查詢。第二十七章學過用方法名稱查詢。方法名稱可以走進關聯的物件：findByRestockId，意思是用 restock 裡面的 id 來查。這樣就能查出某一張進貨單的所有進貨明細。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# 動手練習

<!--
換大家動手。
-->

---

# 練習 1：交班本和交代事項

每位店員有一本交班本，店長會在上面寫很多則交代事項。請完成：

<v-clicks>

1. `HandoverBook`（交班本）：`id`、`staffName`
2. `Note`（交代事項）：`id`、`content`，並且知道自己屬於哪一本交班本
3. 存交班本的時候，裡面的交代事項一起存；從清單拿掉的交代事項自動刪除
4. `POST /handover-books` 一次新增一本交班本和兩則交代事項；`GET /handover-books/{id}` 查詢

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 提示：外鍵在哪一邊？<code>mappedBy</code> 寫在哪一邊？查詢的時候會不會繞圈圈？
</div>

</v-click>

<!--
練習一。每位店員有一本交班本，店長會在上面寫很多則交代事項。

（下一步）第一，HandoverBook，交班本。有 id 和 staffName。

（下一步）第二，Note，交代事項。有 id 和 content，並且知道自己屬於哪一本交班本。

（下一步）第三，存交班本的時候，裡面的交代事項一起存。從清單拿掉的交代事項自動刪除。

（下一步）第四，寫兩個 API。POST /handover-books，一次新增一本交班本和兩則交代事項。GET /handover-books/{id}，查詢。

（下一步）提示是三個問題。外鍵在哪一邊？mappedBy 寫在哪一邊？查詢的時候會不會繞圈圈？

請先暫停，自己試試看。
-->

---

# 練習 1：參考答案

```java
@Getter @Setter @Entity
public class HandoverBook {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    private String staffName;

    @OneToMany(mappedBy = "handoverBook", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Note> notes = new ArrayList<>();
}

@Getter @Setter @Entity
public class Note {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    private String content;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "handover_book_id")
    private HandoverBook handoverBook;
}
```

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 新增的時候別忘了那個 for 迴圈：<code>note.setHandoverBook(handoverBook)</code>。
</div>

</v-click>

<!--
參考答案。

HandoverBook 是「一」的那一邊。用 @OneToMany，mappedBy 寫對方的變數名稱 handoverBook。加上 cascade 和 orphanRemoval。

Note 是「多」的那一邊，外鍵在這裡。用 @ManyToOne 和 @JoinColumn，欄位名稱 handover_book_id。加上 @JsonIgnore，避免查詢的時候繞圈圈。

（下一步）新增的時候別忘了那個 for 迴圈。每一則交代事項都要 setHandoverBook，不然外鍵會是空的。其他的寫法和進貨單完全一樣。
-->

---

# 練習 2：移除標籤

請幫進貨單加一個「移除標籤」的功能：

<v-clicks>

1. `DELETE /restocks/{id}/tags/{tagId}`
2. 把這個標籤從進貨單的清單拿掉，再存檔
3. 測試：對照表 `restock_tag` 少了一列；`tag` 資料表**沒有**變

</v-clicks>

<v-click>

```java
// RestockDao
public Restock removeTag(Integer restockId, Integer tagId) {
    Restock restock = restockRepository.findById(restockId).orElse(null);
    Tag tag = tagRepository.findById(tagId).orElse(null);
    restock.getTags().remove(tag);
    return restockRepository.save(restock);
}
```

</v-click>

<!--
練習二。請幫進貨單加一個移除標籤的功能。

（下一步）第一，DELETE /restocks/{id}/tags/{tagId}。

（下一步）第二，把這個標籤從進貨單的清單拿掉，再存檔。

（下一步）第三，測試。對照表應該少了一列。tag 資料表沒有變，冷藏這個標籤還在。

請先暫停，自己試試看。

（下一步）參考答案。寫法和加標籤幾乎一樣，只是把 add 換成 remove。被刪掉的是「1 號進貨單貼了冷藏」這個配對，不是冷藏本身。
-->

---

# 複習：後場對照表

<Pairs left="咖啡店後場" right="程式" rows="card,多出來的一格編號=code,外鍵 @JoinColumn|form,每一筆屬於一張=code,@ManyToOne（外鍵在這一邊）|book,一張有很多筆=code,@OneToMany(mappedBy = …)|ok,存一張，裡面的一起存=code,cascade = CascadeType.ALL|no,從清單拿掉就刪除=code,orphanRemoval = true|doc,兩邊都是多：加一張對照表=code,@ManyToMany + @JoinTable" />

<!--
我們用一張圖複習今天的內容。

（下一步）多出來的一格編號，是外鍵，用 @JoinColumn 設定。

（下一步）每一筆屬於一張，是 @ManyToOne。外鍵在這一邊。

（下一步）一張有很多筆，是 @OneToMany，要寫 mappedBy。

（下一步）存一張，裡面的一起存，是 cascade。

（下一步）從清單拿掉就刪除，是 orphanRemoval。

（下一步）兩邊都是多，加一張對照表，是 @ManyToMany 加 @JoinTable。
-->

---

# 章節總結

<v-clicks>

- **外鍵**在「多」的那一邊；Java 裡放的是**物件**，不是編號
- **`@ManyToOne`** + `@JoinColumn`：負責記錄關係；習慣加 `fetch = FetchType.LAZY`
- **`@OneToMany(mappedBy = …)`**：用 `List`，資料表不會多欄位
- **`cascade`**、**`orphanRemoval`**：子資料跟著主人一起存、一起刪
- **兩個陷阱**：兩邊都要設定；回傳 JSON 會繞圈圈，用 `@JsonIgnore` 斷開
- **`@ManyToMany`** + `@JoinTable`：中間多一張對照表，不用寫成類別

</v-clicks>

<v-click>

JPA 到這裡告一段落。下一章認識第三位幫手：MyBatis。

</v-click>

<!--
最後整理今天的重點。

（依序按下一步）外鍵在「多」的那一邊，Java 裡放的是物件，不是編號。@ManyToOne 加 @JoinColumn 負責記錄關係，習慣加上 LAZY。@OneToMany 要寫 mappedBy，用 List，資料表不會多欄位。cascade 和 orphanRemoval 讓子資料跟著主人一起存、一起刪。兩個陷阱：兩邊都要設定，以及回傳 JSON 會繞圈圈。多對多用 @ManyToMany 加 @JoinTable，中間多一張對照表。

（最後一步）JPA 到這裡告一段落。下一章認識第三位幫手：MyBatis。
-->

---
layout: end
---

# Q & A

有任何問題嗎？

<!--
今天的內容到這邊。

今天的註解比較多。記得一個原則：先想清楚「誰是一、誰是多」，外鍵在多的那一邊，其他的就順了。

有任何問題歡迎提出來。
-->

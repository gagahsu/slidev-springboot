---
theme: penguin
class: text-center
highlighter: shiki
lineNumbers: true
drawings:
  persist: false

fonts:
  provider: none
title: 集合框架 Collection Framework
routeAlias: ch26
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
  <p style="color: #5eada0; font-size: 1rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 1.2rem;">Java Programming Masterclass</p>
  <h1 style="color: #1a5c5c; font-size: 3.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">集合框架</h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「用正確的容器，裝下所需的每一筆資料」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
【開場白】
大家好，今天我們要學「集合框架」，這是 Java 的重頭戲。寫程式如果不會用集合框架，就像搬家只能用雙手抱東西，沒有紙箱可以裝。

【為什麼要學這個？】
我們之前學過陣列，但陣列有個大問題：大小一開始就要固定。你準備了一個裝 10 顆蘋果的箱子，結果朋友又送來 5 顆，箱子裝不下也不能變大。集合框架就是 Java 幫我們準備好的「彈性收納盒」，會自動長大，還附帶很多好用的功能。

【今天學完你會能做什麼】
學完之後，你就能用 List 把資料排成一排、用 Set 自動擋掉重複的東西（比如重複的帳號）、用 Map 像查字典一樣快速找到資料。這三個工具幾乎每天寫程式都會用到，是我們最基本的吃飯工具。
-->

---
layout: default
---

# Outline

- **集合框架概覽**
  - 什麼是集合框架、介面層次
  - Collection 介面常用方法、Iterator
- **List 介面**
  - ArrayList 的特性與常用方法
- **Set 介面**
  - HashSet 的特性與常用方法
- **Map 介面**
  - HashMap 的特性、常用方法與遍歷
- **選用指南與 Collections 工具類別**
- **實作練習**

<!--
【課程預覽】
這堂課分成四大部分：集合框架概覽、List、Set 和 Map，最後再看一個選用指南。

【學習建議】
不用現在就把每個方法都背起來，連我這個工作多年的工程師也沒有全背。我們只要先抓住大方向：
什麼情況用 List？什麼情況用 Set？什麼情況用 Map？
這個判斷力，比死記 API 更重要。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# 集合框架概覽

<!--
【章節開場】
第一部分，我們先用 10 分鐘認識集合框架的全貌，就像逛超市前先看一下店內地圖，知道哪裡買菜、哪裡買肉。
-->

---
layout: default
---

# 什麼是集合框架？

集合框架 (Collection Framework) 是 Java 提供的一組**標準資料結構**，讓你不必手刻就能儲存、管理與操作一群物件。

- **自動調整大小** — 無需像陣列一樣預先指定長度
- **豐富的操作方法** — 新增、刪除、搜尋、排序一應俱全
- **多種結構選擇** — 依需求選擇 List、Set 或 Map

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-sm text-left">
💡 <b>使用時機：</b> 當元素數量不確定、需要快速搜尋、或需要鍵值對應時，集合框架比原始陣列更有效率。
</div>

<!--
【情境切入】
想像我們要記錄一群朋友的名字，但一開始不知道會有幾個人。如果用陣列，就得先猜一個大小；猜小了裝不下，猜大了浪費空間。

【概念定義】
集合框架（Collection Framework）就是 Java 官方幫我們寫好的「各種收納盒」，不用自己從零開始鋸木頭釘箱子。

【生活化比喻】
這就像去 IKEA 買收納組，不需要自己設計抽屜，直接挑現成的用就好。Java 已經幫我們設計好 List（排隊用的盒子）、Set（防重複的盒子）、Map（貼標籤的盒子），直接選來用即可。

⚠️ 易錯點：
陣列跟集合不能互換。陣列是「硬殼箱」，大小固定就不能改；集合框架是「彈性布袋」，裝得越多，它就自動長越大。

💼 業界實務：
業界 99% 的時間都在用集合框架。如果在專案裡還在手刻動態陣列，同事可能會覺得這人是不是太閒了。
-->

---

# 集合框架的介面層次

<div class="flex justify-center mt-4">

```mermaid {scale: 0.65}
graph TD
    Iterable --> Collection
    Collection --> List
    Collection --> Set
    Collection --> Queue
    List --> ArrayList
    List --> LinkedList
    Set --> HashSet
    Set --> TreeSet
    HashSet --> LinkedHashSet
    Map --> HashMap
    Map --> TreeMap
```

</div>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-sm text-left">
💡 <code>Map</code> 不繼承 <code>Collection</code>，是獨立的介面體系，但同屬集合框架
</div>

<!--
【核心說明】
這張圖是集合框架的「家族樹」，看起來有點嚇人，但只要先記住幾個大長輩就好。

【逐步帶著看】
最頂端是 `Iterable`，代表「可以被一個一個數過一遍」；`Collection` 繼承它，是所有集合的共同祖先。`Collection` 往下分三條路：List（有序）、Set（唯一）、Queue（排隊）。今天我們會先聚焦在 List 和 Set，Map 則是隔壁棚的表哥，雖然沒有繼承 Collection，但大家還是把它當一家人。

💼 業界實務：
面試常會問「Map 有沒有繼承 Collection？」，答案是「沒有」，記住這一點就贏了一半的人。
-->

---

# 補充：JDK 21 的 SequencedCollection

Java 21 在 `Collection` 與 `List`／`Set` 之間，多插入了一層 `SequencedCollection` 介面。

```
Collection
  └─ SequencedCollection
        ├─ List           （ArrayList、LinkedList…）
        └─ SequencedSet
              ├─ LinkedHashSet
              └─ SortedSet → TreeSet
```

- **`List` 現在繼承 `SequencedCollection`** — 具備「有第一個、有最後一個」的順序概念
- **`HashSet` 不算** — 沒有固定順序，不是 SequencedSet；`LinkedHashSet`、`TreeSet` 才算

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-sm text-left">
💡 這一層介面統一了「有頭有尾」的操作方法，後面的 List 章節會看到實際的新方法
</div>

<!--
【回顧】
剛剛那張介面家族樹，是 Java 21 之前的樣子。Java 21 之後，Java 官方發現 List、Deque、LinkedHashSet 這些「有順序」的集合，其實都該共享一組「操作第一個、最後一個元素」的方法，卻各自長出不同的 API，語法很不統一。

【概念定義】
所以 Java 21 新增了 `SequencedCollection`（有序集合）介面，插在 `Collection` 跟 `List`／`Set` 中間，專門定義「有第一個、有最後一個」的集合該有哪些共同方法。

【生活化比喻】
這就像捷運月台的兩端：不管是哪一條線，「第一節車廂」跟「最後一節車廂」的操作方式現在都統一了，不用每條線各自記一套規則。

⚠️ 易錯點：
`HashSet` 沒有固定順序，所以它不算 SequencedSet；只有「有明確順序」的 `LinkedHashSet`、`TreeSet` 才繼承這個介面。
-->

---

# Collection 介面常用方法

| 方法名稱 | 說明 |
| --- | --- |
| `add(E e)` | 加入一個元素 |
| `remove(Object o)` | 移除指定元素 |
| `contains(Object o)` | 是否包含該元素 |
| `size()` | 回傳元素數量 |
| `isEmpty()` | 是否為空集合 |
| `clear()` | 清空所有元素 |
| `iterator()` | 取得迭代器，用於逐一遍歷 |

<!--
【概念定義】
這張表是所有 Collection 家族成員（List、Set）都會的「基本功」。

【生活化比喻】
這就像所有收納盒都有的功能：放進去（`add`）、拿出來（`remove`）、數一數裡面有幾個（`size`）。不管是哪種盒子，這些基本動作都一樣。

⚠️ 易錯點：
`remove(Object o)` 移除的是「內容物」，不是「第幾個」。如果想刪掉「第三個」，那是 List 才有的小撇步，普通 Collection 不一定知道什麼是「第三個」。

💼 業界實務：
我們常用 `isEmpty()` 來檢查有沒有資料，而不寫 `size() == 0`。雖然結果一樣，但 `isEmpty()` 看起來更清楚，效能有時也會好一點點。
-->

---

# Collection 介面方法 — 範例

```java
import java.util.*;

List<String> fruits = new ArrayList<>();
fruits.add("蘋果");
fruits.add("橘子");
fruits.add("香蕉");

System.out.println(fruits.size());            // 3
System.out.println(fruits.contains("橘子"));  // true
fruits.remove("橘子");
System.out.println(fruits.size());            // 2
fruits.clear();
System.out.println(fruits.isEmpty());         // true
```

<!--
【帶讀導覽】
我們來看一個水果攤的小範例，把剛剛的方法全部用一次。

【逐步解說】
先 `new` 出一個 `ArrayList`，這是最受歡迎的收納盒；`add` 三次，肚子裡就有三個水果。`size()` 告訴我們現在有 3 筆資料；`remove("橘子")` 把橘子踢出去；最後 `clear()` 是大掃除，全部清空。

⚠️ 易錯點：
如果在 `remove` 裡寫一個不存在的東西（比如「榴槤」），程式不會報錯，只會回傳 `false`，假裝沒這回事。

【預期結果】
依序印出 `3`、`true`、`2`、`true`。
-->

---

# Iterator — 迭代器遍歷

`iterator()` 回傳一個 `Iterator` 物件，可逐一取出元素，並在遍歷中安全地移除：

| 方法 | 說明 |
| --- | --- |
| `hasNext()` | 是否還有下一個元素 |
| `next()` | 取出下一個元素並前進 |
| `remove()` | 移除 `next()` 最後回傳的元素 |

```java
List<String> fruits = new ArrayList<>(List.of("蘋果", "橘子", "香蕉"));
Iterator<String> it = fruits.iterator();
while (it.hasNext()) {
    System.out.println(it.next());
}
```

<!--
【情境切入】
如果我們想「一邊遍歷一邊刪除」集合裡的元素，直接用 `for-each` 邊跑邊刪會出問題——Java 會以為集合被偷改了，直接拋出 `ConcurrentModificationException`。

【概念定義】
`Iterator`（迭代器）就是遍歷集合的「保險寫法」。

【生活化比喻】
這就像在迴轉壽司店：`hasNext()` 是看輸送帶上還有沒有盤子，`next()` 是把盤子拿過來吃掉。

【實作範例】
上面的程式碼會依序印出「蘋果」「橘子」「香蕉」三行。

💼 業界實務：
現在我們大多用 `for-each` 或 Stream 來遍歷，但只要需要「邊走邊刪」，Iterator 依然是唯一的正確寫法。
-->

---
layout: default
---

# 練習 1：咖啡菜單的 Collection 操作
### 任務說明

建立 `List<String> coffees`，初始內容為轉角咖啡的咖啡類品項「美式咖啡、拿鐵、卡布奇諾、手沖單品」，完成以下操作：

1. 印出 `size()`
2. 用 `contains()` 檢查是否有「珍珠奶茶」
3. 卡布奇諾的奶泡機壞了，今天暫停供應：用 `Iterator` 遍歷整個清單，並移除「卡布奇諾」
4. 印出移除後的清單與 `isEmpty()` 的結果

<!--
【任務鋪陳】
這題把 Collection 介面的基本方法跟 Iterator 全部串在一起練習，是這一節的小測驗。

【引導思考】
重點在第 3 步：可以用 for-each 邊跑邊刪嗎？先試試看會發生什麼事，再改用 Iterator 解決。
-->

---
layout: default
---

# 練習 1：解題提示
### 提示說明

```java
List<String> coffees = new ArrayList<>(List.of("美式咖啡", "拿鐵", "卡布奇諾", "手沖單品"));
System.out.println(coffees.size());                 // 4
System.out.println(coffees.contains("珍珠奶茶"));    // false

Iterator<String> it = coffees.iterator();
while (it.hasNext()) {
    if (it.next().equals("卡布奇諾")) {
        it.remove();
    }
}
System.out.println(coffees);   // [美式咖啡, 拿鐵, 手沖單品]
System.out.println(coffees.isEmpty());
```

- 若改用 `for (String c : coffees) { if (c.equals("卡布奇諾")) coffees.remove(c); }`，會拋出 `ConcurrentModificationException`
- 邊遍歷邊刪除，務必使用 `Iterator.remove()`

<!--
【帶讀解法】
先用 `new ArrayList<>(List.of(...))` 建立一個可修改的清單——這一步別漏掉，否則之後的 `remove` 會直接出錯。

【重點提醒】
真正的關鍵是 `it.remove()`：它移除的是「上一次 `next()` 拿到的元素」，這是唯一安全的邊走邊刪寫法，記起來下次就不會踩到 `ConcurrentModificationException` 這個坑。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# List 介面

<!--
【章節開場】
第二部分，來聊聊最常用的 `List`。它就像排隊，有順序、有號碼，而且大家都能重複排。
-->

---
layout: default
---

# List 介面特性

`List` 是**有序**且**允許重複**元素的集合，支援透過索引 (index) 存取。

```java
List<String> list = new ArrayList<>();
list.add("A");
list.add("B");
list.add("A"); // 允許重複

System.out.println(list.get(0)); // "A"
System.out.println(list.size()); // 3
```

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-sm text-left">
💡 索引從 <code>0</code> 開始，和陣列相同。宣告時通常用介面型態 <code>List</code>，實作類別用 <code>new ArrayList<>()</code>。
</div>

<!--
【概念定義】
`List` 的兩個關鍵字是「有序」跟「可重複」。

【生活化比喻】
List 就像排隊買演唱會門票：誰先來誰站前面（有序），而且同一個人可以排兩次隊（允許重複）。

⚠️ 易錯點：
索引（index）從 0 開始。如果清單裡有 3 個元素，最大索引是 2；如果存取 `get(3)`，Java 會拋出 `IndexOutOfBoundsException`，翻成人話就是「沒這格，別亂摸」。

💼 業界實務：
宣告時用 `List`（介面），實例化用 `ArrayList`（實作類別），這叫「向上轉型」，讓程式更有彈性，之後要換別的實作也比較方便。
-->

---

# List 常用方法

| 方法名稱 | 說明 |
| --- | --- |
| `get(int index)` | 取得指定索引的元素 |
| `set(int index, E e)` | 替換指定位置的元素，回傳舊元素 |
| `add(int index, E e)` | 在指定位置插入元素 |
| `remove(int index)` | 移除指定位置的元素 |
| `indexOf(Object o)` | 首次出現的索引（找不到回傳 -1） |
| `subList(int from, int to)` | 取得子串列，範圍 [from, to-1] |

<!--
【核心說明】
List 讓我們像操作陣列一樣，用索引指定位置。

【生活化比喻】
`set(1, "B")` 就像把排在第二個的人趕走，換成 B 站進去；`add(1, "C")` 則是讓 C 插隊到第二個位置，後面所有人都得往後退一步。

⚠️ 易錯點：
`subList(0, 2)` 的範圍是「包含頭、不包含尾」，所以拿到的是索引 0 和 1 的元素，這是 Java 的老傳統。

💼 業界實務：
`indexOf` 常用來確認某個東西在不在、在哪裡，回傳 -1 就代表「查無此人」。
-->

---

# List 常用方法 — 範例

```java
List<String> heroes = new ArrayList<>();
heroes.add("炭治郎");
heroes.add("禰豆子");
heroes.add("善逸");

heroes.set(1, "伊之助");         // 替換索引 1
heroes.add(0, "煉獄");           // 在開頭插入
System.out.println(heroes.get(0));       // "煉獄"
System.out.println(heroes.indexOf("善逸")); // 3
List<String> sub = heroes.subList(0, 2);
System.out.println(sub);         // [煉獄, 炭治郎]
```

<!--
【帶讀導覽】
我們來看看這段鬼殺隊排隊邏輯。

【逐步解說】
一開始是炭治郎、禰豆子、善逸三人；`set(1, "伊之助")` 把禰豆子（索引 1）換成伊之助；`add(0, "煉獄")` 讓煉獄空降到第一位，其他人全部後移，善逸因此被擠到索引 3。

【生活化比喻】
這就像捷運排隊：有人插隊（`add`），後面的人就要往後退；有人被帶走（`remove`），後面的人就往前補。

⚠️ 易錯點：
`subList` 出來的不是全新的 List，而是原 List 的「分身」——改了 `sub`，原來的 `heroes` 也會跟著變。想要獨立一份，記得用 `new ArrayList<>(sub)`。
-->

---

# List 新方法：SequencedCollection API

JDK 21 起，`List` 直接繼承 `SequencedCollection`，多了這些「頭尾操作」方法：

| 方法名稱 | 說明 |
| --- | --- |
| `addFirst(E e)` | 加到最前面 |
| `addLast(E e)` | 加到最後面 |
| `getFirst()` | 取得第一個元素 |
| `getLast()` | 取得最後一個元素 |
| `removeFirst()` | 移除並回傳第一個元素 |
| `removeLast()` | 移除並回傳最後一個元素 |
| `reversed()` | 回傳反轉順序的視圖 |

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-sm text-left">
💡 以前只有 <code>LinkedList</code>（Deque）才有頭尾操作，現在 <code>ArrayList</code> 也能直接呼叫，但頭尾操作牽涉搬移陣列，效能是 O(n)，不像 LinkedList 是 O(1)
</div>

<!--
【回顧】
前面幾頁我們都是用 get/set/add(index, e) 這種「指定索引」的方式操作 List。

【核心說明】
JDK 21 之後，List 因為繼承了 SequencedCollection，多了一組「不用算索引」的頭尾操作方法，直接說「加到最前面」「加到最後面」就好，不用再自己算 0 或 size()-1。

【生活化比喻】
這就像排隊隊伍多了「插隊到最前面」跟「排到最後面」的快捷按鈕，不用再自己數是第幾個位置。

⚠️ 易錯點：
ArrayList 底層是陣列，addFirst 這種「加到最前面」還是得把整包資料往後搬一格，效能是 O(n)；如果常常要頭尾操作，還是 LinkedList 比較合適，這部分進階自學內容會再深入比較。

💼 業界實務：
面試常考「List 現在有沒有 addFirst？」，JDK 21 之後答案是「有，透過 SequencedCollection 繼承而來」。
-->

---

# List 新方法 — 範例

```java
List<String> queue = new ArrayList<>(List.of("B", "C"));

queue.addFirst("A");
queue.addLast("D");
System.out.println(queue);            // [A, B, C, D]

System.out.println(queue.getFirst()); // "A"
System.out.println(queue.reversed()); // [D, C, B, A]
```

<!--
【帶讀導覽】
我們用一個排隊佇列來看這幾個新方法怎麼用。

【逐步解說】
一開始隊伍是 B、C；`addFirst("A")` 讓 A 插到最前面；`addLast("D")` 讓 D 排到最後面；`getFirst()` 直接拿到目前排最前面的人；`reversed()` 給我們一個「反過來看」的視圖，原始的 queue 本身順序不變。

【預期結果】
依序印出 `[A, B, C, D]`、`"A"`、`[D, C, B, A]`。
-->

---
layout: default
---

# 練習 2：管理甜點櫃
### 任務說明

請宣告一個 `ArrayList<String>`，儲存轉角咖啡甜點櫃今天的品項：
「原味司康、巴斯克乳酪、季節水果塔、提拉米蘇、檸檬塔」

完成以下操作：
1. 在「季節水果塔」前面插入「布朗尼」
2. 將「巴斯克乳酪」替換為「抹茶生乳捲」
3. 移除最後一個品項（檸檬塔賣完了）
4. 用 `Collections.sort()` 依字典順序排序後印出

<!--
【任務鋪陳】
這題是在考我們對索引（index）的掌握，把 `add`、`set`、`remove` 跟 `Collections.sort` 串在一起。

【引導思考】
1. 加布朗尼前，先算一下季節水果塔原本在第幾格。
2. 刪除最後一個，記得用 `size() - 1`，這是最安全的寫法。
3. 如果索引算錯，甜點櫃可能出現「提拉米蘇消失了」這種靈異事件，務必小心。
-->

---
layout: default
---

# 練習 2：解題提示
### 提示說明

1. 季節水果塔在索引 2，使用 `list.add(2, "布朗尼")` 插入
2. 巴斯克乳酪在索引 1，使用 `list.set(1, "抹茶生乳捲")` 替換
3. `list.remove(list.size() - 1)` 移除最後一個元素
4. `Collections.sort(list)` 排序

```java
List<String> d = new ArrayList<>(
    List.of("原味司康","巴斯克乳酪","季節水果塔","提拉米蘇","檸檬塔"));
d.add(2, "布朗尼");
d.set(1, "抹茶生乳捲");
d.remove(d.size() - 1);
Collections.sort(d);
System.out.println(d);
```

<!--
【帶讀解法】
注意那個 `List.of`：如果直接拿 `List.of` 的結果去 `add`，程式會直接出錯。一定要用 `new ArrayList<>(...)` 把資料搬進一個「可以動」的盒子裡，這是初學者最常犯的錯，要特別小心。

【重點提醒】
四個步驟依序執行：插入、替換、移除、排序，每一步都會改動清單，最後印出的結果才會是排序後的樣子。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Set 介面

<!--
【章節開場】
第三部分，介紹 `Set`。它的口號只有一個：**我拒絕重複**。
-->

---
layout: default
---

# Set 介面特性

`Set` 是**不允許重複**元素的集合，加入重複元素時會被自動忽略。

```java
Set<String> names = new HashSet<>();
names.add("禰豆子");
names.add("炭治郎");
names.add("禰豆子"); // 重複，被忽略

System.out.println(names.size());             // 2
System.out.println(names.contains("炭治郎")); // true
```

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-sm text-left">
💡 <code>Set</code> 沒有 <code>get(index)</code> 方法，通常用 for-each 或 Iterator 遍歷
</div>

<!--
【情境切入】
想像我們要記錄報名活動的人名，但同一個人可能不小心填了兩次表單。如果用 List，名單裡會有重複的名字；這時候就需要一個「自動防重複」的盒子。

【概念定義】
`Set` 就是「不允許重複」的集合，這就是它存在的意義。

【生活化比喻】
這就像簽到表：一個人只能簽名一次，第二次跑來簽名，名字不會被重複記錄。

⚠️ 易錯點：
`Set` 是「無序」的——放進去的順序是 A、B、C，拿出來可能是 C、A、B。如果追求順序，`Set` 會讓人失望，而且它沒有 `get(0)` 這種東西，因為它根本不知道誰是第一個。

💼 業界實務：
`Set` 最好用的地方就是「去重」。如果有一萬筆使用者 ID，想知道裡面有幾個不重複的人，丟進 `HashSet` 就對了。
-->

---

# Set 常用方法

| 方法名稱 | 說明 |
| --- | --- |
| `add(E e)` | 加入元素；若元素已存在則不變，回傳 `false` |
| `remove(Object o)` | 移除指定元素，回傳是否成功移除 |
| `contains(Object o)` | 是否包含指定元素 |
| `size()` / `isEmpty()` | 元素數量 / 是否為空 |
| `clear()` | 清空所有元素 |

```java
Set<String> names = new HashSet<>();
System.out.println(names.add("炭治郎")); // true，新增成功
System.out.println(names.add("炭治郎")); // false，已存在
System.out.println(names.contains("炭治郎")); // true
System.out.println(names.remove("炭治郎"));   // true
System.out.println(names.isEmpty());          // true
```

<!--
【核心說明】
`Set` 的方法跟 `List` 很像，但因為沒有索引，多了一些「靠值本身判斷」的方法。

【生活化比喻】
`add` 回傳的 `true`/`false` 就像簽到表上的小提示：簽成功會給一個讚（`true`），如果名字已經在表上了，就搖搖頭（`false`），但不會報錯。

⚠️ 易錯點：
`add` 回傳 `boolean`，很多人以為它跟 `List` 的 `add` 一樣永遠回傳 `true` 而忽略回傳值。但在 `Set` 裡，這個回傳值正是判斷「剛剛加入的是不是新元素」的關鍵。

💼 業界實務：
`contains` 在 `HashSet` 是 O(1)，比 `List.contains` 的 O(n) 快非常多，這是兩者效能上最大的差異之一。
-->

---
layout: default
---

# 練習 3：清點訂位客人
### 任務說明

轉角咖啡這週的訂位紀錄裡，有些客人訂了不只一次。給定 `String[] guests = {"王小明","林美玲","王小明","陳大文","林美玲","王小明"}`：

1. 將其放入 `HashSet<String> uniqueGuests`
2. 印出 `uniqueGuests.size()`，確認重複的姓名已被自動去除
3. 用 `contains()` 檢查「王小明」與「張雅婷」是否在名單中
4. 林美玲取消了這週的所有訂位：用 `remove()` 移除「林美玲」，並印出移除後的 `uniqueGuests`

<!--
【任務鋪陳】
這題練習 `Set` 最核心的能力：自動去重，把上一頁學到的方法全部用一次。

【引導思考】
原始陣列有 6 筆資料，但其中有重複的名字。丟進 `HashSet` 之後，`size()` 還會是 6 嗎？先猜猜看，再動手驗證。
-->

---
layout: default
---

# 練習 3：解題提示
### 提示說明

```java
String[] guests = {"王小明","林美玲","王小明","陳大文","林美玲","王小明"};

Set<String> uniqueGuests = new HashSet<>(Arrays.asList(guests));
System.out.println("不重複客人數：" + uniqueGuests.size()); // 3

System.out.println(uniqueGuests.contains("王小明")); // true
System.out.println(uniqueGuests.contains("張雅婷")); // false

uniqueGuests.remove("林美玲");
System.out.println(uniqueGuests);
```

<!--
【帶讀解法】
原始陣列有 6 筆資料，但「王小明」出現 3 次、「林美玲」出現 2 次，丟進 `HashSet` 之後重複的會被自動忽略，`size()` 只剩 3。

【重點提醒】
`contains` 跟 `remove` 都是「靠值判斷」，不是靠索引；`uniqueGuests` 印出來的順序不保證跟原始陣列一樣，這是 `HashSet` 的正常行為，不是程式有 bug。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Map 介面

<!--
【章節開場】
第四部分，`Map` 出場。它跟前面的不一樣，不是一格一格排隊，而是一對一對地對應。
-->

---
layout: default
---

# Map 介面特性

`Map` 儲存**鍵值對 (Key-Value Pair)**，每個鍵唯一，對應一個值。

```java
Map<String, Integer> scores = new HashMap<>();
scores.put("炭治郎", 95);
scores.put("善逸", 70);
scores.put("炭治郎", 99); // 相同鍵 → 覆蓋舊值

System.out.println(scores.get("炭治郎")); // 99
```

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-sm text-left">
💡 <b>鍵</b>不能重複；若用相同鍵再次 <code>put</code>，舊值會被新值覆蓋
</div>

<!--
【情境切入】
想像我們要記錄每個學生的成績，每個人只能有一個分數。如果用兩個並排的 List（一個放名字、一個放分數），對應關係很容易對錯；這時候就需要一個「一對一對」綁在一起的容器。

【概念定義】
`Map` 儲存的就是「鍵值對」（Key-Value Pair），每個鍵唯一，對應一個值。

【生活化比喻】
`Map` 就像字典，或者置物櫃編號：鍵（Key）是置物櫃號碼，值（Value）是裡面的東西。號碼不能重複（一個號碼對一格），但可以隨時把裡面的東西換掉。

⚠️ 易錯點：
Key 是唯一的，但 Value 可以重複——可以讓「炭治郎」跟「善逸」都對應 99 分（不同 Key 對應相同 Value），但不能有兩個「炭治郎」各自對應不同的分數。

💼 業界實務：
`HashMap` 是快取（cache）的靈魂。想快速找到某個使用者的資料？把 ID 當 Key 存進 `HashMap` 就對了。
-->

---

# Map 常用方法

| 方法名稱 | 說明 |
| --- | --- |
| `put(K key, V value)` | 存入鍵值對（已存在則覆蓋） |
| `get(Object key)` | 取得鍵對應的值（找不到回傳 null） |
| `getOrDefault(K key, V def)` | 找不到鍵時回傳預設值 |
| `remove(Object key)` | 移除指定鍵的鍵值對 |
| `containsKey(Object key)` | 是否包含指定鍵 |
| `containsValue(Object value)` | 是否包含指定值 |
| `size()` | 鍵值對數量 |
| `keySet()` | 取得所有鍵（回傳 `Set`) |
| `values()` | 取得所有值（回傳 `Collection`） |
| `entrySet()` | 取得所有鍵值對（回傳 `Set<Map.Entry<K,V>>`）|

<!--
【核心說明】
`Map` 的方法稍微多一點，因為它有「鍵」跟「值」兩面。

【生活化比喻】
`getOrDefault` 是個很有修養的方法：去櫃檯找人，如果這人不在，它會給一個預設的禮物，而不是讓我們直接噴錯崩潰。

⚠️ 易錯點：
`get(key)` 如果找不到會回傳 `null`。如果拿這個 `null` 去做運算（例如 +1），程式就會發生 `NullPointerException`。記得一定要先判斷 `null`，或直接用 `getOrDefault`。

💼 業界實務：
`entrySet()` 是遍歷 `Map` 的正確姿勢。別先拿 `keySet()` 再一個一個 `get`，那樣效率差很多。
-->

---

# Map 常用方法 — 範例

```java
Map<String, Integer> map = new HashMap<>();
map.put("A", 10);
map.put("B", 20);
map.put("A", 99);  // 覆蓋舊值

System.out.println(map.get("A"));              // 99
System.out.println(map.getOrDefault("C", 0));  // 0
System.out.println(map.containsKey("B"));      // true
System.out.println(map.keySet());              // [A, B]
System.out.println(map.values());              // [99, 20]
```

<!--
【帶讀導覽】
我們來看看這個 Map 的運作過程。

【逐步解說】
先把 A 存為 10、B 存為 20；再次 `put` A，10 就被 99 覆蓋掉；`get("A")` 拿到的就是 99；`getOrDefault("C", 0)` 因為沒有 C，所以回傳預設值 0。

【補充】
`put` 方法如果覆蓋了舊值，其實會回傳那個「被覆蓋的舊值」，有時候我們會利用這個特性做一些判斷。
-->

---

# Map 的遍歷方式

```java
Map<String, Integer> scores = new HashMap<>();
scores.put("炭治郎", 95);
scores.put("善逸", 70);

// 方式一：entrySet 遍歷（最常用）
for (Map.Entry<String, Integer> entry : scores.entrySet()) {
    System.out.println(entry.getKey() + " → " + entry.getValue());
}

// 方式二：keySet 遍歷
for (String key : scores.keySet()) {
    System.out.println(key + " → " + scores.get(key));
}
```

<!--
【核心說明】
這頁介紹兩種「巡視」Map 的方式。

【逐步解說】
方式一（`entrySet`）是「一次拿一對」；方式二（`keySet`）是「先拿名字，再拿著名字去查一次」。明顯方式一更有效率，因為不用查兩次。

⚠️ 易錯點：
`Map.Entry<String, Integer>` 看起來又長又麻煩，如果使用 Java 10 以上，可以直接用 `var entry`，讓 Java 自動推斷型態。

💼 業界實務：
如果只需要 Key，用 `keySet()`；如果兩個都要，**請記住優先用 `entrySet()`**。
-->

---
layout: default
---

# 練習 4：品項銷量統計
### 任務說明

宣告一個 `HashMap<String, Integer> sales` 儲存轉角咖啡今天各品項賣出的杯數：
美式咖啡：95、拿鐵：70、卡布奇諾：85、手沖單品：90

完成以下操作：
1. 新增「伯爵紅茶：88」
2. 拿鐵漏記了 10 杯：將「拿鐵」更新為 80
3. 計算平均每個品項賣幾杯（整數）
4. 印出所有賣出 ≥ 85 杯的品名

<!--
【任務鋪陳】
這次來練習 `Map`，這題很有實戰感，把 `put`、`values()`、`entrySet()` 一次用上。

【引導思考】
1. 計算總杯數時，可以用 `for (int s : sales.values())`，不需要拿 Key。
2. 找熱賣品項時，要用 `entrySet()`，因為最後要印出品名（Key）。
3. 拿鐵的杯數更新，就是再 `put` 一次——Map 會直接把舊數字覆蓋掉。
-->

---
layout: default
---

# 練習 4：解題提示
### 提示說明

1. `sales.put("伯爵紅茶", 88)` — 新增
2. `sales.put("拿鐵", 80)` — 覆蓋舊值即為更新
3. 用 `values()` 取得所有杯數，加總後除以 `size()`
4. 用 `entrySet()` 遍歷，判斷 `entry.getValue() >= 85`

```java
int total = 0;
for (int s : sales.values()) total += s;
System.out.println("平均：" + total / sales.size());   // 87
for (var e : sales.entrySet())
    if (e.getValue() >= 85)
        System.out.println(e.getKey());
```

<!--
【帶讀解法】
看到 `var e` 了嗎？這就是上一頁提過的偷懶小技巧——不寫 `var` 就得寫一長串 `Map.Entry<String, Integer>`。

【重點提醒】
平均值這裡是整數除法，小數點會被捨去；如果想要更精準的結果，記得把其中一個運算元轉成 `double`。
-->

---
layout: default
---

# 練習 5：單字計數器
### 任務說明

給定字串陣列 `String[] words = {"apple","banana","apple","orange","banana","apple"}`：

1. 使用 `HashMap<String, Integer>` 統計每個單字出現的次數（使用 `getOrDefault`）
2. 找出出現次數最多的單字並印出
3. 印出整個統計結果 `Map`

<!--
【任務鋪陳】
「計數器」是 `Map` 最經典的應用之一，業界叫它 word count，是處理大量資料的入門範例。

【引導思考】
重點是 `getOrDefault`：第一次看到某個單字時，`Map` 裡還沒有它，這時候該怎麼辦？
-->

---
layout: default
---

# 練習 5：解題提示
### 提示說明

```java
String[] words = {"apple","banana","apple","orange","banana","apple"};

Map<String, Integer> count = new HashMap<>();
for (String w : words) {
    count.put(w, count.getOrDefault(w, 0) + 1);
}

String maxWord = null;
int maxCount = 0;
for (var entry : count.entrySet()) {
    if (entry.getValue() > maxCount) {
        maxCount = entry.getValue();
        maxWord = entry.getKey();
    }
}
System.out.println("統計結果：" + count);
System.out.println("出現最多次：" + maxWord + "（" + maxCount + " 次）");
```

<!--
【帶讀解法】
`count.getOrDefault(w, 0) + 1`：第一次出現時 `Map` 裡沒有 `w`，`getOrDefault` 給 0，加 1 後變成 1；之後每次出現就在原本次數上 +1。

【重點提醒】
找最大值的寫法跟練習 4-1 的「找高分名單」很類似：用兩個變數邊遍歷邊比較，這是找最大值最直覺的寫法，之後在很多地方都會用到。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# 選用指南與工具類別

<!--
【章節開場】
東西教完了，腦子裡可能有點亂。我們來做個簡單的總整理，告訴大家什麼情況該翻哪張牌。
-->

---
layout: default
---

# 如何選擇集合類別

| 需求 | 選用 |
| --- | --- |
| 有序、可重複、需快速隨機存取 | `ArrayList` |
| 無重複、不在乎順序 | `HashSet` |
| 鍵值對應、快速查詢 | `HashMap` |

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-sm text-left">
💡 除了以上三種主力選手，Java 還提供 <code>LinkedList</code>、<code>LinkedHashSet</code>、<code>TreeSet</code>、<code>LinkedHashMap</code>、<code>TreeMap</code> 等變化型，會在進階自學內容中比較它們的差異與適用情境。
</div>

<!--
【核心說明】
這張是今天的「生存地圖」。

【帶著讀這張表】
先問：要不要一對一（Key-Value）對應？要的話去 `Map` 區挑；不要的話再問：需要順序（第 0、1、2 個）嗎？需要就選 `List`（`ArrayList`）；需要唯一、去重就選 `Set`（`HashSet`）。

【補充】
資深工程師的選擇流程通常是：`ArrayList` → `HashMap` → `HashSet`。如果這三樣不能解決問題，才會考慮其他變化型，那部分留給進階自學內容。
-->

---

# Collections 工具類別

`java.util.Collections` 提供操作集合的靜態工具方法：

| 方法名稱 | 說明 |
| --- | --- |
| `sort(List)` | 將 List 升序排序 |
| `reverse(List)` | 反轉 List 的順序 |
| `shuffle(List)` | 隨機打亂 List |
| `max(Collection)` | 取得最大值 |
| `min(Collection)` | 取得最小值 |

<!--
【核心說明】
這就是集合的「瑞士刀」——`java.util.Collections` 提供一堆好用的靜態方法。

【生活化比喻】
`shuffle`（洗牌）是很實用的功能。如果要做一個抽獎程式，把名字丟進 `List` 跑一次 `shuffle`，第一個就是得獎者，超省事。

⚠️ 易錯點：
注意結尾有沒有 `s`！`Collection` 是介面，`Collections` 是裝滿工具的方法箱，別搞混了。
-->

---

# Collections 工具類別 — 範例

```java
import java.util.*;

List<Integer> nums = new ArrayList<>(List.of(3, 1, 4, 1, 5));

Collections.sort(nums);
System.out.println(nums);                  // [1, 1, 3, 4, 5]

Collections.reverse(nums);
System.out.println(nums);                  // [5, 4, 3, 1, 1]

System.out.println(Collections.max(nums)); // 5
System.out.println(Collections.min(nums)); // 1
```

<!--
【逐步解說】
不需要自己寫排序演算法，Java 已經幫我們寫好了，而且效能比自己手刻的好很多。

【補充】
`Collections.sort` 用的是一種叫 TimSort 的演算法，非常聰明，能應對各種奇怪的資料分布。請相信官方工具，不需要自己手刻排序。
-->

---
layout: default
---

# 練習 6：週年慶摸彩機
### 任務說明

轉角咖啡週年慶發出 49 張摸彩券，這次改用洗牌的方式抽獎：

1. 建立 `List<Integer> numbers`，依序加入 1 ~ 49
2. 使用 `Collections.shuffle(numbers)` 打亂順序
3. 取出前 6 個元素（`subList(0, 6)`），複製成新的 List 並用 `Collections.sort()` 排序後印出，作為得獎號碼
4. 印出原始 `numbers` 的 `Collections.max()` 與 `Collections.min()`

<!--
【任務鋪陳】
這題是 `Collections` 工具類別的綜合應用，順便回顧一下 `subList` 的用法。

【引導思考】
洗牌、抽號、排序，三個步驟就能做出一台簡易摸彩機。
-->

---
layout: default
---

# 練習 6：解題提示
### 提示說明

```java
List<Integer> numbers = new ArrayList<>();
for (int i = 1; i <= 49; i++) {
    numbers.add(i);
}

Collections.shuffle(numbers);
List<Integer> result = new ArrayList<>(numbers.subList(0, 6));
Collections.sort(result);
System.out.println("得獎號碼：" + result);

System.out.println("最大值：" + Collections.max(numbers));
System.out.println("最小值：" + Collections.min(numbers));
```

<!--
【帶讀解法】
`subList(0, 6)` 拿到的是「分身」，所以要用 `new ArrayList<>(...)` 複製一份再排序，否則會連帶影響到 `numbers` 本身。

【重點提醒】
`Collections.max/min` 不管洗牌前後都一樣，因為 1~49 這組資料的內容沒變，只是順序變了——這也順便驗證了 `shuffle` 只改變順序，不會增減元素。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# 實作綜合練習

<!--
【段落轉換】
List、Set、Map、Collections 都各自練習過了，最後這一題要把今天學的四樣工具全部裝進同一個程式裡，看看實際專案中它們是怎麼互相搭配的。
-->

---
layout: default
---

# 練習 7 (綜合)：訂位簿
### 任務說明

整合 List、Set、Map 與 Collections 工具類別，幫轉角咖啡設計一本簡易的訂位簿：

- 使用 `Map<String, List<String>> bookings` 儲存「日期 → 當天訂位的客人名單」（日期先用字串，例如 `"12/05"`）
- 撰寫 `book(map, date, guest)` 方法：將客人加入指定日期的名單；若那一天還沒有任何訂位，先建立一個新的 `ArrayList` 再加入
- 使用範例資料呼叫 `book`，模擬多位客人在不同日期訂位（有些客人訂了不只一天）
- 統計「總共有多少不重複的客人」至少訂了一次（提示：用 `Set<String>` 收集所有客人姓名）
- 將每一天的客人名單用 `Collections.sort()` 排序後印出
- 找出訂位最多的那一天並印出

<!--
【任務鋪陳】
這是本章的期末總驗收：List 裝名單、Map 做對應、Set 去重、Collections 排序，一次到位，把今天四個部分的內容全部串起來。

【引導思考】
想像櫃台那本訂位簿：每一天是一頁「名單」，而所有的頁又被裝訂成一本用日期當標籤的簿子。
-->

---
layout: default
---

# 練習 7 (綜合)：解題提示
### book 方法 + 統計不重複客人數

```java
static void book(Map<String, List<String>> map, String date, String guest) {
    if (!map.containsKey(date)) {
        map.put(date, new ArrayList<>());
    }
    map.get(date).add(guest);
}

// 統計不重複客人數
Set<String> allGuests = new HashSet<>();
for (List<String> guests : bookings.values()) {
    allGuests.addAll(guests);
}
System.out.println("不重複客人數：" + allGuests.size());
```

<!--
【帶讀解法】
`book`：先檢查那一天是否已經存在於 `Map` 中，不存在就先放一個空的 `ArrayList` 進去，再把客人加進該 `List`。

【重點提醒】
不重複客人數的算法：把每一天的名單通通 `addAll` 進同一個 `HashSet`，重複的姓名自然會被吃掉——這正是 `Set` 去重特性的實際應用。下一頁接著看排序印出名單與找出訂位最多的那一天。
-->

---
layout: default
---

# 練習 7 (綜合)：解題提示
### 排序印出名單 + 找出訂位最多的那一天

```java
String busiestDate = null;
int maxCount = -1;
for (var entry : bookings.entrySet()) {
    Collections.sort(entry.getValue());
    System.out.println(entry.getKey() + "：" + entry.getValue());
    if (entry.getValue().size() > maxCount) {
        maxCount = entry.getValue().size();
        busiestDate = entry.getKey();
    }
}
System.out.println("訂位最多：" + busiestDate + "（" + maxCount + " 組）");
```

<!--
【帶讀解法】
`entrySet` 遍歷時直接對 `entry.getValue()`（也就是那個 `List`）呼叫 `sort`，原地排序，不需要額外建立新的清單。

【最後叮嚀】
用兩個變數 `busiestDate`／`maxCount` 邊遍歷邊比較，是找最大值最直覺的寫法。這題用到的全部都是今天教過的東西，如果卡關，回去翻翻對應的小節投影片，答案都在裡面。
-->

---
layout: default
---

# 練習 8（咖啡店）：轉角咖啡的菜單
### 任務說明

基礎專題「轉角咖啡」的菜單（`specs/CAFE-SPEC.md`），先用集合整理看看：

```java
record Product(String category, String name, int price, boolean available) { }

List<Product> menu = List.of(
    new Product("咖啡", "美式咖啡", 90, true),
    new Product("咖啡", "拿鐵", 120, true),
    new Product("咖啡", "手沖單品", 160, true),
    new Product("茶飲", "伯爵紅茶", 100, true),
    new Product("甜點", "原味司康", 85, true),
    new Product("甜點", "季節水果塔", 160, false),
    new Product("輕食", "蔬菜貝果", 120, true));
```

1. 用 for-each 印出**供應中**（`available()` 為 true）的品項，格式 `美式咖啡 $90`
2. 用 `Map<String, List<String>>` 把供應中的品名依分類分組，印出 `咖啡：[美式咖啡, 拿鐵, 手沖單品]`，分類順序要跟菜單一樣
3. 用 `Set<String>` 算出菜單上一共有幾個分類

<!--
【出題前的鋪陳】
這一題換成我們期末專題的資料：轉角咖啡的菜單。之後在 Spring Boot 課，這份菜單會從 MySQL 查出來、變成 API；現在先在 Java 裡用集合把它整理好。

`Product` 用的是繼承那一章學過的 record，一行就有建構方法和 `name()`、`price()` 這些取值方法。注意季節水果塔的 available 是 false，代表暫停供應。

【問題引導】
第二題請大家想一想：HashMap、LinkedHashMap、TreeMap，哪一種會照我們放進去的順序排？第三題，為什麼用 Set 就能算出有幾個分類，不會重複算？

【等待與觀察】
給大家 8 分鐘。
-->

---

# 練習 8：解題提示

```java
for (Product p : menu) {
    if (p.available()) {
        System.out.println(p.name() + " $" + p.price());
    }
}

Map<String, List<String>> byCategory = new LinkedHashMap<>();   // 保持放進去的順序
for (Product p : menu) {
    if (!p.available()) continue;
    if (!byCategory.containsKey(p.category())) {
        byCategory.put(p.category(), new ArrayList<>());
    }
    byCategory.get(p.category()).add(p.name());
}
for (Map.Entry<String, List<String>> e : byCategory.entrySet()) {
    System.out.println(e.getKey() + "：" + e.getValue());   // 咖啡：[美式咖啡, 拿鐵, 手沖單品]
}

Set<String> categories = new HashSet<>();
for (Product p : menu) categories.add(p.category());
System.out.println("分類數：" + categories.size());           // 分類數：4
```

<!--
【逐步解說】
第一題就是 for-each 加上 if，季節水果塔不會印出來，所以會印六行。

第二題的重點是 LinkedHashMap。HashMap 不保證順序，TreeMap 會照字的編碼排序，只有 LinkedHashMap 會照我們放進去的順序，所以咖啡、茶飲、甜點、輕食會照菜單的順序出現。分組的寫法是固定套路：這個分類還沒有清單，就先放一個空的 ArrayList 進去，然後把品名加進那個分類的清單。之後學到 `computeIfAbsent`，這四行可以縮成一行。

第三題，Set 不收重複的值，七個品項的分類丟進去，重複的咖啡和甜點只會留一份，所以 size 是 4。

【延伸】
下一章學 Stream 之後，同樣的問題會變得更短，我們會再用這份菜單練一次。
-->

---

# 總結

- **Collection 介面是 List／Set 的共同基礎** — `add`、`remove`、`contains`、`size` 都是基本功，邊遍歷邊刪除要用 `Iterator.remove()`，不能用 for-each
- **List 有序且允許重複，可用索引存取** — `get`／`set`／`add(index, e)`，宣告用介面 `List`、實例化用 `ArrayList`
- **Set 不允許重複，且不保證順序** — 沒有 `get(index)`，`add` 遇到重複元素會回傳 `false` 並自動忽略
- **Map 儲存鍵值對，鍵不能重複** — `put` 覆蓋舊值，遍歷優先用 `entrySet()`，找不到鍵用 `getOrDefault` 避免 `null`
- **選用集合看操作需求** — 要順序索引用 List、要去重複用 Set、要查表對應用 Map
- **`Collections` 工具類別提供排序、洗牌、找極值等靜態方法** — 注意跟介面 `Collection` 拼字只差一個 s

<!--
我們把這一章整理成六個重點。

第一，List 和 Set 都繼承自 Collection 介面，共用 add、remove、contains、size 這些基本方法；如果要邊遍歷邊刪除元素，一定要用 Iterator 的 remove()，直接用 for-each 邊跑邊刪會拋出 ConcurrentModificationException。

第二，List 是有序、允許重複的集合，可以用索引存取，宣告時習慣用介面型態 List，實例化用 ArrayList，這是向上轉型的標準寫法。

第三，Set 不允許重複元素，而且不保證順序，所以沒有 get(index) 這種方法；加入重複元素時 add 會回傳 false，代表沒有真的加進去。

第四，Map 儲存的是鍵值對，鍵是唯一的，用相同的鍵再次 put 會直接覆蓋舊值；遍歷 Map 建議優先用 entrySet()，一次拿到鍵跟值，效率比先 keySet() 再逐一 get() 好；找不到鍵時，用 getOrDefault 可以避免拿到 null 而噴出例外。

第五，選集合的判斷邏輯很簡單：要順序、要用索引存取，用 List；要自動去重複，用 Set；要用一個值查另一個值，用 Map。

第六，java.util.Collections 是操作集合的工具箱，sort、shuffle、max、min 都是常用的靜態方法，記得它跟 Collection 介面只差一個 s，別搞混了。

這六點加起來，就是日常開發裡處理資料最常用到的工具。下一章我們要進入 Lambda 跟 Stream，把這些集合操作寫得更精簡了！
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Q & A

<!--
【總結回顧】
今天我們一口氣學了 List、Set、Map 三大集合，還有 Collections 工具類別跟選用指南。

【最後叮嚀】
別被這麼多類別搞亂了，絕大多數時候，只需要 `ArrayList`、`HashSet` 跟 `HashMap`。記住：
- 想排隊？找 List。
- 想唯一？找 Set。
- 想查表？找 Map。

如果有興趣，課後可以看看進階自學內容，裡面有更多集合類別的細節比較跟集合運算技巧。現在有沒有哪個地方覺得卡卡的？現在問，我還在線上！
-->

---
layout: end
---

# 課程結束
### 掌握集合框架，資料管理更有效率！
如有課後疑問，歡迎來信討論。

---
theme: penguin
class: text-center
highlighter: shiki
lineNumbers: true
drawings:
  persist: false
transition: slide-left
title: 實戰：用 JPA 打造完整的 CRUD API
routeAlias: ch39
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
  <h1 style="color: #1a5c5c; font-size: 2.8rem; font-weight: 900; line-height: 1.15; margin-bottom: 1.5rem;">
    實戰：用 JPA 打造<br>完整的 CRUD API
  </h1>
  <div style="height: 4px; width: 320px; background: linear-gradient(90deg, #5eada0, #a7d9d0); border-radius: 2px; margin-bottom: 1.5rem;"></div>
  <p style="color: #4a7c7c; font-size: 1.15rem; font-style: italic;">
    「PO、DTO、VO、DAO 各司其職，資料安全流動」
  </p>
  <Link to="home" style="color: #9dc4c4; font-size: 0.85rem; margin-top: 2rem; text-decoration: none; letter-spacing: 0.05em;">← 返回目錄</Link>
</div>

<!--
大家好，歡迎來到第三十九章。

第三十六、三十七章我們談了很多觀念：三層的分工、四條規則、PO 和 DTO 這些資料物件。但是都只有用看的。

今天是實戰。我們開一個全新的專案，從第一個檔案開始，把一套完整的庫存管理 API 寫出來。這一章要寫的程式比較多，請跟著一步一步做。
-->

---

# 今天要完成的三件事

<v-clicks>

- **開一個新專案**：設定好資料庫，把資料夾先分好
- **由裡往外寫**：PO → Repository → DTO 和 VO → Service → Controller
- **用 Postman 測試**：確認合約編號沒有流出去

</v-clicks>

<!--
今天要完成三件事。

（下一步）第一，開一個新專案。設定好資料庫，並且先把資料夾分好。

（下一步）第二，由裡往外寫。從最靠近資料庫的 PO 開始，然後是 Repository、DTO 和 VO、Service，最後才是 Controller。

（下一步）第三，用 Postman 測試。除了確認功能正常，還要確認合約編號沒有流出去。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 1
# 重新整理後場

<!--
先說明為什麼要開新專案。
-->

---

# 為什麼開一個新專案

後場用了很久，櫃子裡塞滿了以前試過的各種做法。與其一邊清一邊做，不如**搬進新的後場，一開始就照規矩擺好**。

<v-clicks>

- 舊專案裡有 Spring JDBC、JPA、MyBatis 三種寫法留下來的程式
- 新專案只用一種工具，而且一開始就分好資料夾
- 順便複習：從零建立一個 Spring Boot 專案

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 這次選 <b>Spring Data JPA</b>。標準的新增、查詢、修改、刪除，用它最省事，一句 SQL 都不用寫。
</div>

</v-click>

<!--
後場用了很久，櫃子裡塞滿了以前試過的各種做法。與其一邊清一邊做，不如搬進新的後場，一開始就照規矩擺好。

（下一步）我們的舊專案裡，有 Spring JDBC、JPA、MyBatis 三種寫法留下來的程式，互相夾雜。

（下一步）新專案只用一種工具，而且一開始就把資料夾分好。

（下一步）也順便複習一次，怎麼從零建立一個 Spring Boot 專案。

（下一步）三種工具，這次選 Spring Data JPA。今天要做的是標準的新增、查詢、修改、刪除，用它最省事，一句 SQL 都不用寫。如果是很複雜的查詢，才會考慮 MyBatis 或 Spring JDBC。
-->

---

# 步驟一：建立專案

到 `start.spring.io`，和第三章一樣的做法：

<v-clicks>

- Project 選 **Gradle - Groovy**，Language 選 **Java**
- Artifact 填 `backroom`（Package name 會變成 `com.example.backroom`）
- Dependencies 加四個：**Spring Web**、**Spring Data JPA**、**MySQL Driver**、**Lombok**
- 下載、解壓縮、匯入 Eclipse

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700 text-left">
⚠️ 啟動新專案之前，請先把舊專案<b>停掉</b>。兩個專案都想用 8080，後啟動的那一個會失敗。
</div>

</v-click>

<!--
步驟一，建立專案。打開 start.spring.io，做法和第三章一樣。

（下一步）Project 選 Gradle - Groovy，Language 選 Java。

（下一步）Artifact 填 backroom。下面的 Package name 會自動變成 com.example.backroom。

（下一步）Dependencies 這次一口氣加四個：Spring Web，讓我們能寫 API。Spring Data JPA，資深倉管。MySQL Driver，連 MySQL 用的。Lombok，幫我們產生 getter 和 setter。以前我們是一個一個手動加進 build.gradle，這次在建立專案的時候就一起選好。

（下一步）然後下載、解壓縮、匯入 Eclipse。忘記怎麼做的人，可以回頭看第三章。

（下一步）提醒一件事。啟動新專案之前，請先把舊專案停掉。兩個專案都想用 8080 這個 port，後啟動的那一個會失敗。
-->

---

# 步驟二：新的倉庫區和連線設定

在 Workbench 建一個新的 Schema，名字叫 `backroom`（做法在第二十三章）。然後設定 `application.properties`：

```properties {1-4|5|6}
spring.datasource.driver-class-name=com.mysql.cj.jdbc.Driver
spring.datasource.url=jdbc:mysql://localhost:3306/backroom?serverTimezone=Asia/Taipei&characterEncoding=utf-8
spring.datasource.username=root
spring.datasource.password=（你的 MySQL 密碼）
spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=true
```

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 只要建 Schema，<b>不用建 Table</b>。<code>ddl-auto=update</code> 會在啟動時，照我們的 PO 自動把資料表建好。
</div>

</v-click>

<!--
步驟二，資料庫。

新的後場配一個新的倉庫區。請在 Workbench 建一個新的 Schema，名字叫 backroom。做法在第二十三章。

然後打開 application.properties，寫這六行。

前四行是連線設定，和以前一樣。唯一要注意的是網址裡 Schema 的名字，這次是 backroom。

（下一步）第五行，ddl-auto=update。啟動的時候，資深倉管會照我們的類別自動建立或補齊資料表。

（下一步）第六行，show-sql=true。資深倉管執行的 SQL 會印在 console，方便我們觀察。

（下一步）所以這次只要建 Schema，不用建 Table。資料表等一下會自動出現。
-->

---

# 步驟三：把資料夾分好

在 `com.example.backroom` 上按右鍵 → **New** → **Package**，建立這些資料夾：

```text
com.example.backroom
├── controller      櫃台
├── service         店長
├── repository      倉管（DAO）
├── entity          庫存簿正本（PO）
├── dto             登記單、庫存報表（DTO）
├── vo              不能改的值（VO）
└── BackroomApplication.java
```

<v-clicks>

- **package** 就是放程式的資料夾。名字用小寫
- 不同資料夾的類別互相使用時，要 `import`。在 Eclipse 按 `Ctrl + Shift + O` 會自動補上

</v-clicks>

<!--
步驟三，把資料夾分好。

以前我們所有的類別都放在同一個資料夾裡。類別一多，就很難找。這次先分好。

在 com.example.backroom 上按右鍵，選 New，再選 Package，建立這六個資料夾。名字的最後一段分別是 controller、service、repository、entity、dto、vo。

每個資料夾放什麼，就是前兩章講的角色。controller 放櫃台，service 放店長，repository 放倉管，entity 放庫存簿正本，dto 放登記單和庫存報表，vo 放不能改的值。

（下一步）package 就是放程式的資料夾。名字的習慣是全部小寫。

（下一步）分了資料夾之後，有一件事要注意。不同資料夾的類別互相使用的時候，要 import。不用自己打，在 Eclipse 按 Ctrl + Shift + O，它會自動補上。今天的投影片為了節省空間，import 都省略了。

BackroomApplication.java 是專案的啟動類別，留在最外層不要動。Spring 會從它所在的位置往下掃描所有的資料夾。
-->

---

# 今天要寫的七個檔案

<Pairs left="資料夾" right="檔案" rows="book,entity=code,Supply（PO）|staff,repository=code,SupplyRepository（DAO）|form,dto=code,CreateSupplyRequest、SupplyResponse|lock,vo=code,StockVO|teacher,service=code,SupplyService|clerk,controller=code,SupplyController" />

<!--
今天總共要寫七個檔案。

（下一步）entity 裡面是 Supply，PO。

（下一步）repository 裡面是 SupplyRepository，DAO。

（下一步）dto 裡面有兩個：CreateSupplyRequest 和 SupplyResponse。

（下一步）vo 裡面是 StockVO。

（下一步）service 裡面是 SupplyService。

（下一步）controller 裡面是 SupplyController。

我們會照這個順序，由裡往外寫。因為外層會用到內層，先寫內層，寫外層的時候才不會一片紅字。
-->

---

# 想一想

<Poll question="SupplyResponse 這個類別，應該放在哪一個資料夾？" options="entity|dto|vo|repository" answer="2" />

<!--
來想一題。

SupplyResponse 這個類別，應該放在哪一個資料夾？

（等大家作答）

（下一步）答案是 dto。它是回傳給前端的庫存報表，是 Response DTO。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 2
# 最裡面：PO 和 Repository

<!--
從最靠近資料庫的地方開始。
-->

---

# entity/Supply.java

```java {all|3|5-7|8|all}
@Getter
@Setter
@Entity
public class Supply {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    private String contractNo;
    private String name;
    private Integer stock;
}
```

- `@Entity`：這個類別對應一張資料表 `supply`
- `id` 是主鍵，交給資料庫自動編號
- `contractNo`：合約編號。資料表的欄位會自動叫 `contract_no`

<!--
第一個檔案，在 entity 資料夾建立 Supply。

（下一步）@Entity，告訴 JPA 這個類別對應一張資料表。預設用類別名稱找，也就是 supply。

（下一步）id 是主鍵，交給資料庫自動編號。這三行和第二十六章一樣。

（下一步）contractNo，合約編號。資料表的欄位會自動叫 contract_no，JPA 會幫我們把駝峰式的名字轉成底線。

（下一步）上面的 @Getter 和 @Setter 是 Lombok，幫我們產生 getter 和 setter。

寫好之後可以先啟動一次。到 Workbench 重新整理，應該會看到 backroom 裡面多了一張 supply 資料表，四個欄位都建好了。
-->

---

# repository/SupplyRepository.java

```java
public interface SupplyRepository extends JpaRepository<Supply, Integer> {
}
```

<v-clicks>

- 和第二十六章一樣：繼承 `JpaRepository`，尖括號裡是「PO 的類別」和「主鍵的型別」
- 裡面一行都不用寫，就有 `save()`、`findAll()`、`findById()`、`deleteById()`
- 它只認識 `Supply` 這個 PO，不認識任何 DTO

</v-clicks>

<!--
第二個檔案，在 repository 資料夾建立 SupplyRepository。注意它是 interface。

（下一步）和第二十六章一樣，繼承 JpaRepository。尖括號裡放兩個東西：PO 的類別，還有主鍵的型別。

（下一步）裡面一行都不用寫，就有 save、findAll、findById、deleteById 可以用。今天的功能這四個就夠了。

（下一步）請注意，它只認識 Supply 這個 PO，不認識任何 DTO。這就是上一章的規矩：Dao 只碰 PO。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 3
# 三張紙：DTO 和 VO

<!--
接著準備登記單、庫存報表，還有庫存這個值。
-->

---

# dto：登記單和庫存報表

```java
@Getter
@Setter
public class CreateSupplyRequest {
    private String name;
    private String contractNo;
    private Integer stock;
}
```

```java
@Getter
@Setter
public class SupplyResponse {
    private Integer id;
    private String name;
    private Integer stock;
    private String stockLevel;
}
```

<!--
第三和第四個檔案，在 dto 資料夾。內容和上一章看到的一樣。

上面是 CreateSupplyRequest，登記單。有品名、合約編號、庫存，沒有 id。

下面是 SupplyResponse，庫存報表。有 id、品名、庫存、庫存狀態，沒有合約編號。

兩個類別都沒有 @Entity，它們和資料表沒有關係。
-->

---

# vo/StockVO.java

```java {all|2,4-9|12-17|all}
public class StockVO {
    private final Integer value;

    public StockVO(Integer value) {
        if (value == null || value < 0 || value > 999) {
            throw new IllegalArgumentException("庫存要在 0 到 999 之間");
        }
        this.value = value;
    }
    public Integer getValue() { return value; }

    public String getStockLevel() {
        if (value >= 20) return "充足";
        if (value >= 1) return "偏低";
        return "缺貨";
    }
}
```

<!--
第五個檔案，在 vo 資料夾建立 StockVO。

（下一步）前半部和上一章一樣。變數是 final，建構子裡檢查庫存要在 0 到 999 之間，不合規定就丟出例外。沒有 setter。

（下一步）這次多了一個方法 getStockLevel，把庫存換算成狀態。20 以上是充足，1 到 19 是偏低，0 是缺貨。

（下一步）「多少算偏低」是和庫存這個值綁在一起的規矩，所以我們把它放在 VO 裡。店長要用的時候，問這個物件就好，不用自己寫一串 if。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 4
# 中間：Service 負責轉換

<!--
三張紙都準備好了。接著是負責抄寫的店長。
-->

---

# service/SupplyService.java：先寫「抄庫存報表」

```java {all|6|7|8-12|all}
@Service
public class SupplyService {
    @Autowired
    private SupplyRepository supplyRepository;

    private SupplyResponse toResponse(Supply po) {
        StockVO stock = new StockVO(po.getStock());
        SupplyResponse res = new SupplyResponse();
        res.setId(po.getId());
        res.setName(po.getName());
        res.setStock(stock.getValue());
        res.setStockLevel(stock.getStockLevel());
        return res;
    }
}
```

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
✅ 這裡<b>沒有</b> <code>res.setContractNo(…)</code>。庫存報表上本來就沒有那一格，想抄也抄不進去。
</div>

</v-click>

<!--
第六個檔案，在 service 資料夾建立 SupplyService。這個檔案比較長，我們分幾頁寫。

先加上 @Service，注入 SupplyRepository。然後寫第一個方法。

（下一步）toResponse。收一個 PO，回傳一張庫存報表。它是 private，只給這個類別自己用。後面每一個功能都會用到它，所以先寫好。

（下一步）先把 PO 裡的庫存包成 StockVO。

（下一步）建立一張空白的庫存報表，把編號、品名、庫存一格一格抄過去。庫存狀態是問 StockVO 拿的。

（下一步）整個方法寫完，請注意它沒有抄合約編號。庫存報表上本來就沒有那一格，想抄也抄不進去。這就是把敏感欄位擋在裡面的地方。
-->

---

# 新增：登記單 → PO → 存檔 → 庫存報表

```java {all|2|3-6|7|8|all}
public SupplyResponse createSupply(CreateSupplyRequest req) {
    StockVO stock = new StockVO(req.getStock());
    Supply po = new Supply();
    po.setName(req.getName());
    po.setContractNo(req.getContractNo());
    po.setStock(stock.getValue());
    Supply saved = supplyRepository.save(po);
    return toResponse(saved);
}
```

- 先用 `StockVO` 檢查庫存。不合規定，這裡就會丟出例外，不會存檔
- 把登記單抄成 PO。沒有設定 `id`
- `save()` 看到沒有 id → 新增。回傳的 `saved` 已經有編號了
- 把存好的 PO 抄成庫存報表，交回去

<!--
接著在同一個類別裡，加上新增的方法 createSupply。它收的是登記單，回傳的是庫存報表。

（下一步）第一步，先用 StockVO 檢查庫存。如果庫存不合規定，這一行就會丟出例外，後面都不會執行，也就不會存檔。

（下一步）第二步，建立一個 PO，把登記單上的品名、合約編號、庫存抄過去。注意我們沒有設定 id。

（下一步）第三步，請倉管存檔。save 看到 PO 沒有 id，就知道是新增。它回傳的 saved，是存好之後的 PO，上面已經有資料庫編的 id 了。

（下一步）第四步，把存好的 PO 抄成庫存報表，交回去。這裡就用到剛才寫的 toResponse。

（下一步）這四步，就是上一章那張流程圖裡，店長做的事。
-->

---

# 查詢：全部，和單一一位

```java {1-8|10-16}
public List<SupplyResponse> getAllSupplies() {
    List<Supply> poList = supplyRepository.findAll();
    List<SupplyResponse> result = new ArrayList<>();
    for (Supply po : poList) {
        result.add(toResponse(po));
    }
    return result;
}

public SupplyResponse getSupplyById(Integer id) {
    Supply po = supplyRepository.findById(id).orElse(null);
    if (po == null) {
        return null;
    }
    return toResponse(po);
}
```

<!--
接著是兩個查詢的方法。

上面是查全部。倉管拿回來的是一疊 PO。我們準備一個空的 List，用 for 迴圈一張一張抄成庫存報表，放進去，最後整疊回傳。

（下一步）下面是查單一一項。findById 回傳的是 Optional，也就是第二十七章說的信封。orElse(null) 的意思是：信封裡有東西就拿出來，沒有就給我 null。

如果是 null，代表沒有這一項，我們也回傳 null，讓櫃台去決定怎麼回覆。有的話，抄成庫存報表回傳。
-->

---

# 修改和刪除

```java {1-11|13-15}
public SupplyResponse updateSupply(Integer id, CreateSupplyRequest req) {
    Supply po = supplyRepository.findById(id).orElse(null);
    if (po == null) {
        return null;
    }
    StockVO stock = new StockVO(req.getStock());
    po.setName(req.getName());
    po.setContractNo(req.getContractNo());
    po.setStock(stock.getValue());
    return toResponse(supplyRepository.save(po));
}

public void deleteSupply(Integer id) {
    supplyRepository.deleteById(id);
}
```

- 修改：**先查出原本那一筆**，改它的內容，再存回去。查不到就回傳 `null`
- 刪除：直接請倉管照編號刪掉

<!--
最後是修改和刪除。

上面是修改。它收兩個東西：要改的是幾號，還有新的內容。新的內容我們直接沿用登記單的格式。

做法是先用編號把原本那一筆查出來。查不到就回傳 null。查到了，檢查新的庫存，把品名、合約編號、庫存改掉，再存回去。這次 PO 有 id，所以 save 會執行修改。

為什麼要先查？因為如果不查，直接用一個不存在的編號去存，結果會不如預期。先確認這一項原物料真的存在，比較安全。

（下一步）下面是刪除。直接請倉管照編號刪掉，不需要回傳任何東西。

到這裡，SupplyService 就寫完了。五個功能，加上一個 toResponse。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 5
# 最外面：Controller

<!--
最後一個檔案，櫃台。
-->

---

# controller/SupplyController.java：查全部、新增

```java {all|6-9|11-14|all}
@RestController
public class SupplyController {
    @Autowired
    private SupplyService supplyService;

    @GetMapping("/supplies")
    public List<SupplyResponse> getAllSupplies() {
        return supplyService.getAllSupplies();
    }

    @PostMapping("/supplies")
    public SupplyResponse createSupply(@RequestBody CreateSupplyRequest req) {
        return supplyService.createSupply(req);
    }
}
```

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
📌 整個 Controller 裡<b>沒有出現 <code>Supply</code></b>。櫃台收的是登記單，交出去的是庫存報表。
</div>

</v-click>

<!--
第七個檔案，在 controller 資料夾建立 SupplyController。注入的是 SupplyService，不是 Repository。這是第三十六章的規則一。

（下一步）查全部。GET /supplies，回傳一疊庫存報表。方法裡只有一行，轉交給店長。

（下一步）新增。POST /supplies，用 @RequestBody 把 JSON 接成登記單，交給店長，再把店長給的庫存報表回傳。

（下一步）請注意，整個 Controller 裡沒有出現 Supply 這個 PO。櫃台收的是登記單，交出去的是庫存報表。這是上一章的規矩：Controller 只碰 DTO。
-->

---

# 回覆也要說清楚：ResponseEntity

<Pairs left="櫃台的回覆" right="程式" rows="ok,查到了：把庫存報表交給咖啡師=code,200 OK：ResponseEntity.ok(庫存報表)|no,查無此項：回一句「沒有這一項」=code,404 Not Found：ResponseEntity.notFound().build()|doc,回覆單：先蓋結果章，再附上內容=code,ResponseEntity&lt;SupplyResponse&gt;：狀態碼 ＋ 內容" />

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
💡 直接回傳 <code>SupplyResponse</code> 時，狀態碼一律是 200。換成 <code>ResponseEntity</code>，就能<b>自己決定狀態碼</b>。角括號裡寫的是「內容」的型別；<code>build()</code> 的意思是「不附內容，到此為止」。想指定其他狀態碼，可以寫 <code>ResponseEntity.status(400).body("訊息")</code>。
</div>

</v-click>

<!--
接下來要寫「查單一一項」。先想一個問題：如果咖啡師給的編號根本不存在，櫃台要怎麼回覆？

到目前為止，我們的方法都直接回傳庫存報表。這樣寫，不管有沒有查到，狀態碼都是 200，也就是「成功」。前端拿到一個空的結果，卻以為一切正常，這就不對了。

（下一步）櫃台查到了，就把庫存報表交給咖啡師。在程式裡，這是狀態碼 200，寫成 ResponseEntity.ok，括號裡放庫存報表。

（下一步）查無此項，櫃台會直接說「沒有這一項」。在程式裡，這是第十三章學過的 404，Not Found，寫成 ResponseEntity.notFound().build()。

（下一步）所以櫃台的回覆，其實是一張回覆單：上面先蓋一個結果章，成功或找不到，再附上內容。ResponseEntity 就是這張回覆單，它同時裝著狀態碼和內容。

（下一步）整理一下。直接回傳 SupplyResponse，狀態碼一律是 200；換成 ResponseEntity，就能自己決定狀態碼。角括號裡寫的是內容的型別，例如 SupplyResponse。build() 的意思是不附內容、到此為止，所以 404 用 build() 結尾。如果想回其他狀態碼，例如 400 加上一段訊息，可以寫 ResponseEntity.status(400).body，括號裡放訊息。
-->

---

# 查單一一項、修改、刪除

```java {1-8|10-16|18-21}
@GetMapping("/supplies/{id}")
public ResponseEntity<SupplyResponse> getSupplyById(@PathVariable("id") Integer id) {
    SupplyResponse res = supplyService.getSupplyById(id);
    if (res == null) {
        return ResponseEntity.notFound().build();
    }
    return ResponseEntity.ok(res);
}

@PutMapping("/supplies/{id}")
public ResponseEntity<SupplyResponse> updateSupply(
        @PathVariable("id") Integer id, @RequestBody CreateSupplyRequest req) {
    SupplyResponse res = supplyService.updateSupply(id, req);
    if (res == null) { return ResponseEntity.notFound().build(); }
    return ResponseEntity.ok(res);
}

@DeleteMapping("/supplies/{id}")
public void deleteSupply(@PathVariable("id") Integer id) {
    supplyService.deleteSupply(id);
}
```

<!--
在同一個類別裡，再加三個方法。

上面是查單一一項。回傳型別用的就是上一頁的 ResponseEntity，回覆單裡裝的是庫存報表。如果店長回傳 null，代表沒有這一項，我們回覆 404。notFound().build() 的意思是：狀態碼 404，沒有內容。有找到的話，回覆 200 加上庫存報表。

（下一步）中間是修改。PUT /supplies/ 加上編號。編號從網址拿，新的內容從 Body 拿。一樣，找不到就回覆 404。

（下一步）下面是刪除。DELETE /supplies/ 加上編號，轉交給店長就好。

七個檔案到這裡全部寫完了。請啟動專案，確認 console 沒有錯誤。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 6
# 測試

<!--
寫完了，用 Postman 測試。
-->

---

# 五支 API

<Pairs left="請求" right="收什麼 → 回什麼" rows="code,GET /supplies=doc,不用帶東西 → 一疊庫存報表|code,GET /supplies/1=doc,網址帶編號 → 一張庫存報表，或 404|code,POST /supplies=form,登記單 → 庫存報表|code,PUT /supplies/1=form,網址帶編號 + 登記單 → 庫存報表，或 404|code,DELETE /supplies/1=doc,網址帶編號 → 沒有內容" />

<!--
我們做出來的五支 API，整理在這裡。

（下一步）GET /supplies，不用帶東西，回傳一疊庫存報表。

（下一步）GET /supplies/1，網址帶編號，回傳一張庫存報表。沒有這一項就是 404。

（下一步）POST /supplies，Body 帶登記單，回傳庫存報表。

（下一步）PUT /supplies/1，網址帶編號，Body 帶登記單，回傳庫存報表，或是 404。

（下一步）DELETE /supplies/1，網址帶編號，沒有回傳內容。
-->

---

# 用 Postman 新增一項原物料

`POST http://localhost:8080/supplies`，Body 選 **raw** → **JSON**：

```json
{ "name": "全脂牛奶", "contractNo": "G202405001", "stock": 85 }
```

回傳：

```json
{ "id": 1, "name": "全脂牛奶", "stock": 85, "stockLevel": "充足" }
```

<v-clicks>

- 送進去的有 `contractNo`，回來的**沒有**
- 回來的多了 `id` 和 `stockLevel`
- 到 Workbench 查 `supply` 資料表：`contract_no` 有確實存進去

</v-clicks>

<!--
用 Postman 新增一項原物料。方法選 POST，網址是 localhost:8080/supplies。Body 選 raw，格式選 JSON，填入品名、合約編號、庫存。

送出之後，回傳的內容在下面。

（下一步）送進去的 JSON 有 contractNo，回來的 JSON 沒有。合約編號沒有流出來。

（下一步）回來的多了 id 和 stockLevel。id 是資料庫編的，庫存狀態是 StockVO 算的。85 瓶是充足。

順帶一提，回傳的欄位是照英文字母排的，id、stockLevel、name、stock，不是照我們在 class 裡寫的順序。這是 Spring Boot 4 用的 JSON 工具 Jackson 3 的預設，前端是用名字拿欄位的，順序不影響使用。

（下一步）再到 Workbench 查 supply 資料表，可以看到 contract_no 有確實存進去。資料庫有存，只是沒有給前端。

這就是分開 PO 和 DTO 的效果。
-->

---

# 再試幾個

<v-clicks>

- `GET /supplies` → 陣列裡每一筆都沒有 `contractNo`
- `GET /supplies/999` → 狀態碼 **404**
- `PUT /supplies/1`，Body 把 `stock` 改成 `5` → 回傳的 `stockLevel` 變成 `"偏低"`
- `POST /supplies`，Body 多寫 `"id": 1` → 沒有蓋掉 1 號，而是新增了一項
- `POST /supplies`，`stock` 填 `2000` → 狀態碼 **500**

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-yellow-50 border-l-4 border-yellow-400 text-gray-700 text-left">
⚠️ 最後一個：<code>StockVO</code> 有擋下來，資料沒有存進去。但是 500 的意思是「伺服器出錯」，其實是前端填錯。這個問題留到第四十一章解決。
</div>

</v-click>

<!--
請再試幾個。

（下一步）GET /supplies，回傳的陣列裡，每一筆都沒有 contractNo。

（下一步）GET /supplies/999，查一個不存在的編號，狀態碼是 404。

（下一步）PUT /supplies/1，把庫存改成 5。回傳的庫存狀態會變成偏低。

（下一步）POST /supplies，在 Body 裡多寫一個 id 等於 1。結果沒有蓋掉 1 號原物料，而是新增了一項。這是上一章想一想的那一題，現在可以親手驗證。

（下一步）POST /supplies，庫存填 2000。狀態碼是 500。

（下一步）最後這一個要說明一下。StockVO 有把不合法的庫存擋下來，資料沒有存進去，這是對的。但是 500 的意思是「伺服器出錯」。這次其實是前端填錯資料，應該回覆 400 才對，而且最好告訴他是哪一格填錯。這個問題，我們留到第四十一章解決。
-->

---

# 想一想

<Poll question="今天的 SupplyController 裡，哪一個類別從頭到尾都沒有出現？" options="SupplyService|SupplyResponse|CreateSupplyRequest|Supply" answer="4" />

<!--
確認一下。

今天的 SupplyController 裡，哪一個類別從頭到尾都沒有出現？

（等大家作答）

（下一步）答案是 Supply。

Supply 是 PO。櫃台只碰 DTO，所以 Controller 裡只有 CreateSupplyRequest 和 SupplyResponse。
-->

---
layout: section
class: flex flex-col justify-center items-center text-center
---

# Part 7
# 動手練習

<!--
最後請大家自己做一套。
-->

---

# 練習：供應商管理 API

用同樣的做法，在同一個專案裡做「供應商（Supplier）」的 API：

<v-clicks>

- **`Supplier`（PO）**：`id`、`name`（供應商名稱）、`minOrder`（最低訂購金額）、`contactPhone`（業務聯絡人電話）
- **`CreateSupplierRequest`**：`name`、`minOrder`、`contactPhone`
- **`SupplierResponse`**：`id`、`name`、`minOrder`。**不含** `contactPhone`
- API：`GET /suppliers`、`POST /suppliers`、`DELETE /suppliers/{id}`

</v-clicks>

<v-click>

<div class="mt-4 p-3 bg-blue-50 border-l-4 border-blue-400 text-gray-700 text-left">
✅ 完成的標準：<code>POST</code> 新增之後再 <code>GET</code>，回傳的 JSON 裡沒有 <code>contactPhone</code>；Workbench 裡 <code>contact_phone</code> 有存到。
</div>

</v-click>

<!--
練習題。請用同樣的做法，在同一個專案裡做供應商的 API。

（下一步）PO 叫做 Supplier。有編號、供應商名稱、最低訂購金額，還有業務聯絡人的電話。

（下一步）登記單叫 CreateSupplierRequest。有供應商名稱、最低訂購金額、業務聯絡人電話。

（下一步）回傳用的叫 SupplierResponse。有編號、供應商名稱、最低訂購金額。不含業務聯絡人的電話。

（下一步）要做三支 API：查全部、新增、刪除。

（下一步）完成的標準是：POST 新增之後再 GET，回傳的 JSON 裡沒有 contactPhone。同時到 Workbench 看，contact_phone 這個欄位有存到值。

建議的順序和今天一樣：PO、Repository、兩個 DTO、Service、Controller。這個練習不需要 VO。請先暫停，自己做做看。
-->

---

# 練習解答：PO、DTO、Repository

```java
@Getter @Setter @Entity
public class Supplier {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    private String name;
    private Integer minOrder;
    private String contactPhone;
}
```

```java
@Getter @Setter
public class CreateSupplierRequest { private String name; private Integer minOrder; private String contactPhone; }

@Getter @Setter
public class SupplierResponse { private Integer id; private String name; private Integer minOrder; }
```

```java
public interface SupplierRepository extends JpaRepository<Supplier, Integer> { }
```

<!--
參考答案。先看四個比較短的檔案。

最上面是 Supplier，放在 entity。四個變數，id 自動編號。

中間是兩個 DTO，放在 dto。投影片為了省空間，把變數寫在同一行，實際寫的時候一行一個比較好讀。CreateSupplierRequest 有電話，SupplierResponse 沒有電話。記得它們是兩個檔案。

最下面是 SupplierRepository，放在 repository。一樣是一行。
-->

---

# 練習解答：Service

```java
@Service
public class SupplierService {
    @Autowired
    private SupplierRepository supplierRepository;

    private SupplierResponse toResponse(Supplier po) {
        SupplierResponse res = new SupplierResponse();
        res.setId(po.getId());
        res.setName(po.getName());
        res.setMinOrder(po.getMinOrder());
        return res;
    }

    public SupplierResponse createSupplier(CreateSupplierRequest req) {
        Supplier po = new Supplier();
        po.setName(req.getName());
        po.setMinOrder(req.getMinOrder());
        po.setAdvisorPhone(req.getAdvisorPhone());
        return toResponse(supplierRepository.save(po));
    }
    // getAllSuppliers()：findAll() 之後用 for 迴圈逐一 toResponse
    // deleteSupplier(id)：supplierRepository.deleteById(id)
}
```

<!--
SupplierService。

toResponse 把 PO 抄成 SupplierResponse，只抄編號、名稱、最低訂購金額。沒有抄電話。

createSupplier 把登記單抄成 PO，三個欄位都抄，存檔之後，再用 toResponse 抄成回傳的格式。

另外兩個方法寫法和今天的 SupplyService 一樣，投影片上用註解帶過。getAllSuppliers 是 findAll 之後，用 for 迴圈一筆一筆 toResponse。deleteSupplier 是呼叫 deleteById。
-->

---

# 練習解答：Controller

```java
@RestController
public class SupplierController {
    @Autowired
    private SupplierService supplierService;

    @GetMapping("/suppliers")
    public List<SupplierResponse> getAllSuppliers() {
        return supplierService.getAllSuppliers();
    }

    @PostMapping("/suppliers")
    public SupplierResponse createSupplier(@RequestBody CreateSupplierRequest req) {
        return supplierService.createSupplier(req);
    }

    @DeleteMapping("/suppliers/{id}")
    public void deleteSupplier(@PathVariable("id") Integer id) {
        supplierService.deleteSupplier(id);
    }
}
```

<!--
SupplierController。三個方法，每個都只有一行，轉交給 SupplierService。

一樣請檢查：Controller 裡沒有出現 Supplier 這個 PO，也沒有出現 SupplierRepository。

做完之後用 Postman 測試，確認回傳的 JSON 裡沒有 contactPhone。
-->

---

# 複習：後場對照表

<Pairs left="咖啡店後場" right="程式" rows="shop,搬進新的後場，先分好區域=code,新專案，先分好 package|book,庫存簿正本=code,entity/Supply（PO）|form,登記單和庫存報表=code,dto/CreateSupplyRequest、SupplyResponse|lock,庫存這個值和它的規矩=code,vo/StockVO|teacher,店長在三張紙之間抄寫=code,SupplyService 的 toResponse() 和各個方法|clerk,櫃台只收登記單、只發庫存報表=code,SupplyController 只用 DTO" />

<!--
我們用一張圖複習今天的內容。

（下一步）搬進新的後場、先分好區域，是開新專案、先分好 package。

（下一步）庫存簿正本，是 entity 裡的 Supply。

（下一步）登記單和庫存報表，是 dto 裡的兩個類別。

（下一步）庫存這個值和它的規矩，是 vo 裡的 StockVO。

（下一步）店長在三張紙之間抄寫，是 SupplyService 裡的 toResponse 和各個方法。

（下一步）櫃台只收登記單、只發庫存報表，是 SupplyController 只用 DTO。
-->

---

# 章節總結

<v-clicks>

- **新專案**：建立時一次選好依賴；只建 Schema，資料表讓 JPA 自動建
- **package**：`controller`、`service`、`repository`、`entity`、`dto`、`vo`
- **由裡往外寫**：PO → Repository → DTO / VO → Service → Controller
- **Service 是轉換中心**：登記單 → PO → 庫存報表，敏感欄位在這裡擋下來
- **Controller 只用 DTO**；找不到資料時用 `ResponseEntity` 回覆 404

</v-clicks>

<v-click>

下一章：API 寫好了，怎麼讓前端的同事知道有哪些 API、要怎麼用？

</v-click>

<!--
最後整理今天的重點。

（依序按下一步）新專案在建立時一次選好依賴；資料庫只建 Schema，資料表讓 JPA 自動建。package 分成 controller、service、repository、entity、dto、vo。寫的順序是由裡往外。Service 是轉換中心，敏感欄位在這裡擋下來。Controller 只用 DTO，找不到資料時用 ResponseEntity 回覆 404。

（最後一步）API 寫好了。下一章要解決另一個問題：怎麼讓前端的同事知道我們有哪些 API、要怎麼用？
-->

---
layout: end
---

# Q & A

有任何問題嗎？

<!--
今天的內容到這邊。

今天的專案請留著，接下來兩章會繼續用它。

有任何問題歡迎提出來。
-->

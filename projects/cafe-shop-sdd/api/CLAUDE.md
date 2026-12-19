# api/：Spring Boot 後端

Java 21、Spring Boot 4.1、Gradle、MySQL 9.7（資料庫 `cafe_shop`）、Flyway、Spring Data JPA、MyBatis（只用在報表）、Spring Security + JWT（jjwt 0.13）、Lombok。

## 套件（`com.example.shop`）
| 套件 | 放什麼 | 不可以 |
| ---- | ------ | ------ |
| `controller` | `@RestController`，收參數、`@Valid`、呼叫 Service、回 `AppResponse.success(...)` | 寫商業邏輯、注入 Repository |
| `service` | 商業規則、`@Transactional` | 回 entity 給 Controller 以外的人用來輸出 |
| `repository` | Spring Data JPA；扣庫存的條件式 UPDATE | — |
| `mapper` + `resources/mapper/*.xml` | MyBatis，報表 SQL | 用 `${}` 拼字串（一律 `#{}`） |
| `entity` | JPA entity、列舉（`OrderStatus.canChangeTo`） | 用 `@Data`（會產生有問題的 equals/hashCode），用 `@Getter @Setter` |
| `dto` | 請求（record + Bean Validation，訊息寫中文、跟規格一字不差） | — |
| `vo` | 回應（record） | — |
| `common` | `AppResponse<T>`、`RspCode`、`PageResponse<T>` | — |
| `exception` | `BizException`、`GlobalExceptionHandler` | — |

## 寫法
- 錯誤：`throw new BizException(RspCode.STOCK_NOT_ENOUGH, "庫存不足，剩 " + stock + " 件")`，訊息照規格。
- 注入：專案目前用欄位 `@Autowired`（跟 Spring Boot 課一致）；新的類別也照這個寫，不要混用。
- 時間：`LocalDateTime.now()`；需要固定時間的邏輯，把「現在」當參數傳進去，方便測試。

## 測試
- `./gradlew test`：單元測試（Mockito）＋ Web 層切片測試（`@WebMvcTest` + `@MockitoBean`），不需要資料庫。
- `./gradlew integrationTest`：`@Tag("integration")`，連本機 MySQL 的 `cafe_shop_it`（自動建立）。
- 契約測試 `contract/ContractTest` 讀 `../specs/contracts/openapi.yaml`。
- 測試的 `@DisplayName` 以 AC 編號開頭；一個 AC 至少一個測試。

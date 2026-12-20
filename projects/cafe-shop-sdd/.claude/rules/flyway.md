---
paths:
  - "api/src/main/resources/db/migration/**"
---

# Flyway migration 規則

- 檔名 `V{版本}__{英文說明}.sql`，版本號接在目前最大的後面，不跳號。
- 已經 commit 的 migration **不能改**（hook 會擋）；要改資料表就新增一個。
- 每張表 `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`；金額欄位用 `INT`；時間用 `DATETIME`。
- 新增 NOT NULL 欄位到已有資料的表：要給 `DEFAULT`，或分兩步（先可 NULL、補資料、再改 NOT NULL）。
- 新增欄位後，記得改對應的 entity，並在 plan.md 記一行。

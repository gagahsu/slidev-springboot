---
description: 檢查前後端是否都照 specs/contracts/openapi.yaml 走：後端跑契約測試，前端比對 models.ts。
disable-model-invocation: true
---

1. 後端：`cd api && ./gradlew test --tests '*ContractTest'`。失敗訊息會寫「契約說一定要有，回應裡沒有」或「回應裡有，契約沒寫」。
2. 前端：讀 `web/src/app/core/models.ts`，跟 `specs/contracts/openapi.yaml` 的 `components/schemas` 逐一比對欄位名稱、型別、可不可以是 null。
3. 輸出：

| 位置 | 契約 | 後端 | 前端 | 誰要改 |
| ---- | ---- | ---- | ---- | ------ |

「誰要改」的判斷：**契約是對的**，除非規格（spec.md）跟契約矛盾。契約本身要改時，只寫建議，不要直接改 openapi.yaml（要前後端各一人同意）。

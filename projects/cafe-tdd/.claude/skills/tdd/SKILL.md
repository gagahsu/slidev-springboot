---
name: tdd
description: 照規格用 TDD 做一條規則：先紅燈、再綠燈、最後整理
argument-hint: "[規則編號，例如 C3]"
disable-model-invocation: true
---

用 TDD 做 `specs/checkout.md` 的規則 $ARGUMENTS，只做這一條。

1. **例子**：先列出這條規則的例子（剛好在界線上、差一點、沒有這個條件），預期值從規格算，寫出算式。規格沒講清楚的，停下來問我，不要自己決定。
2. **紅燈**：把例子加進 `tests/checkout.test.ts`，跑 `npm test`。確認失敗的原因是「規則還沒做」，不是打錯字或找不到檔案。一寫完就是綠燈的測試，說明為什麼。然後 commit，訊息開頭 `red: $ARGUMENTS`。
3. **綠燈**：只寫剛好讓測試通過的程式，跑 `npm test`。這一步不准改 `tests/`。覺得測試寫錯了，停下來告訴我。然後 commit，訊息開頭 `green: $ARGUMENTS`。
4. **整理**：看一次程式要不要整理。要的話，行為不變、測試不改、整理完還是綠燈，再 commit，訊息開頭 `refactor:`。不需要就說不需要。

最後用三行內回報：加了哪些例子、紅燈的失敗訊息、有沒有要我決定的事。

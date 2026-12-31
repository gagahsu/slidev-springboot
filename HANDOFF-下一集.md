# 交接：TDD × AI 課程完成之後（2026-12-31）

給接手的新對話。先讀 `CLAUDE.md`，再讀這份和 `TODO.md` 第 14 項。

## 目前進度

- TDD × AI（`courses/tdd`，5 集、97 頁）已完成、合併到 `main`、部署上線（PR #3、#4）。
- SDD 學程順序：入門 → B 線／A 線二選一 → TDD → Harness → Loop，五個階段的內容都有了。
- `/tdd` skill 已改成：存好紅燈就停，列出失敗訊息和原因，等人說「繼續」。用互動模式跑過 C1～C6。
- 除了這份交接檔，沒有未合併的修改，也沒有做到一半的內容。

線上：<https://gagahsu.github.io/slidev-springboot/#/tdd>、<https://gagahsu.github.io/slidev-springboot/#/track/sdd>

## 下一集要做什麼：還沒決定

使用者沒有指定下一集的主題，TDD 這門課原定的 5 集也都做完了。接手後先問使用者要做哪一個，不要自己選了就開始。已知還沒做的事：

1. TDD 收尾（`TODO.md` 第 14 項）
   - 規格沒寫自備杯數是負數時怎麼辦：`ownCups: -1` 時，100 元的飲料會收 105 元。補規則，或留著當課堂討論題。
   - 作業 C7「生日月送蛋糕」沒有參考答案。
   - Windows 沒有測試 `npm test`、`npm run mutate`。
   - 錄影前再看一次第 3 集引用的兩篇文章（Willison、Böckeler）。
2. 其他課錄影前的確認：`TODO.md` 第 1、9、10、11、12、13 項。
3. 新主題：由使用者決定。

## 做法（新的一集照這樣做）

1. 先查現有章節教過什麼，新內容往下挖，不重複。
2. 一集約 17～21 頁：故事 → `<Pairs>` 對應 → 概念 → 程式或實錄 → 重點整理。故事後和概念後各放一個 `<Poll>`。每頁都有口語講稿，用「（下一步）」標動畫步驟。格式照 `courses/tdd/03-red-green.md`。
3. 故事固定用轉角咖啡：林店長、小艾（AI）。
4. 投影片引用的 AI 輸出、花費、時間，都要是真的跑出來的，並記在該專案的 `docs/ai-runs.md`。樣本小就寫明，反面證據也要寫。
5. 接上網站：`course.yaml`、`tracks/*.yaml`；新動畫元件要在 `site/src/main.ts` 註冊，並加進 `site/plugins/deck.ts` 的 `KNOWN_COMPONENTS`。
6. 改了 kit 或專案就跑 `bash scripts/pack-downloads.sh`。它會連 `public/downloads/sdd-next` 一起重打包，那裡沒改內容的話用 `git checkout -- public/downloads/sdd-next` 還原。
7. 檢查：`pnpm site:dev` 開著時跑 `pnpm -C site run audit <課程> [chNN]`，再截圖看版面和每一格動畫；最後 `pnpm site:build`。
8. 更新 `CLAUDE.md` 和 `TODO.md`。

## 踩過的坑

- 跑 AI 實驗時，每次用完全獨立的資料夾；shell 函式的變數要宣告 `local`，否則會跑到別的實驗裡改檔。
- 互動模式可以用 `tmux` 開 `claude`，並把 `CLAUDE_CONFIG_DIR` 指到暫存資料夾，不動到原本的設定。送出按鍵後要確認畫面已經換了，再送下一個，不然會打在詢問視窗裡。
- skill 裡沒寫在哪裡停，AI 會把好幾步放進同一個指令，人只按一次同意。
- 動畫元件的 CSS：`font-variant-ligatures: none` 要寫在 `font:` 簡寫後面，不然 `>=` 會顯示成 `≥`。
- `<Pairs>` 的文字裡不能有 `|` 和 `=`。

## Git

- 分支 `claude/friendly-cori-a28y1t`，已從最新的 `main` 重新開始，只多這份交接檔。
- 之前的 PR 都是使用者每次明確同意才開、才合併；新的修改要重新問。

這份交接檔用完可以刪掉。

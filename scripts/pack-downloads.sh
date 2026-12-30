#!/usr/bin/env bash
# 產生網站上給學生下載的檔案（public/downloads/），投影片用 <a href="/downloads/…" download> 連過去。
# 改了 courses/mysql/sql/、courses/sdd/kit/、courses/sdd-spring/kit/ 或 projects/cafe-static、projects/cafe-web、projects/sdd-cafe、projects/sdd-cafe-spring、
# projects/cafe-shop-sdd、projects/cafe-shop-api、projects/cafe-shop-web、courses/sdd-next/kit/、projects/cafe-shop-next(-starter)、
# courses/tdd/kit/、projects/cafe-tdd、courses/harness/kit/、courses/loop/kit/、projects/cafe-harness 之後，重新執行一次：
#   bash scripts/pack-downloads.sh
set -euo pipefail
cd "$(dirname "$0")/.."
out=public/downloads
rm -rf "$out"
mkdir -p "$out/corner_cafe" "$out/cafe_shop" "$out/sdd" "$out/sdd-spring" "$out/sdd-next" "$out/tdd" "$out/harness" "$out/loop"

# MySQL 課的建表與範例資料
cp courses/mysql/sql/corner_cafe/schema.sql courses/mysql/sql/corner_cafe/seed.sql "$out/corner_cafe/"
cp courses/mysql/sql/cafe_shop/schema.sql courses/mysql/sql/cafe_shop/seed.sql "$out/cafe_shop/"

# 壓縮檔裡的時間固定成同一天，內容沒變時重新執行不會產生新的 diff
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
stage() { mkdir -p "$tmp/$1"; cp -r "${@:2}" "$tmp/$1/"; find "$tmp/$1" -exec touch -d '2026-01-01 00:00:00' {} +; }

# Angular ch08–11：靜態版面的參考解答（含圖片），解壓縮後直接打開 index.html
stage static/cafe-static projects/cafe-static/index.html projects/cafe-static/style.css \
  projects/cafe-static/images projects/cafe-static/menu
(cd "$tmp/static" && zip -qrX - cafe-static) > "$out/cafe-static.zip"

# Angular ch58：cafe-web 素材包（菜單圖片 + 全站與各元件的樣式），解壓縮後蓋進自己的 cafe-web
w=projects/cafe-web
for f in public/menu src/styles.scss $(cd $w && ls src/app/components/*/*.scss src/app/pages/*/*.scss); do
  mkdir -p "$tmp/web/$(dirname "$f")"; cp -r "$w/$f" "$tmp/web/$(dirname "$f")/"
done
find "$tmp/web" -exec touch -d '2026-01-01 00:00:00' {} +
(cd "$tmp/web" && zip -qrX - public src) > "$out/cafe-web-starter.zip"

# SDD 入門課：範本與提示詞（單檔 + 一包），以及參考解答（不含 node_modules、.next、data）
cp courses/sdd/kit/*.md "$out/sdd/"
stage kit/sdd-kit courses/sdd/kit/*.md
(cd "$tmp/kit" && zip -qrX - sdd-kit) > "$out/sdd/sdd-kit.zip"
c=projects/sdd-cafe
stage cafe/sdd-cafe $c/AGENTS.md $c/README.md $c/package.json $c/package-lock.json $c/next.config.ts \
  $c/tsconfig.json $c/vitest.config.mts $c/.gitignore $c/.opencode $c/app $c/lib $c/specs $c/tests
(cd "$tmp/cafe" && zip -qrX - sdd-cafe) > "$out/sdd/sdd-cafe.zip"
# SDD 入門課第 9 集（加映）：同一份規格的 Spring Boot 版（不含 build、.gradle）
c=projects/sdd-cafe-spring
stage cafe-spring/sdd-cafe-spring $c/README.md $c/CLAUDE.md $c/build.gradle $c/settings.gradle $c/gradlew $c/gradlew.bat \
  $c/.gitignore $c/gradle $c/specs $c/src
(cd "$tmp/cafe-spring" && zip -qrX - sdd-cafe-spring) > "$out/sdd/sdd-cafe-spring.zip"

# SDD × Claude Code（sdd-spring）：範本、清單、提示詞、作業（單檔 + 一包），以及課程工作區 cafe-shop
s=projects/cafe-shop-sdd
k="$tmp/spring-kit/sdd-spring-kit"; mkdir -p "$k"
cp courses/sdd-spring/kit/*.md "$k/"
for f in spec plan tasks interview adr; do cp "$s/specs/_template/$f.md" "$k/$f-template.md"; done
cp "$s/docs/review-checklist.md" "$s/docs/security-checklist.md" "$k/"
cp "$k"/*.md "$out/sdd-spring/"
find "$tmp/spring-kit" -exec touch -d '2026-01-01 00:00:00' {} +
(cd "$tmp/spring-kit" && zip -qrX - sdd-spring-kit) > "$out/sdd-spring/sdd-spring-kit.zip"
bash scripts/assemble-cafe-shop-sdd.sh "$tmp/shop" > /dev/null
find "$tmp/shop" -exec touch -h -d '2026-01-01 00:00:00' {} +
(cd "$tmp/shop" && zip -qrX - cafe-shop) > "$out/sdd-spring/cafe-shop-sdd.zip"

# SDD × Claude Code A 線（sdd-next）：範本、清單、提示詞、作業（單檔 + 一包）、starter（ch02）、參考解答
n=projects/cafe-shop-next
k="$tmp/next-kit/sdd-next-kit"; mkdir -p "$k"
cp courses/sdd-next/kit/*.md "$k/"
for f in spec plan tasks interview adr; do cp "$n/specs/_template/$f.md" "$k/$f-template.md"; done
cp "$n/docs/review-checklist.md" "$n/docs/security-checklist.md" "$k/"
cp "$k"/*.md "$out/sdd-next/"
find "$tmp/next-kit" -exec touch -d '2026-01-01 00:00:00' {} +
(cd "$tmp/next-kit" && zip -qrX - sdd-next-kit) > "$out/sdd-next/sdd-next-kit.zip"
stage next-starter/cafe-shop projects/cafe-shop-next-starter/. 
(cd "$tmp/next-starter" && zip -qrX - cafe-shop) > "$out/sdd-next/cafe-shop-next-starter.zip"
stage next-shop/cafe-shop $n/.
(cd "$tmp/next-shop" && zip -qrX - cafe-shop) > "$out/sdd-next/cafe-shop-next.zip"

# TDD × AI：範本（單檔 + 一包）、參考解答、起點專案（只有規格、skill 和還沒整理的 lib/points.ts）
t=projects/cafe-tdd
cp courses/tdd/kit/*.md "$out/tdd/"
stage tdd-kit/tdd-kit courses/tdd/kit/*.md $t/.claude/skills/tdd/SKILL.md
(cd "$tmp/tdd-kit" && zip -qrX - tdd-kit) > "$out/tdd/tdd-kit.zip"
common="$t/CLAUDE.md $t/package.json $t/package-lock.json $t/tsconfig.json $t/stryker.config.json $t/.gitignore $t/.claude $t/specs"
stage tdd-full/cafe-tdd $common $t/README.md $t/lib $t/tests $t/docs
(cd "$tmp/tdd-full" && zip -qrX - cafe-tdd) > "$out/tdd/cafe-tdd.zip"
stage tdd-starter/cafe-tdd-starter $common $t/starter/README.md $t/starter/lib
(cd "$tmp/tdd-starter" && zip -qrX - cafe-tdd-starter) > "$out/tdd/cafe-tdd-starter.zip"

# Harness Engineering、Loop Engineering：範本（單檔 + 一包）、參考解答、起點專案
cp courses/harness/kit/*.md "$out/harness/"
cp courses/loop/kit/*.md "$out/loop/"
stage harness-kit/harness-kit courses/harness/kit/*.md courses/loop/kit/*.md
(cd "$tmp/harness-kit" && zip -qrX - harness-kit) > "$out/harness/harness-kit.zip"
h=projects/cafe-harness
files="AGENTS.md CLAUDE.md README.md package.json package-lock.json next.config.ts tsconfig.json vitest.config.mts .gitignore .claude scripts specs loop/loop.mjs"
for v in cafe-harness cafe-harness-starter; do
  d="$tmp/$v/$v"; mkdir -p "$d"
  (cd $h && tar -cf - $files) | tar -xf - -C "$d"
done
cp -r $h/app $h/lib $h/tests $h/docs "$tmp/cafe-harness/cafe-harness/"
# 起點 = harness + 入門課 sdd-cafe 的程式 + 還沒打勾的 002 任務
cp -r projects/sdd-cafe/app projects/sdd-cafe/lib projects/sdd-cafe/tests "$tmp/cafe-harness-starter/cafe-harness-starter/"
sed -i 's/^- \[x\]/- [ ]/' "$tmp/cafe-harness-starter/cafe-harness-starter/specs/002-staff/tasks.md"
for v in cafe-harness cafe-harness-starter; do
  find "$tmp/$v" -exec touch -d '2026-01-01 00:00:00' {} +
  (cd "$tmp/$v" && zip -qrX - $v) > "$out/harness/$v.zip"
done

ls -R "$out"

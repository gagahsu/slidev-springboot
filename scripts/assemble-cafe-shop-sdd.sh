#!/usr/bin/env bash
# 組出 B 線（courses/sdd-spring）學員拿到的工作區：
#   <out>/cafe-shop/ = projects/cafe-shop-sdd（規格、CLAUDE.md、.claude）
#                    + api/ = projects/cafe-shop-api（+ api/CLAUDE.md）
#                    + web/ = projects/cafe-shop-web（+ web/CLAUDE.md）
# 用法：bash scripts/assemble-cafe-shop-sdd.sh <輸出資料夾>
set -euo pipefail
cd "$(dirname "$0")/.."
out="${1:?usage: assemble-cafe-shop-sdd.sh <out-dir>}"
w="$out/cafe-shop"
rm -rf "$w"
mkdir -p "$w/api" "$w/web"
tar -C projects/cafe-shop-sdd --exclude=./api --exclude=./web -cf - . | tar -C "$w" -xf -
tar -C projects/cafe-shop-api --exclude=./build --exclude=./.gradle --exclude=./bin --exclude=./uploads -cf - . | tar -C "$w/api" -xf -
cp projects/cafe-shop-sdd/api/CLAUDE.md "$w/api/"
tar -C projects/cafe-shop-web --exclude=./node_modules --exclude=./dist --exclude=./.angular -cf - . | tar -C "$w/web" -xf -
cp projects/cafe-shop-sdd/web/CLAUDE.md "$w/web/"
cat > "$w/.gitignore" <<'GI'
api/build/
api/.gradle/
api/bin/
api/uploads/
web/node_modules/
web/dist/
web/.angular/
.env
.env.*
CLAUDE.local.md
.claude/settings.local.json
GI
echo "$w"

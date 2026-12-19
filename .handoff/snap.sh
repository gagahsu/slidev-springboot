#!/bin/bash
# copy workspace (tracked + untracked, not ignored) into the repo's projects/cafe-shop-next
set -e
SRC=/tmp/claude-0/s/968037244478/scratchpad/next/cafe-shop
DST=/home/user/slidev-springboot/projects/cafe-shop-next
rm -rf "$DST"; mkdir -p "$DST/docs"
cd "$SRC"
git ls-files -co --exclude-standard | grep -v '^e2e/' | while read -r f; do mkdir -p "$DST/$(dirname "$f")"; cp "$f" "$DST/$f"; done
cp ../facts-a.md "$DST/docs/ai-runs.md"
# README 用自己的（工作區裡的是 create-next-app 產生的）：放在 repo 的 .handoff/cafe-shop-next-README.md
cp "${DST%/projects/*}/.handoff/cafe-shop-next-README.md" "$DST/README.md"
git log --format='%h %s' --reverse > "$DST/docs/git-log.txt"
# starter（ch02 的下載）：骨架 + 規格 + CLAUDE.md，還沒有功能
ST=/home/user/slidev-springboot/projects/cafe-shop-next-starter
rm -rf "$ST"; mkdir -p "$ST"
git archive 6aafd42 | tar -x -C "$ST"

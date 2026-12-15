#!/bin/bash
# usage: loop.sh <spec> <count> <prefix>  — fresh /next-task run per task, commit after each;
# stops as soon as a run ticks no task (it stopped to ask a question)
cd /tmp/claude-0/s/968037244478/scratchpad/next/cafe-shop
for i in $(seq 1 $2); do
  out=../$3-$i.txt
  before=$(grep -c '^- \[x\]' specs/$1/tasks.md)
  claude -p "/next-task $1" --permission-mode acceptEdits --allowedTools "Bash(npx prisma *)" "Bash(npm *)" "Bash(npx *)" "Bash(git status *)" "Bash(git diff *)" "Bash(git log *)" "Bash(cat *)" "Bash(ls *)" "Bash(node *)" "Bash(curl *)" --output-format json < /dev/null > $out 2>&1
  echo "exit=$?" >> $out
  after=$(grep -c '^- \[x\]' specs/$1/tasks.md)
  git add -A && git commit -qm "feat($1): next-task run $i（人工檢查後 commit）" || true
  [ "$after" -gt "$before" ] || { echo "STOPPED at run $i (no task ticked)" > ../$3-done.txt; exit 0; }
done
echo ALLDONE > ../$3-done.txt

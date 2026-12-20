#!/bin/bash
export PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-0/s/917185575760/scratchpad/next/pw
cd /tmp/claude-0/s/917185575760/scratchpad/next
bash loopj.sh 004-orders 10 rd015a
grep -q ALLDONE rd015a-done.txt || { echo STOP004 > ch15-loop-done.txt; exit; }
bash loopj.sh 006-admin 6 rd015b
grep -q ALLDONE rd015b-done.txt || { echo STOP006 > ch15-loop-done.txt; exit; }
bash loopj.sh 004-orders 1 rd015c
echo CH15LOOPDONE > ch15-loop-done.txt

<script setup lang="ts">
import { computed } from 'vue'
import { useFixedSteps } from '../lib/steps'
import Art from './Art.vue'

// loop course: ONE scene that stays on screen while the loop turns.
// Left: the task board (tasks.md). Middle: the five stations of one round. Right: what changed. Top: the meters the brakes watch.
// `terms` adds the program names. The story: two tasks; the first passes, the second is sent back once, then passes.
type Tone = 'add' | 'mod' | 'del' | 'note'
type Card = 'todo' | 'doing' | 'done'
interface Frame { cap: string, at: number, round: number, tries: number, cards: [Card, Card], bad?: boolean, fresh?: boolean, note?: string, changed: [Tone, string][] }
defineProps<{ terms?: boolean }>()

const stations = [
  { art: 'paper', name: '挑工作單', term: 'tasks.md' },
  { art: 'clerk', name: '小艾做', term: 'claude -p' },
  { art: 'machine', name: '試喝機', term: 'npm run check' },
  { art: 'teacher', name: '另一個人驗收', term: 'verifier' },
  { art: 'book', name: '蓋章存檔', term: 'git commit' },
]
const frames: Frame[] = [
  { cap: '開工：從工作單板上，挑第一張還沒打勾的', at: 0, round: 1, tries: 1, cards: ['doing', 'todo'], changed: [['note', '現在做：1 號']] },
  { cap: '叫一個「全新的」小艾來做：不記得昨天，只看工作單和說明書', at: 1, round: 1, tries: 1, cards: ['doing', 'todo'], fresh: true, changed: [['add', '新的對話'], ['add', '程式改了']] },
  { cap: '小艾說做完了？不算數。機器自己試喝一次', at: 2, round: 1, tries: 1, cards: ['doing', 'todo'], changed: [['note', '機器檢查：通過']] },
  { cap: '再找沒參與的人，拿著說明書對一遍', at: 3, round: 1, tries: 1, cards: ['doing', 'todo'], changed: [['note', '驗收：通過']] },
  { cap: '兩關都過，才由程式打勾、存檔，回到起點', at: 4, round: 1, tries: 1, cards: ['done', 'todo'], changed: [['add', '1 號打勾'], ['add', '存檔一次']] },
  { cap: '第 2 輪：挑下一張，再叫一個全新的小艾', at: 1, round: 2, tries: 1, cards: ['done', 'doing'], fresh: true, changed: [['mod', '輪數 1 → 2']] },
  { cap: '這次機器說不行：退件，把原因寫成字條', at: 2, round: 2, tries: 1, cards: ['done', 'doing'], bad: true, note: '漏了一種情況', changed: [['del', '沒過，不打勾'], ['add', '退件字條']] },
  { cap: '第 3 輪：同一張再做一次，新的小艾帶著字條開工', at: 1, round: 3, tries: 2, cards: ['done', 'doing'], fresh: true, note: '漏了一種情況', changed: [['mod', '同一張：第 2 次'], ['note', '滿 3 次就停，叫人']] },
  { cap: '兩關都過，打勾、存檔。板子上沒有工作單了：停', at: 4, round: 3, tries: 2, cards: ['done', 'done'], changed: [['add', '2 號打勾'], ['del', '字條丟掉'], ['note', '全部做完，停止']] },
]
const { local, live } = useFixedSteps(frames.length - 1)
const idx = computed(() => live.value ? local.value : frames.length - 1)
const f = computed(() => frames[idx.value])
const arrows = ['M139 58H167', 'M301 58H329', 'M397 118V149', 'M331 209H283', 'M149 209Q73 209 73 120']
const mark: Record<Tone, string> = { add: '+', mod: '~', del: '−', note: '·' }
const label: Record<Card, string> = { todo: '還沒做', doing: '進行中', done: '✓ 完成' }
</script>

<template>
  <div class="anim-stage ai-loop">
    <div class="meters">
      <div class="m"><small>第幾輪（最多 12）</small><b>{{ f.round }}</b></div>
      <div class="m" :class="{ warn: f.tries > 1 }"><small>這張試了幾次（最多 3）</small><b>{{ f.tries }}</b></div>
      <div class="m"><small>打勾的工作單</small><b>{{ f.cards.filter(c => c === 'done').length }} / 2</b></div>
    </div>
    <div class="board">
      <h4>工作單板</h4>
      <div v-for="(c, i) in f.cards" :key="i" class="card" :class="c"><b>{{ i + 1 }} 號</b><small>{{ label[c] }}</small></div>
      <div v-if="f.note" class="slip">退件：{{ f.note }}</div>
    </div>
    <div class="ring">
      <div v-for="(s, i) in stations" :key="i" class="st" :class="['p' + i, { on: f.at === i, bad: f.at === i && f.bad }]">
        <Art :name="s.art" size="44" />
        <b>{{ s.name }}</b>
        <em v-if="terms">{{ s.term }}</em>
        <i v-if="f.at === i && f.fresh" class="fresh">全新</i>
      </div>
      <svg class="arrows" viewBox="0 0 470 270" aria-hidden="true">
        <defs><marker id="al-h" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#9aa7ad" /></marker></defs>
        <path v-for="d in arrows" :key="d" class="a" :d="d" />
      </svg>
    </div>
    <aside class="changed">
      <h5>這一步改了什麼</h5>
      <ul><li v-for="(c, i) in f.changed" :key="idx + '-' + i" :class="c[0]"><span>{{ mark[c[0]] }}</span>{{ c[1] }}</li></ul>
    </aside>
    <p class="caption"><span>{{ idx + 1 }}</span>{{ f.cap }}</p>
  </div>
</template>

<style>
.slide .anim-stage.ai-loop { height: 400px; }
.ai-loop em, .ai-loop i { font-style: normal; }
.ai-loop .meters { position: absolute; left: 0; right: 0; top: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.ai-loop .m { display: flex; align-items: center; justify-content: space-between; padding: 6px 14px; border: 2px solid #d7dde0; border-radius: 12px; background: #fff; }
.ai-loop .m small { font-size: 13px; font-weight: 800; color: var(--c-ink-soft); }
.ai-loop .m b { font: 900 20px/1.2 var(--font-mono); color: #2b2b2b; }
.ai-loop .m.warn { border-color: #ff9600; background: #fff6e8; }
.ai-loop .board { position: absolute; left: 0; top: 58px; width: 150px; height: 280px; padding: 10px; box-sizing: border-box; border: 3px solid #d7dde0; border-radius: 14px; background: #fafcfd; }
.slide .ai-loop h4, .slide .ai-loop h5 { margin: 0 0 8px; font-size: 13px; font-weight: 900; color: var(--c-ink-soft); }
.ai-loop .card { margin-bottom: 8px; padding: 8px 10px; border: 2px solid #d7dde0; border-radius: 10px; background: #fff; transition: all .3s; }
.ai-loop .card b { display: block; font-size: 15px; font-weight: 900; color: #2b2b2b; }
.ai-loop .card small { font-size: 12.5px; font-weight: 800; color: #6f7c83; }
.ai-loop .card.doing { border-color: #1cb0f6; background: #e8f7ff; }
.ai-loop .card.done { border-color: var(--c-brand); background: #f1ffe4; }
.ai-loop .slip { padding: 8px 10px; background: #ffe98a; box-shadow: 2px 3px 0 #d9bd3f; transform: rotate(-2deg); font-size: 13px; font-weight: 900; color: #5a4a00; }
.ai-loop .ring { position: absolute; left: 172px; top: 58px; width: 470px; height: 280px; }
.ai-loop .arrows { position: absolute; left: 0; top: 0; width: 470px; height: 270px; fill: none; stroke: #9aa7ad; stroke-width: 3; }
.ai-loop .arrows .a { marker-end: url(#al-h); }
.ai-loop .arrows marker path { stroke: none; }
.ai-loop .st { position: absolute; z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; width: 130px; height: 114px; box-sizing: border-box; border: 3px solid #dfe6ea; border-radius: 16px; background: #fff; transition: border-color .3s, background .3s, box-shadow .3s; }
.ai-loop .st.on { border-color: #ffc800; background: #fff9db; box-shadow: 0 4px 0 #cd9f00; }
.ai-loop .st.bad { border-color: #ff4b4b; background: #fff0f0; box-shadow: 0 4px 0 #c62828; }
.ai-loop .st b { font-size: 14.5px; font-weight: 900; color: #2b2b2b; white-space: nowrap; }
.ai-loop .st em { padding: 0 7px; border-radius: 999px; background: #2f4550; color: #fff; font: 800 11px/1.7 var(--font-mono); white-space: nowrap; }
.ai-loop .fresh { position: absolute; right: -8px; top: -10px; padding: 1px 9px; border-radius: 999px; background: var(--c-brand); color: #fff; font-size: 12px; font-weight: 900; }
.ai-loop .p0 { left: 8px; top: 2px; } .ai-loop .p1 { left: 170px; top: 2px; } .ai-loop .p2 { left: 332px; top: 2px; }
.ai-loop .p3 { left: 332px; top: 152px; } .ai-loop .p4 { left: 150px; top: 152px; }
.ai-loop .changed { position: absolute; right: 0; top: 58px; width: 218px; height: 280px; padding: 10px 12px; box-sizing: border-box; border: 2px solid #d7dde0; border-radius: 16px; background: #fff; }
.ai-loop ul { margin: 0; padding: 0; list-style: none; }
.slide .ai-loop li { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; font-size: 14.5px; font-weight: 800; color: #2b2b2b; }
.ai-loop li span { display: grid; place-items: center; flex: none; width: 20px; height: 20px; border-radius: 6px; font: 900 14px/1 var(--font-mono); color: #fff; }
.ai-loop li.add span { background: var(--c-brand); } .ai-loop li.mod span { background: #ff9600; }
.ai-loop li.del span { background: #ff4b4b; } .ai-loop li.note span { background: #9aa7ad; }
</style>

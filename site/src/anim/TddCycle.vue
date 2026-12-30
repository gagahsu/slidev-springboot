<script setup lang="ts">
import { computed } from 'vue'
import { useFixedSteps } from '../lib/steps'
import Art from './Art.vue'

// tdd course: ONE scene for one rule (滿 300 折 30). Left: the exam sheet, answers written first by the owner.
// Middle: what the program does right now. Right: what changed. Top: the red / green / tidy lamps.
// `terms` shows the real code instead of the plain-words version.
type Tone = 'add' | 'mod' | 'del' | 'note'
type Lamp = 'off' | 'ok' | 'bad'
interface Frame { cap: string, phase: number, say: string, code: string, lamps: [Lamp, Lamp, Lamp], got: [string, string, string], changed: [Tone, string][] }
defineProps<{ terms?: boolean }>()

const phases = ['寫例子', '紅燈', '綠燈', '整理']
const rows = [['299', '299'], ['300', '270'], ['600', '570']]
const none: [string, string, string] = ['', '', '']
const right: [string, string, string] = ['299', '270', '570']
const frames: Frame[] = [
  { cap: '店長先寫考卷：三個例子，連答案一起寫好', phase: 0, say: '應付 ＝ 小計', code: 'return subtotal', lamps: ['off', 'off', 'off'], got: none, changed: [['add', '3 個例子'], ['note', '程式還沒動']] },
  { cap: '先考一次：兩題不會，是因為「還沒教折扣」。這個紅燈是對的', phase: 1, say: '應付 ＝ 小計', code: 'return subtotal', lamps: ['ok', 'bad', 'bad'], got: ['299', '300', '600'], changed: [['note', '確認紅燈的原因'], ['note', '299 本來就會對']] },
  { cap: '小艾只教剛好夠的：滿 300 減 30。再考一次，全對', phase: 2, say: '小計滿 300 → 減 30', code: 'subtotal >= 300\n  ? subtotal - 30\n  : subtotal', lamps: ['ok', 'ok', 'ok'], got: right, changed: [['add', '一條規則'], ['note', '考卷沒有動']] },
  { cap: '整理：數字取名字。做法變整齊，答案不變，所以還是全對', phase: 3, say: '滿「門檻」→ 減「折扣」', code: 'subtotal >= FULL\n  ? subtotal - OFF\n  : subtotal', lamps: ['ok', 'ok', 'ok'], got: right, changed: [['mod', '300、30 有名字了'], ['note', '考卷沒有動']] },
  { cap: '一個月後，有人不小心把「滿」改成「超過」：馬上亮紅燈', phase: 1, say: '「超過」門檻 → 減折扣', code: 'subtotal > FULL\n  ? subtotal - OFF\n  : subtotal', lamps: ['ok', 'bad', 'ok'], got: ['299', '300', '570'], changed: [['del', '少了一個等號'], ['note', '剛好 300 那題抓到了']] },
  { cap: '改回來，全對。這張考卷以後每次都會再考一遍', phase: 2, say: '滿「門檻」→ 減「折扣」', code: 'subtotal >= FULL\n  ? subtotal - OFF\n  : subtotal', lamps: ['ok', 'ok', 'ok'], got: right, changed: [['add', '等號補回來'], ['note', '下一條規則，再來一圈']] },
]
const { local, live } = useFixedSteps(frames.length - 1)
const idx = computed(() => live.value ? local.value : frames.length - 1)
const f = computed(() => frames[idx.value])
const mark: Record<Tone, string> = { add: '+', mod: '~', del: '−', note: '·' }
</script>

<template>
  <div class="anim-stage tdd-cycle">
    <div class="phases">
      <div v-for="(p, i) in phases" :key="p" class="ph" :class="['k' + i, { on: f.phase === i }]"><i />{{ p }}</div>
    </div>
    <div class="sheet">
      <h4>考卷：滿 300 折 30</h4>
      <div class="row head"><span>小計</span><span>答案</span><span>小艾算的</span></div>
      <div v-for="(r, i) in rows" :key="i" class="row" :class="f.lamps[i]">
        <span>{{ r[0] }}</span><b>{{ r[1] }}</b><em>{{ f.got[i] || '—' }}</em>
        <Art v-if="f.lamps[i] !== 'off'" :name="f.lamps[i] === 'ok' ? 'ok' : 'no'" size="24" />
      </div>
    </div>
    <div class="prog">
      <h4>小艾現在會的</h4>
      <Art name="clerk" size="76" />
      <pre v-if="terms">{{ f.code }}</pre>
      <b v-else :key="f.say">{{ f.say }}</b>
    </div>
    <aside class="changed">
      <h5>這一步改了什麼</h5>
      <ul><li v-for="(c, i) in f.changed" :key="idx + '-' + i" :class="c[0]"><span>{{ mark[c[0]] }}</span>{{ c[1] }}</li></ul>
    </aside>
    <p class="caption"><span>{{ idx + 1 }}</span>{{ f.cap }}</p>
  </div>
</template>

<style>
.slide .anim-stage.tdd-cycle { height: 390px; }
.tdd-cycle em, .tdd-cycle i { font-style: normal; }
.tdd-cycle .phases { position: absolute; left: 0; right: 0; top: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.tdd-cycle .ph { display: flex; align-items: center; justify-content: center; gap: 9px; padding: 8px; border: 2px solid #d7dde0; border-radius: 12px; background: #fff; font-size: 16px; font-weight: 900; color: #8a979d; transition: all .3s; }
.tdd-cycle .ph i { width: 14px; height: 14px; border-radius: 50%; background: #d7dde0; }
.tdd-cycle .ph.on { color: #2b2b2b; }
.tdd-cycle .k0.on { border-color: #ffc800; background: #fff9db; } .tdd-cycle .k0.on i { background: #ffc800; }
.tdd-cycle .k1.on { border-color: #ff4b4b; background: #fff0f0; } .tdd-cycle .k1.on i { background: #ff4b4b; }
.tdd-cycle .k2.on { border-color: var(--c-brand); background: #f1ffe4; } .tdd-cycle .k2.on i { background: var(--c-brand); }
.tdd-cycle .k3.on { border-color: #1cb0f6; background: #e8f7ff; } .tdd-cycle .k3.on i { background: #1cb0f6; }
.tdd-cycle .sheet, .tdd-cycle .prog, .tdd-cycle .changed { position: absolute; top: 62px; height: 262px; padding: 12px 14px; box-sizing: border-box; border: 2px solid #d7dde0; border-radius: 16px; background: #fff; }
.tdd-cycle .sheet { left: 0; width: 330px; }
.tdd-cycle .prog { left: 346px; width: 284px; display: flex; flex-direction: column; align-items: center; background: #fafcfd; }
.tdd-cycle .changed { right: 0; width: 220px; }
.slide .tdd-cycle h4, .slide .tdd-cycle h5 { align-self: flex-start; margin: 0 0 8px; font-size: 14px; font-weight: 900; color: var(--c-ink-soft); }
.tdd-cycle .row { display: grid; grid-template-columns: 70px 70px 90px 28px; align-items: center; height: 46px; margin-bottom: 7px; padding: 0 12px; border: 2px solid #e6ebee; border-radius: 10px; font: 800 18px/1 var(--font-mono); color: #2b2b2b; transition: all .3s; }
.tdd-cycle .row.head { height: 24px; margin-bottom: 4px; border-color: transparent; font: 800 13px/1 inherit; color: #6f7c83; }
.tdd-cycle .row.ok { border-color: var(--c-brand); background: #f1ffe4; }
.tdd-cycle .row.bad { border-color: #ff4b4b; background: #fff0f0; }
.tdd-cycle .prog > b { margin-top: 14px; padding: 12px 14px; border-radius: 12px; background: #fff; border: 2px solid #1cb0f6; font-size: 17px; font-weight: 900; color: #2b2b2b; text-align: center; }
.slide .tdd-cycle .prog pre { width: 100%; margin: 14px 0 0; padding: 12px 14px; box-sizing: border-box; border-radius: 12px; background: #2f4550; color: #fff; font: 700 14.5px/1.6 var(--font-mono); font-variant-ligatures: none; }
.tdd-cycle ul { margin: 0; padding: 0; list-style: none; }
.slide .tdd-cycle li { display: flex; align-items: center; gap: 8px; margin: 0 0 9px; font-size: 14.5px; font-weight: 800; color: #2b2b2b; }
.tdd-cycle li span { display: grid; place-items: center; flex: none; width: 20px; height: 20px; border-radius: 6px; font: 900 14px/1 var(--font-mono); color: #fff; }
.tdd-cycle li.add span { background: var(--c-brand); } .tdd-cycle li.mod span { background: #ff9600; }
.tdd-cycle li.del span { background: #ff4b4b; } .tdd-cycle li.note span { background: #9aa7ad; }
</style>

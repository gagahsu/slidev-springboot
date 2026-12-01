<script setup lang="ts">
import { animate } from 'motion'
import { computed, onMounted, ref, watch } from 'vue'
import { useFixedSteps } from '../lib/steps'
import Art from './Art.vue'

/**
 * Overview of frontend → backend → database with the Corner Café one-page site (basic-track project).
 * One persistent scene; every step changes one thing and a message chip travels along the top lane:
 *   1–5  load the coffee menu (GET → SELECT → rows → JSON → menu on screen)
 *   6–7  a reservation for 12 people is rejected by the backend (400), the database is not touched
 *   8–11 the corrected reservation is checked, INSERTed as no. 7 and answered with 201
 * Data matches specs/CAFE-SPEC.md and courses/mysql/sql/corner_cafe/seed.sql.
 */
type Zone = 'front' | 'back' | 'db'
interface Msg { from: Zone, to: Zone, text: string, kind: 'req' | 'res' | 'err' }
interface Frame {
  cap: string
  msg?: Msg
  active: Zone
  menu: boolean
  people?: number
  form: 'idle' | 'bad' | 'sent' | 'ok'
  rules?: 'bad' | 'ok'
  readRows?: boolean
  saved?: boolean
}

const frames: Frame[] = [
  { cap: '客人打開轉角咖啡的網站：畫面在前端，菜單和訂位資料都在資料庫', active: 'front', menu: false, form: 'idle' },
  { cap: '前端向後端要「咖啡」這一類的菜單', active: 'back', menu: false, form: 'idle', msg: { from: 'front', to: 'back', kind: 'req', text: 'GET /api/products?categoryId=1' } },
  { cap: '後端到資料庫去查：只要供應中的咖啡', active: 'db', menu: false, form: 'idle', readRows: true, msg: { from: 'back', to: 'db', kind: 'req', text: 'SELECT * FROM products WHERE …' } },
  { cap: '資料庫交回 4 筆資料', active: 'back', menu: false, form: 'idle', readRows: true, msg: { from: 'db', to: 'back', kind: 'res', text: '4 筆資料' } },
  { cap: '後端把資料整理成 JSON，交回前端', active: 'front', menu: false, form: 'idle', msg: { from: 'back', to: 'front', kind: 'res', text: '200 OK  [{"name":"美式咖啡","price":90}, …]' } },
  { cap: '前端把 JSON 排成菜單，客人看到的就是這個畫面', active: 'front', menu: true, form: 'idle' },
  { cap: '客人填好訂位按下送出，人數填了 12 位', active: 'back', menu: true, people: 12, form: 'sent', msg: { from: 'front', to: 'back', kind: 'req', text: 'POST /api/reservations  12 位' } },
  { cap: '後端照規則檢查：超過 8 位，退回去。資料庫完全沒被打擾', active: 'front', menu: true, people: 12, form: 'bad', rules: 'bad', msg: { from: 'back', to: 'front', kind: 'err', text: '400  一次最多預約 8 位' } },
  { cap: '客人改成 4 位，再送一次', active: 'back', menu: true, people: 4, form: 'sent', msg: { from: 'front', to: 'back', kind: 'req', text: 'POST /api/reservations  4 位' } },
  { cap: '規則都通過，後端請資料庫記下來', active: 'db', menu: true, people: 4, form: 'sent', rules: 'ok', msg: { from: 'back', to: 'db', kind: 'req', text: 'INSERT INTO reservations …' } },
  { cap: '資料庫寫進新的一筆，編號 7', active: 'back', menu: true, people: 4, form: 'sent', rules: 'ok', saved: true, msg: { from: 'db', to: 'back', kind: 'res', text: '存好了，編號 7' } },
  { cap: '前端顯示訂位成功。前端負責問，後端負責答，資料庫負責記', active: 'front', menu: true, people: 4, form: 'ok', rules: 'ok', saved: true, msg: { from: 'back', to: 'front', kind: 'res', text: '201 Created  編號 7' } },
]

const menu = [['美式咖啡', 90], ['拿鐵', 120], ['卡布奇諾', 120], ['手沖單品', 160]] as const
const reservations = [[5, '李志明', 3, '15:30'], [6, '黃小華', 8, '19:00']] as const
const rules = ['人數 1～8 位', '30 天內的日期', '營業時段']

const { local, animated } = useFixedSteps(frames.length - 1)
const f = computed(() => frames[Math.min(local.value, frames.length - 1)])

/** x of each zone's centre on the message lane (stage is 876px wide) */
const X: Record<Zone, number> = { front: 159, back: 445, db: 724 }
const STAGE_W = 876
const chip = ref<HTMLElement>()
const arrow = computed(() => {
  const m = f.value.msg
  return !m ? '' : X[m.to] > X[m.from] ? '→' : '←'
})

let prev = -1
function move(k: number) {
  const m = frames[Math.min(k, frames.length - 1)].msg
  const el = chip.value
  if (!el || !m) { prev = k; return }
  // keep the whole chip on the stage: long messages near the edges are pushed inwards
  const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0
  const clamp = (x: number) => Math.min(Math.max(x, w / 2), STAGE_W - w / 2)
  const forward = k === prev + 1
  if (forward && animated()) animate(el, { x: [clamp(X[m.from]), clamp(X[m.to])] }, { duration: 1.1, ease: 'easeInOut' })
  else animate(el, { x: clamp(X[m.to]) }, { duration: 0 })
  prev = k
}
onMounted(() => {
  move(local.value)
  watch(local, move, { flush: 'post' })
})
</script>

<template>
  <div class="anim-stage cafe-stack">
    <div class="lane" />
    <i v-for="z in (['front', 'back', 'db'] as Zone[])" :key="z" class="stop" :class="{ on: f.active === z }" :style="{ left: `${X[z]}px` }" />
    <div ref="chip" class="chip-pos">
      <span class="chip" :class="[f.msg?.kind, { off: !f.msg }]">
        <template v-if="f.msg && arrow === '←'">← </template>{{ f.msg?.text || '　' }}<template v-if="f.msg && arrow === '→'"> →</template>
      </span>
    </div>

    <!-- 前端 -->
    <section class="zone front" :class="{ on: f.active === 'front' }">
      <header><b>前端</b><small>Angular｜客人看到的店面</small></header>
      <div class="browser">
        <div class="bar"><i /><i /><i /><span>cornercafe.tw</span></div>
        <p class="sub">菜單：咖啡</p>
        <div class="menu">
          <div v-for="[name, price] in menu" :key="name" class="item" :class="{ loading: !f.menu }">
            <template v-if="f.menu"><span>{{ name }}</span><b>{{ price }}</b></template>
            <template v-else>載入中…</template>
          </div>
        </div>
        <p class="sub">線上訂位</p>
        <div class="form">
          <span>人數</span>
          <em :class="{ bad: f.form === 'bad' }">{{ f.people ?? '　' }}</em>
          <button type="button" tabindex="-1">送出</button>
        </div>
        <p class="note" :class="f.form">
          <template v-if="f.form === 'bad'">一次最多預約 8 位</template>
          <template v-else-if="f.form === 'ok'">訂位成功！編號 7</template>
          <template v-else>　</template>
        </p>
      </div>
    </section>

    <!-- 後端 -->
    <section class="zone back" :class="{ on: f.active === 'back' }">
      <header><b>後端</b><small>Java + Spring Boot｜吧台</small></header>
      <div class="worker"><Art name="clerk" size="62" /><span>處理請求、照規則做事</span></div>
      <div class="rules">
        <p>訂位規則</p>
        <div v-for="(r, i) in rules" :key="r" class="rule">
          <span>{{ r }}</span>
          <b :class="f.rules === 'bad' && i === 0 ? 'x' : f.rules ? 'v' : ''">{{ f.rules === 'bad' && i === 0 ? '✗' : f.rules ? '✓' : '' }}</b>
        </div>
      </div>
    </section>

    <!-- 資料庫 -->
    <section class="zone db" :class="{ on: f.active === 'db' }">
      <header><b>資料庫</b><small>MySQL｜店裡的帳本</small></header>
      <div class="table">
        <p>products（咖啡）</p>
        <div v-for="([name, price], i) in menu" :key="name" class="row" :class="{ read: f.readRows }">
          <span>{{ i + 1 }}</span><span>{{ name }}</span><span>{{ price }}</span>
        </div>
      </div>
      <div class="table">
        <p>reservations</p>
        <div v-for="[id, name, people, time] in reservations" :key="id" class="row">
          <span>{{ id }}</span><span>{{ name }}</span><span>{{ people }} 位 {{ time }}</span>
        </div>
        <div class="row new" :class="{ off: !f.saved, fresh: f.saved && local >= 10 && local <= 11 && f.active !== 'front' }">
          <span>7</span><span>林小安</span><span>4 位 18:30</span>
        </div>
      </div>
    </section>

    <p class="caption"><span>{{ local + 1 }}</span>{{ f.cap }}</p>
  </div>
</template>

<style>
.cafe-stack .lane { position: absolute; left: 159px; width: 565px; top: 21px; border-top: 3px dashed #d4d4d4; }
.cafe-stack .stop { position: absolute; top: 15px; width: 15px; height: 15px; margin-left: -7.5px; border-radius: 50%; background: #d4d4d4; transition: background-color .3s, transform .3s; }
.cafe-stack .stop.on { background: #ff9600; transform: scale(1.25); }
.cafe-stack .chip-pos { position: absolute; left: 0; top: 4px; z-index: 2; }
.cafe-stack .chip { display: inline-block; transform: translateX(-50%); padding: 4px 12px; border: 2px solid; border-radius: 999px; font-family: var(--font-mono, ui-monospace, monospace); font-size: 13px; font-weight: 800; white-space: nowrap; box-shadow: 0 3px 0 rgb(0 0 0 / .12); }
.cafe-stack .chip.req { border-color: var(--c-blue); background: var(--c-blue-soft); color: var(--c-blue-dark); }
.cafe-stack .chip.res { border-color: var(--c-brand); background: #f1ffe4; color: var(--c-brand-dark); }
.cafe-stack .chip.err { border-color: #ff4b4b; background: #fff1f1; color: #d33131; }
.cafe-stack .chip.off { visibility: hidden; }

.slide .anim-stage.cafe-stack { height: 396px; }
.cafe-stack .zone { position: absolute; top: 46px; height: 306px; padding: 8px 12px; border: 3px solid #e5e5e5; border-radius: 18px; background: #fff; transition: border-color .3s, box-shadow .3s; }
.cafe-stack .zone.front { left: 0; width: 318px; }
.cafe-stack .zone.back { left: 340px; width: 210px; }
.cafe-stack .zone.db { left: 572px; width: 304px; }
.cafe-stack .zone.front.on { border-color: var(--c-blue); box-shadow: 0 4px 0 var(--c-blue-dark); }
.cafe-stack .zone.back.on { border-color: var(--c-brand); box-shadow: 0 4px 0 var(--c-brand-dark); }
.cafe-stack .zone.db.on { border-color: #ce82ff; box-shadow: 0 4px 0 #a568cc; }
.cafe-stack header { display: flex; flex-direction: column; margin-bottom: 6px; line-height: 1.25; }
.cafe-stack header b { white-space: nowrap; font-size: 19px; font-weight: 900; color: #2b2b2b; }
.cafe-stack header small { color: var(--c-ink-soft); font-size: 12.5px; font-weight: 700; }
.cafe-stack .off { visibility: hidden; }

.cafe-stack .browser { border: 2px solid #d4d4d4; border-radius: 10px; overflow: hidden; }
.cafe-stack .bar { display: flex; align-items: center; gap: 4px; padding: 4px 8px; background: #f2f2f2; }
.cafe-stack .bar i { width: 8px; height: 8px; border-radius: 50%; background: #c9c9c9; }
.cafe-stack .bar span { margin-left: 8px; padding: 0 10px; border-radius: 6px; background: #fff; color: var(--c-ink-soft); font-size: 11.5px; }
.cafe-stack .browser .sub { margin: 5px 10px 3px; font-size: 12.5px; font-weight: 900; color: #6b4226; }
.cafe-stack .menu { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; padding: 0 10px; }
.cafe-stack .item { display: flex; justify-content: space-between; align-items: center; height: 28px; padding: 0 8px; border-radius: 7px; background: #fbf3ea; font-size: 13px; font-weight: 800; color: #4a3020; }
.cafe-stack .item b { color: #b5651d; }
.cafe-stack .item.loading { justify-content: center; background: #f2f2f2; color: #b0b0b0; font-weight: 700; }
.cafe-stack .form { display: flex; align-items: center; gap: 8px; padding: 0 10px; font-size: 13px; font-weight: 800; color: #4a3020; }
.cafe-stack .form em { width: 48px; padding: 2px 8px; border: 2px solid #d4d4d4; border-radius: 6px; font-style: normal; text-align: center; transition: border-color .3s; }
.cafe-stack .form em.bad { border-color: #ff4b4b; color: #d33131; }
.cafe-stack .form button { margin-left: auto; padding: 2px 14px; border: 0; border-radius: 6px; background: #6b4226; color: #fff; font: inherit; font-weight: 900; }
.cafe-stack .note { margin: 4px 10px 6px; padding: 2px 8px; border-radius: 6px; font-size: 12.5px; font-weight: 900; }
.cafe-stack .note.bad { background: #fff1f1; color: #d33131; }
.cafe-stack .note.ok { background: #f1ffe4; color: var(--c-brand-dark); }

.cafe-stack .worker { display: flex; align-items: center; gap: 8px; color: var(--c-ink-soft); font-size: 13px; font-weight: 800; }
.cafe-stack .rules { margin-top: 10px; padding: 8px 10px; border-radius: 10px; background: #f7f7f7; }
.cafe-stack .rules p { margin: 0 0 4px; font-size: 13px; font-weight: 900; color: #2b2b2b; }
.cafe-stack .rule { display: flex; justify-content: space-between; padding: 3px 0; font-size: 13px; font-weight: 700; color: var(--c-ink); }
.cafe-stack .rule b { width: 18px; text-align: center; }
.cafe-stack .rule b.v { color: var(--c-brand-dark); }
.cafe-stack .rule b.x { color: #d33131; }

.cafe-stack .table { margin-bottom: 8px; }
.cafe-stack .table p { margin: 0 0 3px; font-family: var(--font-mono, ui-monospace, monospace); font-size: 12.5px; font-weight: 800; color: #7a4fa0; }
.cafe-stack .row { display: grid; grid-template-columns: 22px 1fr 96px; padding: 2px 8px; border-bottom: 1px solid #eee; font-size: 12.5px; font-weight: 700; color: var(--c-ink); transition: background-color .3s; }
.cafe-stack .row span:first-child { color: var(--c-muted); }
.cafe-stack .row.read { background: #faf2ff; }
.cafe-stack .row.new { background: #f1ffe4; font-weight: 900; }
.cafe-stack .row.new.fresh { animation: cafe-fresh .8s ease-out 2; }
@keyframes cafe-fresh { 50% { background: #c9f7a0; } }
</style>

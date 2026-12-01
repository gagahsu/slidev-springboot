<script setup lang="ts">
import { computed } from 'vue'
import { useFixedSteps } from '../lib/steps'
import Art from './Art.vue'

// ch22 story (Corner Café back room).
//   mode="lost": the storekeeper keeps a delivery in his head; after closing time it is gone,
//                so the café needs a storeroom with a stock ledger (= database).
//   mode="room": barista -> back-room counter -> storekeeper -> storeroom and back. `terms` adds the
//                programming names (前端 / Spring MVC / Spring JDBC / 資料庫).
const props = defineProps<{ mode?: 'lost' | 'room', terms?: boolean }>()
const lost = computed(() => props.mode === 'lost')
const { local, live } = useFixedSteps(lost.value ? 3 : 4)
const at = (n: number) => !live.value || local.value >= n
const captions = computed(() => lost.value
  ? ['咖啡師請倉管記下今天進的貨，倉管先記在腦子裡', '打烊了，店裡關燈', '隔天咖啡師來問，倉管已經想不起來', '所以要有倉庫和庫存簿：寫下來放進去，關燈也不會不見']
  : ['後場有櫃台、倉管，最裡面是倉庫', '咖啡師到後場櫃台：「我要查 3 號原物料的庫存」', '櫃台店員把事情交給倉管，倉管走進倉庫', '倉管從庫存簿找出那一項的資料', '資料一路交回到咖啡師手上'])
// where the card is in "room" mode: 0 hidden, 3 at the storeroom, 4 back at the barista
const cardPos = computed(() => !live.value ? 'teacher' : local.value >= 4 ? 'teacher' : local.value >= 3 ? 'cabinet' : 'none')
const runnerIn = computed(() => live.value && (local.value === 2 || local.value === 3))
</script>

<template>
  <div v-if="lost" class="anim-stage storeroom lost" :class="{ night: live && local === 1 }">
    <div class="who t"><Art name="you" size="78" /><b>咖啡師</b></div>
    <i class="say s1" :class="{ off: live && local !== 0 }">「今天進了 12 瓶燕麥奶，請記一下」</i>
    <i class="say s2" :class="{ off: !(live && local === 2) }">「燕麥奶還有幾瓶？」</i>
    <div class="who c"><Art name="staff" size="78" /><b>倉管</b></div>
    <div class="think" :class="{ off: live && local >= 1 }"><Art name="card" size="46" /><span>燕麥奶<br>12 瓶</span><em>記在腦子裡</em></div>
    <i class="say s3" :class="{ off: !(live && local === 2) }">「……我忘了」</i>
    <div class="moon" :class="{ off: !(live && local === 1) }">打烊 · 關燈</div>
    <div class="room" :class="{ off: !at(3) }">
      <Art name="cabinet" size="96" />
      <b>倉庫</b>
      <div class="kept"><Art name="card" size="40" /><span>燕麥奶 · 12 瓶</span></div>
    </div>
    <p class="caption"><span>{{ local + 1 }}</span>{{ captions[local] }}</p>
  </div>
  <div v-else class="anim-stage storeroom flow">
    <div class="zone z1" :class="{ hot: live && (local === 1 || local === 4) }">
      <Art name="you" size="74" /><b>咖啡師</b><em v-if="terms">前端</em>
    </div>
    <i class="arrow a1" :class="{ on: at(1) }" />
    <div class="zone z2" :class="{ hot: live && (local === 1 || local === 2) }">
      <Art name="clerk" size="74" /><b>後場櫃台</b><em v-if="terms">Spring MVC</em>
    </div>
    <i class="arrow a2" :class="{ on: at(2) }" />
    <div class="zone z3" :class="{ hot: live && (local === 2 || local === 3), gone: runnerIn }">
      <Art name="staff" size="74" /><b>倉管</b><em v-if="terms">Spring JDBC</em>
    </div>
    <i class="arrow a3" :class="{ on: at(2) }" />
    <div class="zone z4" :class="{ hot: live && (local === 2 || local === 3) }">
      <Art name="cabinet" size="74" /><b>倉庫</b><em v-if="terms">資料庫</em>
      <span v-if="runnerIn" class="inside"><Art name="staff" size="40" /></span>
    </div>
    <i class="say ask" :class="{ off: !(live && local === 1) }">「我要查 3 號原物料」</i>
    <div class="card" :class="cardPos"><Art name="card" size="44" /><span>3 號 · 焦糖糖漿</span></div>
    <p class="caption"><span>{{ local + 1 }}</span>{{ captions[local] }}</p>
  </div>
</template>

<style>
.storeroom .off { visibility: hidden; }
.storeroom i { font-style: normal; font-weight: 900; }
.storeroom b { font-size: 15px; font-weight: 900; color: #2b2b2b; }
.storeroom .say { position: absolute; padding: 6px 12px; border: 2px solid var(--c-blue); border-radius: 14px 14px 14px 2px; background: #fff; font-size: 15px; white-space: nowrap; }

/* lost */
.storeroom.lost { transition: background-color .5s; border-radius: 20px; }
.storeroom.lost.night { background: #2f4550; }
.storeroom.lost.night b { color: #fff; }
.storeroom.lost .who { position: absolute; top: 96px; display: flex; flex-direction: column; align-items: center; gap: 2px; width: 110px; }
.storeroom.lost .t { left: 20px; }
.storeroom.lost .c { left: 400px; }
.storeroom.lost .s1, .storeroom.lost .s2 { left: 60px; top: 40px; }
.storeroom.lost .s3 { left: 430px; top: 40px; border-color: #ff4b4b; }
.storeroom.lost .think { position: absolute; left: 500px; top: 26px; display: flex; align-items: center; gap: 6px; padding: 6px 14px 6px 8px; border: 2px dashed #ce82ff; border-radius: 22px; background: #faf2ff; font-size: 14px; font-weight: 800; line-height: 1.35; transition: opacity .4s; }
.storeroom.lost .think em { position: absolute; left: 50%; bottom: -24px; transform: translateX(-50%); color: #7d3fb0; font-size: 12.5px; font-style: normal; font-weight: 900; white-space: nowrap; }
.storeroom.lost .moon { position: absolute; left: 50%; top: 20px; transform: translateX(-50%); padding: 4px 18px; border-radius: 999px; background: #ffc800; color: #5c4700; font-size: 16px; font-weight: 900; }
.storeroom.lost .room { position: absolute; right: 16px; top: 46px; display: flex; flex-direction: column; align-items: center; gap: 2px; width: 190px; padding: 12px 0 10px; border: 3px solid var(--c-brand); border-radius: 20px; box-shadow: 0 4px 0 var(--c-brand-dark); background: #f1ffe4; }
.storeroom.lost .kept { display: flex; align-items: center; gap: 4px; font-size: 13.5px; font-weight: 900; color: var(--c-brand-dark); }

/* flow */
.storeroom.flow .zone { position: absolute; top: 70px; display: flex; flex-direction: column; align-items: center; gap: 2px; width: 150px; height: 150px; padding-top: 14px; border: 3px solid var(--c-line); border-radius: 20px; box-shadow: 0 4px 0 var(--c-line); background: #fff; transition: border-color .3s, box-shadow .3s, background-color .3s; }
.storeroom.flow .zone.hot { border-color: var(--c-blue); box-shadow: 0 4px 0 var(--c-blue-dark); background: #f2fbff; }
.storeroom.flow .z1 { left: 0; } .storeroom.flow .z2 { left: 242px; } .storeroom.flow .z3 { left: 484px; } .storeroom.flow .z4 { left: 726px; }
.storeroom.flow .z3.gone > .art { opacity: .25; }
.storeroom.flow .zone em { position: absolute; bottom: -34px; left: 50%; transform: translateX(-50%); padding: 2px 12px; border-radius: 999px; background: #2f4550; color: #fff; font: 800 13px/1.6 var(--font-mono); font-style: normal; white-space: nowrap; }
.storeroom.flow .inside { position: absolute; right: -6px; top: 48px; }
.storeroom.flow .arrow { position: absolute; top: 142px; width: 70px; height: 6px; border-radius: 3px; background: var(--c-line); transition: background-color .3s; }
.storeroom.flow .arrow.on { background: var(--c-blue); }
.storeroom.flow .a1 { left: 161px; } .storeroom.flow .a2 { left: 403px; } .storeroom.flow .a3 { left: 645px; }
.storeroom.flow .ask { left: 40px; top: 18px; }
.storeroom.flow .card { position: absolute; top: 14px; display: flex; align-items: center; gap: 4px; padding: 2px 12px 2px 4px; border: 2px solid var(--c-brand); border-radius: 12px; background: #f1ffe4; font-size: 14px; font-weight: 900; color: var(--c-brand-dark); white-space: nowrap; transition: left .8s cubic-bezier(.2, .8, .2, 1), opacity .3s; }
.storeroom.flow .card.none { left: 736px; opacity: 0; }
.storeroom.flow .card.cabinet { left: 736px; opacity: 1; }
.storeroom.flow .card.teacher { left: 4px; opacity: 1; }
</style>

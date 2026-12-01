<script setup lang="ts">
import { useFixedSteps } from '../lib/steps'
import Art from './Art.vue'

// ch37 story (café back room): the same supply appears on three different papers. The registration slip the
// barista fills in (Request DTO), the master page kept in the storeroom (PO) and the stock report
// handed back (Response DTO, no ID number). The section chief (Service) copies between them.
defineProps<{ terms?: boolean }>()
const { local, live } = useFixedSteps(3)
const at = (n: number) => !live.value || local.value >= n
const captions = ['新品登記單：只有填的人知道的事，沒有編號', '庫存簿正本：每一欄都有，留在倉庫不外流', '放在吧台的庫存報表：有編號和庫存狀態，合約編號不印', '三張紙各有用途；在它們之間抄寫的人是店長']
</script>

<template>
  <div class="anim-stage paper-trail">
    <div class="paper req">
      <h4><Art name="form" size="26" />登記單<em v-if="terms">Request DTO</em></h4>
      <p><span>品名</span><b>全脂牛奶</b></p>
      <p><span>合約編號</span><b>G202405001</b></p>
      <p><span>庫存</span><b>85</b></p>
      <small>咖啡師 → 櫃台</small>
    </div>
    <div class="arrow a1" :class="{ off: !at(1) }">→</div>
    <div class="paper po" :class="{ off: !at(1) }">
      <h4><Art name="book" size="26" />庫存簿正本<em v-if="terms">PO</em></h4>
      <p><span>編號</span><b>1</b></p>
      <p><span>品名</span><b>全脂牛奶</b></p>
      <p class="secret"><span>合約編號</span><b>G202405001</b></p>
      <p><span>庫存</span><b>85</b></p>
      <small>只在倉庫和倉管之間</small>
    </div>
    <div class="arrow a2" :class="{ off: !at(2) }">→</div>
    <div class="paper res" :class="{ off: !at(2) }">
      <h4><Art name="doc" size="26" />庫存報表<em v-if="terms">Response DTO</em></h4>
      <p><span>編號</span><b>1</b></p>
      <p><span>品名</span><b>全脂牛奶</b></p>
      <p><span>庫存</span><b>85</b></p>
      <p><span>庫存狀態</span><b>充足</b></p>
      <small>櫃台 → 吧台</small>
    </div>
    <div class="chief" :class="{ off: !at(3) }">
      <Art name="teacher" size="46" /><b>店長負責在三張紙之間抄寫<em v-if="terms">Service</em></b>
    </div>
    <p class="caption"><span>{{ local + 1 }}</span>{{ captions[local] }}</p>
  </div>
</template>

<style>
.paper-trail .off { visibility: hidden; }
.slide .paper-trail h4 { display: flex; align-items: center; gap: 6px; margin: 0 0 6px; font-size: 16px; font-weight: 900; color: #2b2b2b; white-space: nowrap; }
.paper-trail em { margin-left: 4px; padding: 0 8px; border-radius: 999px; background: #2f4550; color: #fff; font: 800 12px/1.7 var(--font-mono); font-style: normal; white-space: nowrap; }
.paper-trail .paper { position: absolute; top: 4px; width: 252px; padding: 12px 14px; border: 3px solid; border-radius: 18px; }
.paper-trail .paper p { display: flex; justify-content: space-between; gap: 8px; margin: 0; padding: 2px 0; border-bottom: 1.5px dashed rgba(0,0,0,.14); font-size: 14.5px; font-weight: 800; line-height: 1.75; }
.paper-trail .paper span { color: var(--c-ink-soft); }
.paper-trail .paper b { font-family: var(--font-mono); color: #2b2b2b; }
.paper-trail .paper small { display: block; margin-top: 6px; font-size: 12.5px; font-weight: 900; }
.paper-trail .req { left: 0; border-color: #ff9600; box-shadow: 0 4px 0 #cd7900; background: #fff8ec; }
.paper-trail .req small { color: #cd7900; }
.paper-trail .po { left: 312px; border-color: #ce82ff; box-shadow: 0 4px 0 #a568cc; background: #faf2ff; }
.paper-trail .po small { color: #7d3fb0; }
.paper-trail .po .secret { background: #ffe1e1; border-radius: 6px; padding: 2px 6px; margin: 0 -6px; }
.paper-trail .po .secret b { color: #d33131; }
.paper-trail .res { right: 0; border-color: var(--c-brand); box-shadow: 0 4px 0 var(--c-brand-dark); background: #f1ffe4; }
.paper-trail .res small { color: var(--c-brand-dark); }
.paper-trail .arrow { position: absolute; top: 76px; width: 60px; text-align: center; font-size: 30px; font-weight: 900; color: #9aa7ad; }
.paper-trail .a1 { left: 252px; }
.paper-trail .a2 { left: 564px; }
.paper-trail .chief { position: absolute; left: 50%; top: 226px; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; padding: 4px 20px; border: 3px solid #1cb0f6; border-radius: 18px; background: #e8f7ff; }
.paper-trail .chief b { font-size: 15.5px; font-weight: 900; color: #1378a8; white-space: nowrap; }
</style>

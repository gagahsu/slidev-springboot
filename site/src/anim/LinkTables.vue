<script setup lang="ts">
import { useFixedSteps } from '../lib/steps'

// ch29 story (café back room): a restock slip lists who delivered; each restock item carries the number of
// the slip it belongs to (foreign key). mode="many": restock slips and tags (冷藏, 急件) are linked
// through a third table that only holds pairs of numbers.
const props = defineProps<{ mode?: 'one' | 'many', terms?: boolean }>()
const many = props.mode === 'many'
const { local, live } = useFixedSteps(3)
const at = (n: number) => !live.value || local.value >= n
const captions = many
  ? ['一張進貨單可以貼很多個標籤，一個標籤也可以貼在很多張進貨單上', '編號寫在哪一邊都不對：一格只能寫一個編號', '所以多準備一張「對照表」，每一列記一組「進貨單編號＋標籤編號」', '綠野牧場的進貨單（1 號）貼了兩個標籤：看對照表裡 1 號的那兩列']
  : ['後場有兩本簿子：進貨單，和每一個品項的進貨明細', '每一筆進貨明細，都多一格「進貨單編號」，寫著它屬於哪一張進貨單', '從進貨單這邊看：1 號進貨單，有很多筆進貨明細', '從進貨明細這邊看：每一筆，只屬於一張進貨單']
</script>

<template>
  <div class="anim-stage link-tables" :class="{ many }">
    <div class="tb left">
      <h4>進貨單<em v-if="terms">Restock</em></h4>
      <div class="hd"><span>編號</span><span>供應商</span></div>
      <div class="r" :class="{ hit: at(many ? 3 : 2) }"><span>1</span><span>綠野牧場</span></div>
      <div class="r"><span>2</span><span>甜蜜糖漿行</span></div>
      <p v-if="!many" class="side" :class="{ off: !at(2) }">一張 → 多筆<em v-if="terms">@OneToMany</em></p>
    </div>
    <div v-if="many" class="tb mid" :class="{ off: !at(2) }">
      <h4>對照表<em v-if="terms">@JoinTable</em></h4>
      <div class="hd"><span>進貨單編號</span><span>標籤編號</span></div>
      <div class="r" :class="{ hit: at(3) }"><span>1</span><span>1</span></div>
      <div class="r" :class="{ hit: at(3) }"><span>1</span><span>2</span></div>
      <div class="r"><span>2</span><span>1</span></div>
      <p class="side">多 ↔ 多<em v-if="terms">@ManyToMany</em></p>
    </div>
    <div class="tb right">
      <h4>{{ many ? '標籤' : '進貨明細' }}<em v-if="terms">{{ many ? 'Tag' : 'RestockItem' }}</em></h4>
      <template v-if="many">
        <div class="hd"><span>編號</span><span>名稱</span></div>
        <div class="r" :class="{ hit: at(3) }"><span>1</span><span>冷藏</span></div>
        <div class="r" :class="{ hit: at(3) }"><span>2</span><span>急件</span></div>
        <p class="warn" :class="{ off: !(live && local === 1) }">進貨單編號要寫幾號？1 號和 2 號都貼了冷藏…</p>
      </template>
      <template v-else>
        <div class="hd c4"><span>編號</span><span>品名</span><span>數量</span><span class="fk" :class="{ off: !at(1) }">進貨單編號<em v-if="terms">外鍵</em></span></div>
        <div class="r c4" :class="{ hit: at(2) }"><span>1</span><span>全脂牛奶</span><span>24</span><span class="fk" :class="{ off: !at(1) }">1</span></div>
        <div class="r c4" :class="{ hit: at(2) }"><span>2</span><span>燕麥奶</span><span>12</span><span class="fk" :class="{ off: !at(1) }">1</span></div>
        <div class="r c4"><span>3</span><span>焦糖糖漿</span><span>6</span><span class="fk" :class="{ off: !at(1) }">2</span></div>
        <p class="side" :class="{ off: !at(3) }">每一筆 → 一張<em v-if="terms">@ManyToOne</em></p>
      </template>
    </div>
    <p class="caption"><span>{{ local + 1 }}</span>{{ captions[local] }}</p>
  </div>
</template>

<style>
.link-tables em { margin-left: 6px; padding: 0 8px; border-radius: 999px; background: #2f4550; color: #fff; font: 800 12px/1.7 var(--font-mono); font-style: normal; white-space: nowrap; }
.link-tables .off { visibility: hidden; }
.link-tables .tb { position: absolute; top: 4px; padding: 10px 12px 12px; border: 3px solid #ce82ff; border-radius: 18px; background: #faf2ff; box-shadow: 0 4px 0 #a568cc; }
.link-tables .left { left: 0; width: 250px; }
.link-tables .right { right: 0; width: 520px; border-color: #1cb0f6; background: #e8f7ff; box-shadow: 0 4px 0 #1378a8; }
.link-tables.many .left { width: 230px; }
.link-tables.many .right { width: 250px; }
.link-tables .mid { left: 262px; width: 320px; border-color: #ffc800; background: #fff9db; box-shadow: 0 4px 0 #cd9f00; }
.slide .link-tables h4 { margin: 0 0 6px; font-size: 16px; font-weight: 900; color: #2b2b2b; white-space: nowrap; }
.link-tables .hd, .link-tables .r { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 2px 10px; font-size: 14.5px; font-weight: 800; white-space: nowrap; }
.link-tables .c4 { grid-template-columns: 44px 84px 50px 1fr; }
.link-tables .hd { color: #5d6b74; font-size: 13px; }
.link-tables .r { margin-top: 5px; border: 2px solid #dfe6ea; border-radius: 10px; background: #fff; color: #2b2b2b; transition: border-color .3s, background-color .3s; }
.link-tables .r.hit { border-color: var(--c-brand); background: #f1ffe4; }
.link-tables .fk { color: #cd7900; font-weight: 900; }
.link-tables .side { margin: 10px 0 0; font-size: 14.5px; font-weight: 900; color: #2b2b2b; white-space: nowrap; }
.link-tables .warn { margin: 10px 0 0; font-size: 13.5px; font-weight: 900; color: #c62828; line-height: 1.5; }
</style>

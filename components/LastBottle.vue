<!-- Slidev 舊版投影片（index.md）用：沒有這個檔案時，<LastBottle> 會被 unplugin-icons 當成 Line Awesome 的 la/st-bottle 圖示，build 失敗。
     內容沿用新網站的動畫（site/src/anim/LastBottle.vue）。 -->
<script setup lang="ts">
import LastBottle from '../site/src/anim/LastBottle.vue'
</script>

<template>
  <LastBottle v-bind="$attrs" />
</template>

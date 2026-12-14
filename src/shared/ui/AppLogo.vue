<template>
  <a class="brand" href="#" @click.prevent="$emit('home')"
    ><span class="brand-mark">К</span
    ><span class="brand-copy"
      ><strong>Каталог обучения</strong
      ><small>База проектов и материалов</small></span
    ></a
  >
</template>
<script setup lang="ts">
defineEmits(["home"]);
</script>

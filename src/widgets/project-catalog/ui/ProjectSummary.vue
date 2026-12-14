<template>
  <div class="catalog-summary">
    <div>
      <h2>Все проекты</h2>
      <p>Подборка обучающих решений и практических инструментов</p>
    </div>
    <n-tag round :bordered="false">{{ count }} проектов</n-tag>
  </div>
</template>

<script setup lang="ts">
import { NTag } from "naive-ui";

defineProps<{ count: number }>();
</script>

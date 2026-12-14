<template>
  <div class="toolbar-card">
    <n-input
      :value="query"
      size="large"
      clearable
      placeholder="Поиск по названию, теме, материалу или описанию..."
      @update:value="emit('update:query', $event)"
    >
      <template #prefix>⌕</template>
    </n-input>
    <div class="filter-row">
      <n-select
        :value="typeFilter"
        clearable
        placeholder="Все типы"
        :options="typeOptions"
        @update:value="emit('update:typeFilter', $event)"
      />
      <n-select
        :value="groupFilter"
        clearable
        placeholder="Все группы"
        :options="groupOptions"
        @update:value="emit('update:groupFilter', $event)"
      />
      <n-button quaternary @click="emit('reset')">Сбросить фильтры</n-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { NButton, NInput, NSelect } from "naive-ui";

defineProps<{
  query: string;
  typeFilter: string | null;
  groupFilter: string | null;
  typeOptions: { label: string; value: string }[];
  groupOptions: { label: string; value: string }[];
}>();

const emit = defineEmits<{
  "update:query": [value: string];
  "update:typeFilter": [value: string | null];
  "update:groupFilter": [value: string | null];
  reset: [];
}>();
</script>

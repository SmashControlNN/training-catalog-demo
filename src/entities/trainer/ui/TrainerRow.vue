<template>
  <div class="reference-row trainer-row">
    <div>
      <strong>{{ trainer.name }}</strong>
      <small>Автор обучающих решений</small>
    </div>
    <span class="usage">
      Проекты <b>{{ trainer.projects }}</b> Материалы
      <b>{{ trainer.materials }}</b>
    </span>
    <div class="reference-actions">
      <n-button
        quaternary
        circle
        aria-label="Редактировать тренера"
        title="Редактировать"
        @click="emit('edit', trainer)"
      >
        ✎
      </n-button>
      <n-button
        quaternary
        circle
        type="error"
        aria-label="Удалить тренера"
        :disabled="trainer.projects > 0 || trainer.materials > 0"
        :title="
          trainer.projects || trainer.materials
            ? 'Сначала удалите связи с проектами и материалами'
            : 'Удалить тренера'
        "
        @click="emit('delete', trainer)"
      >
        ×
      </n-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { NButton } from "naive-ui";
import type { Trainer } from "../model/types";

defineProps<{ trainer: Trainer }>();
const emit = defineEmits<{
  edit: [trainer: Trainer];
  delete: [trainer: Trainer];
}>();
</script>

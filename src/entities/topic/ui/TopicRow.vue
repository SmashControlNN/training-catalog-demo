<template>
  <div class="reference-row">
    <div>
      <strong>{{ topic.title }}</strong>
      <small>{{ topic.id.toUpperCase() }}</small>
    </div>
    <span class="group-label">{{ topic.group }}</span>
    <div class="keyword-list">{{ topic.keywords.join(" · ") }}</div>
    <span class="usage">
      Проекты <b>{{ topic.projects }}</b> Материалы <b>{{ topic.materials }}</b>
    </span>
    <div class="reference-actions">
      <n-button
        quaternary
        circle
        aria-label="Редактировать тему"
        title="Редактировать"
        @click="emit('edit', topic)"
      >
        ✎
      </n-button>
      <n-button
        quaternary
        circle
        type="error"
        aria-label="Удалить тему"
        :disabled="topic.projects > 0 || topic.materials > 0"
        :title="
          topic.projects || topic.materials
            ? 'Сначала отвяжите тему от проектов и материалов'
            : 'Удалить тему'
        "
        @click="emit('delete', topic)"
      >
        ×
      </n-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { NButton } from "naive-ui";
import type { Topic } from "../model/types";

defineProps<{ topic: Topic }>();
const emit = defineEmits<{
  edit: [topic: Topic];
  delete: [topic: Topic];
}>();
</script>

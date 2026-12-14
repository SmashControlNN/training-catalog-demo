<template>
  <div class="list-toolbar">
    <n-input
      v-model:value="topicQuery"
      clearable
      placeholder="Найти тему или ключевое слово..."
    />
    <n-select
      v-model:value="topicGroup"
      clearable
      placeholder="Все группы"
      :options="groupOptions"
    />
  </div>
  <div class="reference-list">
    <TopicRow
      v-for="topic in filteredTopics"
      :key="topic.id"
      :topic="topic"
      @edit="emit('edit', $event)"
      @delete="emit('delete', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { NInput, NSelect } from "naive-ui";
import { useTopics } from "../../../entities/topic/model/topics";
import TopicRow from "../../../entities/topic/ui/TopicRow.vue";
import type { Topic } from "../../../entities/topic/model/types";
import { groups } from "../../../shared/config/groups";

const emit = defineEmits<{
  edit: [topic: Topic];
  delete: [topic: Topic];
}>();

const { topics } = useTopics();
const topicQuery = ref("");
const topicGroup = ref<string | null>(null);
const groupOptions = groups.map((label) => ({ label, value: label }));

const filteredTopics = computed(() =>
  topics.value.filter(
    (topic) =>
      (topic.title + " " + topic.keywords.join(" "))
        .toLowerCase()
        .includes(topicQuery.value.toLowerCase()) &&
      (!topicGroup.value || topic.group === topicGroup.value),
  ),
);
</script>

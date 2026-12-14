<template>
  <div class="list-toolbar">
    <n-input
      v-model:value="trainerQuery"
      clearable
      placeholder="Найти тренера..."
    />
  </div>
  <div class="reference-list">
    <TrainerRow
      v-for="trainer in filteredTrainers"
      :key="trainer.id"
      :trainer="trainer"
      @edit="emit('edit', $event)"
      @delete="emit('delete', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { NInput } from "naive-ui";
import { useTrainers } from "../../../entities/trainer/model/trainers";
import TrainerRow from "../../../entities/trainer/ui/TrainerRow.vue";
import type { Trainer } from "../../../entities/trainer/model/types";

const emit = defineEmits<{
  edit: [trainer: Trainer];
  delete: [trainer: Trainer];
}>();
const { trainers } = useTrainers();
const trainerQuery = ref("");
const filteredTrainers = computed(() =>
  trainers.value.filter((trainer) =>
    trainer.name.toLowerCase().includes(trainerQuery.value.toLowerCase()),
  ),
);
</script>

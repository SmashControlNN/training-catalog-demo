<template>
  <section>
    <SectionHeader
      eyebrow="ЕДИНЫЙ СПРАВОЧНИК"
      title="Тренеры"
      subtitle="Тренеры из этого списка доступны как авторы проектов и материалов."
      button="Добавить тренера"
      @action="openNewTrainer"
    />
    <TrainersList @edit="openEditTrainer" @delete="handleDeleteTrainer" />
    <n-alert class="note" :bordered="false" type="info">
      ⓘ Тренера нельзя удалить, пока он указан автором проекта или материала.
    </n-alert>
    <TrainerFormModal
      v-model:visible="showTrainerForm"
      :trainer="trainerBeingEdited"
      :loading="isSavingTrainer"
      @submit="handleTrainerSubmit"
    />
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { NAlert, useMessage } from "naive-ui";
import SectionHeader from "../../../shared/ui/SectionHeader.vue";
import TrainersList from "../../../widgets/trainers-list/ui/TrainersList.vue";
import TrainerFormModal from "../../../features/trainer-manage/ui/TrainerFormModal.vue";
import { useTrainers } from "../../../entities/trainer/model/trainers";
import type { Trainer } from "../../../entities/trainer/model/types";
import { useProjects } from "../../../entities/project/model/projects";

const showTrainerForm = ref(false);
const isSavingTrainer = ref(false);
const trainerBeingEdited = ref<Trainer | null>(null);
const { addTrainer, editTrainer, removeTrainer } = useTrainers();
const { loadProjects } = useProjects();
const message = useMessage();

function openNewTrainer() {
  trainerBeingEdited.value = null;
  showTrainerForm.value = true;
}

function openEditTrainer(trainer: Trainer) {
  trainerBeingEdited.value = trainer;
  showTrainerForm.value = true;
}

async function handleTrainerSubmit(name: string) {
  isSavingTrainer.value = true;
  try {
    if (trainerBeingEdited.value) {
      await editTrainer(trainerBeingEdited.value.id, name);
      await loadProjects();
      message.success("Тренер обновлён");
    } else {
      await addTrainer(name);
      message.success("Тренер добавлен");
    }
    showTrainerForm.value = false;
    trainerBeingEdited.value = null;
  } catch (error) {
    console.error("Failed to save trainer", error);
    message.error(
      error instanceof Error ? error.message : "Не удалось сохранить тренера.",
    );
  } finally {
    isSavingTrainer.value = false;
  }
}

async function handleDeleteTrainer(trainer: Trainer) {
  if (!window.confirm(`Удалить тренера «${trainer.name}»?`)) return;
  try {
    await removeTrainer(trainer.id);
    message.success("Тренер удалён");
  } catch (error) {
    console.error("Failed to delete trainer", error);
    message.error(
      error instanceof Error ? error.message : "Не удалось удалить тренера.",
    );
  }
}
</script>

<template>
  <n-modal
    :show="visible"
    preset="card"
    :title="project ? 'Редактировать проект' : 'Новый проект'"
    style="width: 760px"
    @update:show="emit('update:visible', $event)"
  >
    <n-form label-placement="top">
      <n-grid :cols="2" :x-gap="16">
        <n-form-item-gi label="Название проекта" span="2">
          <n-input
            id="project-title"
            v-model:value="form.title"
            maxlength="160"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Тип проекта">
          <n-select
            id="project-type"
            v-model:value="form.type"
            :options="availableTypeOptions"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Тематическая группа">
          <n-select
            id="project-group"
            v-model:value="form.group"
            :options="groupOptions"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Статус">
          <n-select
            id="project-status"
            v-model:value="form.status"
            :options="statusOptions"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Продолжительность">
          <n-input
            id="project-duration"
            v-model:value="form.duration"
            placeholder="Например, 1 день"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Аудитория" span="2">
          <n-input id="project-audience" v-model:value="form.audience" />
        </n-form-item-gi>
        <n-form-item-gi label="Описание для участников" span="2">
          <n-input
            id="project-participant-description"
            v-model:value="form.participantDescription"
            type="textarea"
            :autosize="{ minRows: 3, maxRows: 8 }"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Методическое описание" span="2">
          <n-input
            id="project-methodologist-description"
            v-model:value="form.methodologistDescription"
            type="textarea"
            :autosize="{ minRows: 5, maxRows: 12 }"
            placeholder="Методика, логика программы, форматы работы и рекомендации ведущему"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Цели проекта" span="2">
          <n-input
            id="project-goals"
            v-model:value="form.goals"
            type="textarea"
            :autosize="{ minRows: 3, maxRows: 8 }"
            placeholder="Каждую цель можно указать с новой строки"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Руководитель проекта">
          <n-input id="project-manager" v-model:value="form.projectManager" />
        </n-form-item-gi>
        <n-form-item-gi label="Ведущий методолог">
          <n-input
            id="project-lead-methodologist"
            v-model:value="form.leadMethodologist"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Связанные темы" span="2">
          <n-select
            id="project-topics"
            v-model:value="form.topicIds"
            multiple
            filterable
            clearable
            :options="topicOptions"
            placeholder="Выберите темы проекта"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Авторы программы" span="2">
          <n-select
            id="project-authors"
            v-model:value="form.authorIds"
            multiple
            filterable
            clearable
            :options="trainerOptions"
            placeholder="Выберите авторов из справочника"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Тренеры проекта" span="2">
          <n-select
            id="project-trainers"
            v-model:value="form.trainerIds"
            multiple
            filterable
            clearable
            :options="trainerOptions"
            placeholder="Выберите тренеров из справочника"
          />
        </n-form-item-gi>
      </n-grid>
    </n-form>
    <template #footer>
      <div class="modal-actions">
        <n-button :disabled="loading" @click="emit('update:visible', false)">
          Отмена
        </n-button>
        <n-button type="primary" :loading="loading" @click="handleSubmit">
          {{ project ? "Сохранить изменения" : "Создать проект" }}
        </n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from "vue";
import {
  NButton,
  NForm,
  NFormItemGi,
  NGrid,
  NInput,
  NModal,
  NSelect,
  useMessage,
} from "naive-ui";
import type { Topic } from "../../../entities/topic/model/types";
import type { Trainer } from "../../../entities/trainer/model/types";
import type {
  ProjectDetails,
  ProjectStatus,
  ProjectType,
  ProjectWritePayload,
} from "../../../entities/project/model/types";

const props = defineProps<{
  visible: boolean;
  loading: boolean;
  groups: string[];
  typeOptions: { label: string; value: ProjectType }[];
  topics: Topic[];
  trainers: Trainer[];
  project: ProjectDetails | null;
}>();

const emit = defineEmits<{
  "update:visible": [value: boolean];
  submit: [project: ProjectWritePayload];
}>();

const message = useMessage();
const groupOptions = computed(() => {
  const groups = [...props.groups];
  if (props.project?.group && !groups.includes(props.project.group)) {
    groups.push(props.project.group);
  }
  return groups.map((label) => ({ label, value: label }));
});
const topicOptions = computed(() =>
  props.topics.map((topic) => ({ label: topic.title, value: topic.id })),
);
const trainerOptions = computed(() =>
  props.trainers.map((trainer) => ({ label: trainer.name, value: trainer.id })),
);
const availableTypeOptions = computed(() => {
  const options = [...props.typeOptions];
  if (
    props.project?.type &&
    !options.some((option) => option.value === props.project?.type)
  ) {
    options.push({ label: props.project.type, value: props.project.type });
  }
  return options;
});
const statusOptions = [
  { label: "Черновик", value: "draft" },
  { label: "Опубликован", value: "published" },
  { label: "В архиве", value: "archived" },
];
const form = reactive({
  title: "",
  type: props.typeOptions[0]?.value ?? "Тренинг",
  group: props.groups[0] ?? "",
  status: "draft" as ProjectStatus,
  participantDescription: "",
  methodologistDescription: "",
  goals: "",
  audience: "",
  duration: "",
  projectManager: "",
  leadMethodologist: "",
  topicIds: [] as string[],
  authorIds: [] as string[],
  trainerIds: [] as string[],
});

watch(
  () => [props.visible, props.project] as const,
  ([visible, project]) => {
    if (visible) populateForm(project);
    else resetForm();
  },
  { immediate: true },
);

function populateForm(project: ProjectDetails | null) {
  form.title = project?.title ?? "";
  form.type = project?.type ?? props.typeOptions[0]?.value ?? "Тренинг";
  form.group = project?.group ?? props.groups[0] ?? "";
  form.status = project?.status ?? "draft";
  form.participantDescription = project?.participantDescription ?? "";
  form.methodologistDescription = project?.methodologistDescription ?? "";
  form.goals = project?.goals ?? "";
  form.audience = project?.audience ?? "";
  form.duration = project?.duration ?? "";
  form.projectManager = project?.projectManager ?? "";
  form.leadMethodologist = project?.leadMethodologist ?? "";
  form.topicIds = project?.topics.map((topic) => topic.id) ?? [];
  form.authorIds =
    project?.trainers
      .filter((trainer) => trainer.role === "author")
      .map((trainer) => trainer.id) ?? [];
  form.trainerIds =
    project?.trainers
      .filter((trainer) => trainer.role === "trainer")
      .map((trainer) => trainer.id) ?? [];
}

function resetForm() {
  populateForm(null);
}

function handleSubmit() {
  if (props.loading) return;
  if (!form.title.trim()) {
    message.warning("Введите название проекта");
    return;
  }
  if (!form.type || !form.group) {
    message.warning("Выберите тип проекта и тематическую группу");
    return;
  }

  emit("submit", {
    title: form.title.trim(),
    type: form.type,
    group: form.group,
    status: form.status,
    participantDescription: form.participantDescription.trim(),
    methodologistDescription: form.methodologistDescription.trim(),
    goals: form.goals.trim(),
    audience: form.audience.trim(),
    duration: form.duration.trim(),
    projectManager: form.projectManager.trim(),
    leadMethodologist: form.leadMethodologist.trim(),
    topicIds: [...form.topicIds],
    authorIds: [...form.authorIds],
    trainerIds: [...form.trainerIds],
  });
}
</script>

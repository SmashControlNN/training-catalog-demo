<template>
  <n-modal
    :show="visible"
    preset="card"
    :title="material ? 'Редактировать материал' : 'Новый материал'"
    style="width: 620px"
    @update:show="emit('update:visible', $event)"
  >
    <n-form label-placement="top">
      <n-grid :cols="2" :x-gap="16">
        <n-form-item-gi label="Название" span="2">
          <n-input
            id="material-title"
            v-model:value="form.title"
            maxlength="160"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Тип материала">
          <n-select
            id="material-type"
            v-model:value="form.type"
            :options="typeOptions"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Статус">
          <n-select
            id="material-status"
            v-model:value="form.status"
            :options="statusOptions"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Описание" span="2">
          <n-input
            id="material-description"
            v-model:value="form.description"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 6 }"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Ссылка или путь к файлу" span="2">
          <n-input
            id="material-url"
            v-model:value="form.url"
            placeholder="https://... или путь к материалу"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Заметки" span="2">
          <n-input
            id="material-notes"
            v-model:value="form.notes"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 5 }"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Темы" span="2">
          <n-select
            id="material-topics"
            v-model:value="form.topicIds"
            multiple
            filterable
            clearable
            :options="topicOptions"
          />
        </n-form-item-gi>
        <n-form-item-gi label="Авторы и тренеры" span="2">
          <n-select
            id="material-trainers"
            v-model:value="form.trainerIds"
            multiple
            filterable
            clearable
            :options="trainerOptions"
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
          {{ material ? "Сохранить изменения" : "Добавить материал" }}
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
import type {
  Material,
  MaterialWritePayload,
} from "../../../entities/material/model/types";
import type { Topic } from "../../../entities/topic/model/types";
import type { Trainer } from "../../../entities/trainer/model/types";

const props = defineProps<{
  visible: boolean;
  loading: boolean;
  projectId: string;
  material: Material | null;
  topics: Topic[];
  trainers: Trainer[];
}>();
const emit = defineEmits<{
  "update:visible": [value: boolean];
  submit: [material: Omit<MaterialWritePayload, "projectId">];
}>();

const message = useMessage();
const defaultTypeOptions = [
  "Презентация",
  "Сценарий",
  "Упражнение",
  "Методологические материалы",
  "Чек-лист",
  "Шаблон",
  "Ссылка",
];
const typeOptions = computed(() => {
  const values = [...defaultTypeOptions];
  if (props.material?.type && !values.includes(props.material.type)) {
    values.push(props.material.type);
  }
  return values.map((value) => ({ label: value, value }));
});
const statusOptions = [
  { label: "Активный", value: "active" },
  { label: "В архиве", value: "archived" },
];
const topicOptions = computed(() =>
  props.topics.map((topic) => ({ label: topic.title, value: topic.id })),
);
const trainerOptions = computed(() =>
  props.trainers.map((trainer) => ({ label: trainer.name, value: trainer.id })),
);
const form = reactive({
  title: "",
  type: defaultTypeOptions[0],
  description: "",
  url: "",
  notes: "",
  status: "active" as Material["status"],
  topicIds: [] as string[],
  trainerIds: [] as string[],
});

watch(
  () => [props.visible, props.material] as const,
  ([visible, material]) => {
    if (visible) populateForm(material);
    else resetForm();
  },
  { immediate: true },
);

function populateForm(material: Material | null) {
  form.title = material?.title ?? "";
  form.type = material?.type ?? defaultTypeOptions[0];
  form.description = material?.description ?? "";
  form.url = material?.url ?? "";
  form.notes = material?.notes ?? "";
  form.status = material?.status ?? "active";
  form.topicIds = material
    ? props.topics
        .filter((topic) => material.topics.includes(topic.title))
        .map((topic) => topic.id)
    : [];
  form.trainerIds = material
    ? props.trainers
        .filter((trainer) => material.authors.includes(trainer.name))
        .map((trainer) => trainer.id)
    : [];
}

function resetForm() {
  populateForm(null);
}

function handleSubmit() {
  if (props.loading) return;
  if (!form.title.trim()) {
    message.warning("Введите название материала");
    return;
  }
  emit("submit", {
    title: form.title.trim(),
    type: form.type,
    description: form.description.trim(),
    url: form.url.trim(),
    notes: form.notes.trim(),
    status: form.status,
    topicIds: [...form.topicIds],
    trainerIds: [...form.trainerIds],
  });
}
</script>

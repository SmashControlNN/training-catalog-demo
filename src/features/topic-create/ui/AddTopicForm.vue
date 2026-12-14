<template>
  <n-modal
    v-model:show="showModal"
    preset="card"
    :title="topic ? 'Редактировать тему' : 'Новая тема'"
    style="width: 520px"
    @cancel="handleCancel"
  >
    <n-form
      ref="formRef"
      label-placement="top"
      :rules="rules"
      :model="form"
      @submit="handleSubmit"
    >
      <n-form-item label="Название темы" path="title">
        <n-input
          id="topic-title"
          v-model:value="form.title"
          placeholder="Например, Обратная связь подчинённому"
        />
      </n-form-item>
      <n-form-item label="Тематическая группа" path="group">
        <n-select
          id="topic-group"
          v-model:value="form.group"
          :options="groupOptions"
          placeholder="Выберите группу"
        />
      </n-form-item>
      <n-form-item label="Ключевые слова" path="keywords">
        <n-input
          id="topic-keywords"
          v-model:value="form.keywords"
          type="textarea"
          placeholder="Например, фидбек, развитие беседа, обратная связь"
        />
        <span class="form-hint">
          Вводите слова через запятую. Они помогут находить тему по смыслу.
        </span>
      </n-form-item>
    </n-form>
    <template #footer>
      <div class="modal-footer">
        <n-button @click="handleCancel">Отмена</n-button>
        <n-button type="primary" :loading="loading" @click="handleSubmit">
          {{ topic ? "Сохранить изменения" : "Создать тему" }}
        </n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import {
  NButton,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSelect,
  useMessage,
} from "naive-ui";
import type {
  AddTopicFormSubmitPayload,
  AddTopicFormValues,
} from "../model/add-topic-form.model";
import type { Topic } from "../../../entities/topic/model/types";
import {
  initialAddTopicFormValues,
  parseKeywords,
} from "../model/add-topic-form.model";

interface Props {
  groups: string[];
  topic?: Topic | null;
  visible?: boolean;
  loading?: boolean;
}

interface Emits {
  (event: "submit", payload: AddTopicFormSubmitPayload): void;
  (event: "cancel"): void;
  (event: "update:visible", value: boolean): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();
const formRef = ref<InstanceType<typeof NForm> | null>(null);
const showModal = ref(!!props.visible);
const message = useMessage();
const form = reactive<AddTopicFormValues>({ ...initialAddTopicFormValues });
const groupOptions = computed(() => {
  const groups = [...props.groups];
  if (props.topic?.group && !groups.includes(props.topic.group)) {
    groups.push(props.topic.group);
  }
  return groups.map((group) => ({ label: group, value: group }));
});

const rules = {
  title: [
    {
      required: true,
      message: "Введите название темы",
      trigger: ["input", "blur"],
    },
  ],
  group: [
    {
      required: true,
      message: "Выберите тематическую группу",
      trigger: ["input", "blur"],
    },
  ],
  keywords: [
    {
      required: true,
      message: "Добавьте хотя бы одно ключевое слово",
      trigger: ["input", "blur"],
    },
  ],
};

watch(
  () => [props.visible, props.topic] as const,
  ([visible, topic]) => {
    showModal.value = visible ?? false;
    if (visible && topic) {
      form.title = topic.title;
      form.group = topic.group;
      form.keywords = topic.keywords.join(", ");
    } else if (!visible || !topic) {
      resetForm();
    }
  },
  { immediate: true },
);

watch(showModal, (value) => {
  emit("update:visible", value);
});

function handleCancel() {
  resetForm();
  showModal.value = false;
  emit("cancel");
}

function handleSubmit() {
  if (!formRef.value || props.loading) return;

  formRef.value.validate((errors) => {
    if (errors) {
      message.warning("Проверьте заполнение формы");
      return;
    }

    emit("submit", {
      title: form.title.trim(),
      group: form.group.trim(),
      keywords: parseKeywords(form.keywords),
    });
  });
}

function resetForm() {
  form.title = initialAddTopicFormValues.title;
  form.group = initialAddTopicFormValues.group;
  form.keywords = initialAddTopicFormValues.keywords;
}
</script>

<style scoped>
.form-hint {
  display: block;
  margin-top: 6px;
  color: #8b95a7;
  font-size: 10px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}
</style>

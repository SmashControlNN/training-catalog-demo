<template>
  <n-modal
    :show="visible"
    preset="card"
    :title="trainer ? 'Редактировать тренера' : 'Новый тренер'"
    style="width: 480px"
    @update:show="emit('update:visible', $event)"
  >
    <n-form label-placement="top">
      <n-form-item label="Имя тренера">
        <n-input
          id="trainer-name"
          v-model:value="name"
          maxlength="120"
          placeholder="Например, Иванова Елена"
        />
      </n-form-item>
    </n-form>
    <template #footer>
      <div class="modal-actions">
        <n-button :disabled="loading" @click="emit('update:visible', false)">
          Отмена
        </n-button>
        <n-button type="primary" :loading="loading" @click="handleSubmit">
          {{ trainer ? "Сохранить изменения" : "Добавить тренера" }}
        </n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import {
  NButton,
  NForm,
  NFormItem,
  NInput,
  NModal,
  useMessage,
} from "naive-ui";
import type { Trainer } from "../../../entities/trainer/model/types";

const props = defineProps<{
  visible: boolean;
  loading: boolean;
  trainer: Trainer | null;
}>();
const emit = defineEmits<{
  "update:visible": [value: boolean];
  submit: [name: string];
}>();

const message = useMessage();
const name = ref("");

watch(
  () => [props.visible, props.trainer] as const,
  ([visible, trainer]) => {
    name.value = visible ? (trainer?.name ?? "") : "";
  },
  { immediate: true },
);

function handleSubmit() {
  if (props.loading) return;
  const trimmedName = name.value.trim();
  if (!trimmedName) {
    message.warning("Введите имя тренера");
    return;
  }
  emit("submit", trimmedName);
}
</script>

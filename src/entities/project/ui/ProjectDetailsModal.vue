<template>
  <n-modal
    :show="!!project"
    preset="card"
    :title="details?.title ?? project?.title"
    class="project-details-modal"
    @update:show="handleVisibilityChange"
  >
    <n-spin :show="loading">
      <n-alert v-if="loadError" type="error" :bordered="false">
        {{ loadError }}
        <n-button text type="primary" @click="loadDetails">Повторить</n-button>
      </n-alert>
      <div v-else-if="details" class="details">
        <div class="detail-title-row">
          <n-tag :bordered="false">{{ details.type }}</n-tag>
          <n-tag :bordered="false" :type="statusTagType">
            {{ statusLabel }}
          </n-tag>
          <span class="group-label">{{ details.group }}</span>
        </div>

        <section class="detail-section">
          <h3>Описание для участников</h3>
          <p>
            {{ details.participantDescription || "Описание не заполнено." }}
          </p>
        </section>

        <div class="detail-grid">
          <span
            >Аудитория<strong>{{
              details.audience || "Не указана"
            }}</strong></span
          >
          <span
            >Продолжительность<strong>{{
              details.duration || "Не указана"
            }}</strong></span
          >
          <span
            >Руководитель проекта<strong>{{
              details.projectManager || "Не указан"
            }}</strong></span
          >
          <span
            >Ведущий методолог<strong>{{
              details.leadMethodologist || "Не указан"
            }}</strong></span
          >
        </div>

        <section class="detail-section">
          <h3>Методическое описание</h3>
          <p class="preserve-lines">
            {{
              details.methodologistDescription ||
              "Методическое описание не заполнено."
            }}
          </p>
        </section>

        <section class="detail-section">
          <h3>Цели проекта</h3>
          <p class="preserve-lines">
            {{ details.goals || "Цели не указаны." }}
          </p>
        </section>

        <section class="detail-section">
          <h3>Темы проекта</h3>
          <div class="tag-list">
            <n-tag
              v-for="topic in details.topics"
              :key="topic.id"
              size="small"
              :bordered="false"
            >
              {{ topic.title }} · {{ topic.group }}
            </n-tag>
            <span v-if="!details.topics.length" class="form-hint">
              Темы не выбраны
            </span>
          </div>
        </section>

        <section class="detail-section">
          <h3>Авторы и участники</h3>
          <div class="tag-list">
            <n-tag
              v-for="trainer in details.trainers"
              :key="`${trainer.id}-${trainer.role}`"
              size="small"
              :bordered="false"
            >
              {{ trainer.name }} · {{ trainerRoleLabel(trainer.role) }}
            </n-tag>
            <span v-if="!details.trainers.length" class="form-hint">
              Тренеры не назначены
            </span>
          </div>
        </section>

        <section class="detail-section">
          <div class="materials-heading">
            <h3>
              Методические материалы
              <n-tag size="small">{{ details.materials.length }}</n-tag>
            </h3>
            <n-button type="primary" size="small" @click="emit('add-material')">
              Добавить материал
            </n-button>
          </div>
          <div v-if="details.materials.length" class="material-list">
            <article
              v-for="material in details.materials"
              :key="material.id"
              class="material-card"
            >
              <div class="material-heading">
                <div>
                  <n-tag size="small" :bordered="false">{{
                    material.type
                  }}</n-tag>
                  <n-tag
                    v-if="material.status === 'archived'"
                    size="small"
                    type="warning"
                    :bordered="false"
                  >
                    В архиве
                  </n-tag>
                  <h4>{{ material.title }}</h4>
                </div>
                <div class="material-actions">
                  <n-button
                    quaternary
                    circle
                    aria-label="Редактировать материал"
                    @click="emit('edit-material', material)"
                  >
                    ✎
                  </n-button>
                  <n-button
                    quaternary
                    circle
                    type="error"
                    aria-label="Удалить материал"
                    @click="emit('delete-material', material.id)"
                  >
                    ×
                  </n-button>
                </div>
              </div>
              <p>{{ material.description || "Описание не добавлено." }}</p>
              <a
                v-if="safeMaterialUrl(material.url)"
                :href="safeMaterialUrl(material.url) ?? undefined"
                target="_blank"
                rel="noopener noreferrer"
              >
                Открыть материал ↗
              </a>
              <p v-if="material.notes" class="material-notes">
                Заметки: {{ material.notes }}
              </p>
              <small v-if="material.authors.length">
                Авторы: {{ material.authors.join(", ") }}
              </small>
              <div v-if="material.topics.length" class="tag-list">
                <n-tag
                  v-for="topic in material.topics"
                  :key="topic"
                  size="small"
                  :bordered="false"
                >
                  {{ topic }}
                </n-tag>
              </div>
            </article>
          </div>
          <n-empty v-else description="Материалы ещё не добавлены" />
        </section>

        <div class="detail-actions">
          <n-button
            type="error"
            secondary
            @click="emit('delete-project', details.id)"
          >
            Удалить проект
          </n-button>
          <div>
            <n-button @click="emit('close')">Закрыть</n-button>
            <n-button type="primary" @click="emit('edit-project', details)">
              Редактировать проект
            </n-button>
          </div>
        </div>
      </div>
    </n-spin>
  </n-modal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  NAlert,
  NButton,
  NEmpty,
  NModal,
  NSpin,
  NTag,
  useMessage,
} from "naive-ui";
import { fetchProject } from "../api/project-api";
import type {
  Project,
  ProjectDetails,
  ProjectMaterial,
  ProjectTrainer,
} from "../model/types";

const props = defineProps<{
  project: Project | null;
  refreshKey: number;
}>();
const emit = defineEmits<{
  close: [];
  "edit-project": [project: ProjectDetails];
  "delete-project": [id: string];
  "add-material": [];
  "edit-material": [material: ProjectMaterial];
  "delete-material": [id: string];
}>();

const message = useMessage();
const details = ref<ProjectDetails | null>(null);
const loading = ref(false);
const loadError = ref("");
const statusLabels = {
  draft: "Черновик",
  published: "Опубликован",
  archived: "В архиве",
} as const;
const statusLabel = computed(() =>
  details.value ? statusLabels[details.value.status] : "",
);
const statusTagType = computed(() => {
  if (details.value?.status === "published") return "success";
  if (details.value?.status === "archived") return "warning";
  return "default";
});
let requestSequence = 0;

watch(
  () => [props.project?.id, props.refreshKey] as const,
  () => void loadDetails(),
  { immediate: true },
);

async function loadDetails() {
  const projectId = props.project?.id;
  requestSequence += 1;
  const currentRequest = requestSequence;
  if (!projectId) {
    details.value = null;
    loadError.value = "";
    return;
  }
  loading.value = true;
  loadError.value = "";
  try {
    const result = await fetchProject(projectId);
    if (currentRequest === requestSequence) details.value = result;
  } catch (error) {
    if (currentRequest !== requestSequence) return;
    console.error("Failed to load project details", error);
    loadError.value =
      error instanceof Error ? error.message : "Не удалось загрузить проект.";
    message.error(loadError.value);
  } finally {
    if (currentRequest === requestSequence) loading.value = false;
  }
}

function handleVisibilityChange(visible: boolean) {
  if (!visible) emit("close");
}

function trainerRoleLabel(role: ProjectTrainer["role"]) {
  const labels: Record<ProjectTrainer["role"], string> = {
    author: "автор",
    trainer: "тренер",
    manager: "руководитель",
    methodologist: "методолог",
  };
  return labels[role];
}

function safeMaterialUrl(value: string) {
  if (!value.trim()) return null;
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}
</script>

<style scoped>
.project-details-modal {
  width: min(880px, calc(100vw - 32px));
}

.detail-title-row,
.tag-list,
.material-actions,
.detail-actions,
.detail-actions > div,
.materials-heading,
.material-heading {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-title-row,
.tag-list {
  flex-wrap: wrap;
}

.details {
  display: grid;
  gap: 18px;
}

.detail-section h3,
.materials-heading h3 {
  margin: 0 0 9px;
  font-size: 13px;
}

.detail-section p {
  margin: 0;
  color: #647087;
  font-size: 12px;
  line-height: 1.7;
}

.detail-section .preserve-lines,
.material-notes {
  white-space: pre-line;
}

.detail-grid {
  margin: 0;
}

.materials-heading,
.material-heading {
  justify-content: space-between;
}

.materials-heading h3 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0;
}

.material-list {
  display: grid;
  gap: 10px;
  margin-top: 12px;
}

.material-card {
  display: grid;
  gap: 8px;
  padding: 14px;
  border: 1px solid #e5e8ef;
  border-radius: 10px;
}

.material-heading h4 {
  margin: 6px 0 0;
  font-size: 12px;
}

.material-card a {
  width: fit-content;
  color: #5964c7;
  font-size: 11px;
}

.material-card small,
.material-notes {
  color: #8993a6;
  font-size: 10px !important;
}

.detail-actions {
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid #e6e9f0;
}

@media (max-width: 600px) {
  .detail-actions {
    align-items: stretch;
    flex-direction: column-reverse;
  }

  .detail-actions > div {
    justify-content: flex-end;
  }
}
</style>

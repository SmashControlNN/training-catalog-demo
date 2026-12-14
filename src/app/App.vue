<template>
  <n-config-provider :theme-overrides="themeOverrides">
    <AppShell
      :active-page="activePage"
      :topic-count="topics.length"
      :trainer-count="trainers.length"
      @navigate="activePage = $event"
      @add-project="openProjectForm"
    >
      <CatalogPage
        v-if="activePage === 'catalog'"
        @edit-project="beginProjectEdit"
      />
      <TopicsPage v-else-if="activePage === 'topics'" />
      <TrainersPage v-else />
    </AppShell>
    <CreateProjectModal
      v-model:visible="showAddProject"
      :groups="groups"
      :type-options="projectTypeOptions"
      :topics="topics"
      :trainers="trainers"
      :project="projectBeingEdited"
      :loading="isSavingProject"
      @submit="handleProjectSubmit"
    />
  </n-config-provider>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { NConfigProvider, useMessage } from "naive-ui";
import AppShell from "../widgets/app-shell/ui/AppShell.vue";
import type { AppPage } from "../widgets/app-shell/model/types";
import CatalogPage from "../pages/catalog/ui/CatalogPage.vue";
import TopicsPage from "../pages/topics/ui/TopicsPage.vue";
import TrainersPage from "../pages/trainers/ui/TrainersPage.vue";
import CreateProjectModal from "../features/project-create/ui/CreateProjectModal.vue";
import { useProjects } from "../entities/project/model/projects";
import type {
  ProjectDetails,
  ProjectWritePayload,
} from "../entities/project/model/types";
import { projectTypeOptions } from "../entities/project/model/options";
import { useTopics } from "../entities/topic/model/topics";
import { useTrainers } from "../entities/trainer/model/trainers";
import { groups } from "../shared/config/groups";
import { initializeCatalog, refreshCatalog } from "../entities/catalog/model/catalog-store";

const message = useMessage();
const activePage = ref<AppPage>("catalog");
const showAddProject = ref(false);
const isSavingProject = ref(false);
const projectBeingEdited = ref<ProjectDetails | null>(null);
const { addProject, editProject, loadProjects } = useProjects();
const { topics, loadTopics } = useTopics();
const { trainers, loadTrainers } = useTrainers();

const themeOverrides = {
  common: {
    primaryColor: "#5964c7",
    primaryColorHover: "#4c58ba",
    borderRadius: "9px",
  },
  Button: { fontWeight: "700" },
};

onMounted(async () => {
  try {
    await initializeCatalog();
    await Promise.all([loadProjects(), loadTopics(), loadTrainers()]);
  } catch (error) {
    console.error("Failed to load catalog data", error);
    message.error(
      error instanceof Error
        ? error.message
        : "Не удалось загрузить данные каталога.",
    );
  }
  window.addEventListener("focus", refreshOnFocus);
});

onUnmounted(() => window.removeEventListener("focus", refreshOnFocus));

async function refreshOnFocus() {
  try {
    await refreshCatalog();
    await Promise.all([loadProjects(), loadTopics(), loadTrainers()]);
  } catch (error) {
    console.error("Failed to refresh catalog", error);
  }
}

function openProjectForm() {
  projectBeingEdited.value = null;
  showAddProject.value = true;
}

function beginProjectEdit(project: ProjectDetails) {
  projectBeingEdited.value = project;
  showAddProject.value = true;
}

async function handleProjectSubmit(payload: ProjectWritePayload) {
  isSavingProject.value = true;
  try {
    if (projectBeingEdited.value) {
      await editProject(projectBeingEdited.value.id, payload);
      message.success("Изменения проекта сохранены");
    } else {
      await addProject(payload);
      message.success("Проект добавлен");
    }
    await Promise.all([loadTopics(), loadTrainers()]);
    showAddProject.value = false;
    projectBeingEdited.value = null;
  } catch (error) {
    console.error("Failed to save project", error);
    message.error(
      error instanceof Error ? error.message : "Не удалось сохранить проект.",
    );
  } finally {
    isSavingProject.value = false;
  }
}
</script>

<template>
  <section>
    <CatalogFilters
      :query="query"
      :type-filter="typeFilter"
      :group-filter="groupFilter"
      :type-options="availableTypeOptions"
      :group-options="availableGroupOptions"
      @update:query="query = $event"
      @update:type-filter="typeFilter = $event"
      @update:group-filter="groupFilter = $event"
      @reset="resetFilters"
    />
    <ProjectSummary :count="filteredProjects.length" />
    <ProjectGrid
      :projects="filteredProjects"
      @select="selectedProject = $event"
    />
    <ProjectDataTools @imported="handleCatalogImported" @refresh="handleCatalogRefresh" />
    <ProjectDetailsModal
      :project="selectedProject"
      :refresh-key="detailsRefreshKey"
      @close="closeProjectDetails"
      @edit-project="beginProjectEdit"
      @delete-project="handleDeleteProject"
      @add-material="openMaterialForm(null)"
      @edit-material="openMaterialForm"
      @delete-material="handleDeleteMaterial"
    />
    <MaterialFormModal
      v-model:visible="showMaterialForm"
      :project-id="selectedProject?.id ?? ''"
      :material="materialBeingEdited"
      :topics="topics"
      :trainers="trainers"
      :loading="isSavingMaterial"
      @submit="handleMaterialSubmit"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useMessage } from "naive-ui";
import type {
  Project,
  ProjectDetails,
  ProjectMaterial,
} from "../../../entities/project/model/types";
import { useProjects } from "../../../entities/project/model/projects";
import { projectTypeOptions } from "../../../entities/project/model/options";
import { groups } from "../../../shared/config/groups";
import CatalogFilters from "../../../widgets/project-catalog/ui/CatalogFilters.vue";
import ProjectGrid from "../../../widgets/project-catalog/ui/ProjectGrid.vue";
import ProjectSummary from "../../../widgets/project-catalog/ui/ProjectSummary.vue";
import ProjectDataTools from "../../../features/project-export/ui/ProjectDataTools.vue";
import ProjectDetailsModal from "../../../entities/project/ui/ProjectDetailsModal.vue";
import MaterialFormModal from "../../../features/material-manage/ui/MaterialFormModal.vue";
import {
  createMaterial,
  deleteMaterial,
  updateMaterial,
} from "../../../entities/material/api/material-api";
import type { MaterialWritePayload } from "../../../entities/material/model/types";
import { useTopics } from "../../../entities/topic/model/topics";
import { useTrainers } from "../../../entities/trainer/model/trainers";
import { refreshCatalog } from "../../../entities/catalog/model/catalog-store";

const { projects, loadProjects, removeProject } = useProjects();
const { topics, loadTopics } = useTopics();
const { trainers, loadTrainers } = useTrainers();
const message = useMessage();
const query = ref("");
const typeFilter = ref<string | null>(null);
const groupFilter = ref<string | null>(null);
const selectedProject = ref<Project | null>(null);
const materialBeingEdited = ref<ProjectMaterial | null>(null);
const showMaterialForm = ref(false);
const isSavingMaterial = ref(false);
const detailsRefreshKey = ref(0);

const availableTypeOptions = computed(() => {
  const options = [...projectTypeOptions];
  for (const project of projects.value) {
    if (!options.some((option) => option.value === project.type)) {
      options.push({ label: project.type, value: project.type });
    }
  }
  return options;
});
const availableGroupOptions = computed(() => {
  const availableGroups = new Set([
    ...groups,
    ...projects.value.map((project) => project.group),
  ]);
  return [...availableGroups].map((label) => ({ label, value: label }));
});
const emit = defineEmits<{
  "edit-project": [project: ProjectDetails];
}>();

const filteredProjects = computed(() =>
  projects.value.filter(
    (project) =>
      (project.searchText ?? [
        project.title,
        project.description,
        project.methodologistDescription,
        project.goals,
        ...(project.materialTitles ?? []),
        project.group,
        ...project.tags,
      ].join(" ")).toLowerCase()
        .includes(query.value.toLowerCase()) &&
      (!typeFilter.value || project.type === typeFilter.value) &&
      (!groupFilter.value || project.group === groupFilter.value),
  ),
);

function beginProjectEdit(project: ProjectDetails) {
  selectedProject.value = null;
  emit("edit-project", project);
}

function closeProjectDetails() {
  selectedProject.value = null;
  showMaterialForm.value = false;
  materialBeingEdited.value = null;
}

async function refreshProjectRelatedData() {
  await Promise.all([loadProjects(), loadTopics(), loadTrainers()]);
  detailsRefreshKey.value += 1;
}

async function handleCatalogImported() {
  selectedProject.value = null;
  showMaterialForm.value = false;
  materialBeingEdited.value = null;
  await Promise.all([loadProjects(), loadTopics(), loadTrainers()]);
  detailsRefreshKey.value += 1;
}

async function handleCatalogRefresh() {
  try {
    await refreshCatalog();
    await refreshProjectRelatedData();
    message.success("Каталог обновлён");
  } catch (error) {
    console.error("Failed to refresh catalog", error);
    message.error(error instanceof Error ? error.message : "Не удалось обновить каталог.");
  }
}

async function handleDeleteProject(id: string) {
  const project = projects.value.find((item) => item.id === id);
  if (
    !project ||
    !window.confirm(
      `Удалить проект «${project.title}» вместе со всеми его материалами?`,
    )
  ) {
    return;
  }
  try {
    await removeProject(id);
    selectedProject.value = null;
    await Promise.all([loadTopics(), loadTrainers()]);
    message.success("Проект и его материалы удалены");
  } catch (error) {
    console.error("Failed to delete project", error);
    message.error(
      error instanceof Error ? error.message : "Не удалось удалить проект.",
    );
  }
}

function openMaterialForm(material: ProjectMaterial | null) {
  materialBeingEdited.value = material;
  showMaterialForm.value = true;
}

async function handleMaterialSubmit(
  payload: Omit<MaterialWritePayload, "projectId">,
) {
  const projectId = selectedProject.value?.id;
  if (!projectId) return;
  isSavingMaterial.value = true;
  try {
    if (materialBeingEdited.value) {
      await updateMaterial(materialBeingEdited.value.id, {
        ...payload,
        projectId,
      });
      message.success("Материал обновлён");
    } else {
      await createMaterial(projectId, payload);
      message.success("Материал добавлен");
    }
    showMaterialForm.value = false;
    materialBeingEdited.value = null;
    await refreshProjectRelatedData();
  } catch (error) {
    console.error("Failed to save material", error);
    message.error(
      error instanceof Error ? error.message : "Не удалось сохранить материал.",
    );
  } finally {
    isSavingMaterial.value = false;
  }
}

async function handleDeleteMaterial(id: string) {
  if (!window.confirm("Удалить этот материал?")) return;
  try {
    await deleteMaterial(id);
    message.success("Материал удалён");
    await refreshProjectRelatedData();
  } catch (error) {
    console.error("Failed to delete material", error);
    message.error(
      error instanceof Error ? error.message : "Не удалось удалить материал.",
    );
  }
}

function resetFilters() {
  query.value = "";
  typeFilter.value = null;
  groupFilter.value = null;
}
</script>

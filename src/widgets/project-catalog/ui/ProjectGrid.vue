<template>
  <div class="project-grid">
    <ProjectCard
      v-for="project in projects"
      :key="project.id"
      :project="project"
      @select="emit('select', project)"
    />
  </div>
  <n-empty
    v-if="!projects.length"
    description="Ничего не найдено"
    class="empty"
  />
</template>

<script setup lang="ts">
import { NEmpty } from "naive-ui";
import type { Project } from "../../../entities/project/model/types";
import ProjectCard from "../../../entities/project/ui/ProjectCard.vue";

defineProps<{ projects: Project[] }>();
const emit = defineEmits<{ select: [project: Project] }>();
</script>

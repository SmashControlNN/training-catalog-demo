<template>
  <article class="project-card">
    <div class="card-top">
      <n-tag
        :class="['type-tag', getProjectTypeClass(project.type)]"
        :bordered="false"
      >
        {{ project.type }}
      </n-tag>
      <span class="material-count">▧ {{ project.materials }} материалов</span>
    </div>
    <h3>{{ project.title }}</h3>
    <p class="project-description">{{ project.description }}</p>
    <div class="tag-list">
      <span v-for="tag in project.tags" :key="tag" class="topic-tag">{{
        tag
      }}</span>
    </div>
    <div class="card-meta">
      <span>◷ {{ project.duration }}</span>
      <span>♙ {{ project.authors.join(", ") }}</span>
    </div>
    <footer>
      <span class="audience">{{ project.audience }}</span>
      <n-button text type="primary" @click="emit('select')"
        >Подробнее →</n-button
      >
    </footer>
  </article>
</template>

<script setup lang="ts">
import { NButton, NTag } from "naive-ui";
import type { Project } from "../model/types";
import { getProjectTypeClass } from "../lib/type-class";

defineProps<{ project: Project }>();
const emit = defineEmits<{ select: [] }>();
</script>

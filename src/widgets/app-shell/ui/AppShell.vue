<template>
  <div class="app-root">
    <header class="topbar">
      <AppLogo @home="emit('navigate', 'catalog')" />
      <span class="online"><i /> Timeweb PostgreSQL</span>
    </header>
    <main class="main-content">
      <section class="page-heading">
        <div>
          <p class="eyebrow">ТРЕНЕРСКИЙ УНИВЕРСАМ</p>
          <h1>Обучающие проекты</h1>
          <p class="page-subtitle">
            Единое пространство для поиска программ, методик и рабочих материалов.
          </p>
        </div>
        <n-button type="primary" size="large" @click="emit('add-project')">
          ＋ Добавить проект
        </n-button>
      </section>
      <nav class="main-tabs">
        <button
          v-for="item in tabs"
          :key="item.key"
          :class="['nav-tab', { active: activePage === item.key }]"
          @click="emit('navigate', item.key)"
        >
          {{ item.icon }} {{ item.label }}
          <span v-if="item.count" class="tab-count">{{ item.count }}</span>
        </button>
      </nav>
      <slot />
    </main>
    <footer class="app-footer">
      <span>Каталог обучающих проектов</span>
      <span>Изменения сохраняются в PostgreSQL Timeweb</span>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { NButton } from "naive-ui";
import AppLogo from "../../../shared/ui/AppLogo.vue";
import type { AppPage } from "../model/types";

const props = defineProps<{
  activePage: AppPage;
  topicCount: number;
  trainerCount: number;
}>();

const emit = defineEmits<{
  navigate: [page: AppPage];
  "add-project": [];
}>();

const tabs = computed(() => [
  { key: "catalog" as const, icon: "▣", label: "Каталог проектов" },
  { key: "topics" as const, icon: "◇", label: "Темы", count: props.topicCount },
  { key: "trainers" as const, icon: "♙", label: "Тренеры", count: props.trainerCount },
]);
</script>

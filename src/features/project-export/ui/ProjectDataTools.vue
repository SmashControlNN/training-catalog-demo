<template>
  <div class="data-tools">
    <div>
      <strong>Резервная копия каталога</strong>
      <span>
        Каталог хранится в PostgreSQL на Timeweb. Скачайте актуальный JSON-файл,
        чтобы сохранить независимую резервную копию.
      </span>
    </div>
    <div class="data-actions">
      <n-button quaternary @click="emit('refresh')">Обновить</n-button>
      <n-button type="primary" @click="exportData">Скачать JSON</n-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { NButton, useMessage } from "naive-ui";
import { exportCatalogJson } from "../../../entities/catalog/model/catalog-store";

const emit = defineEmits<{
  refresh: [];
}>();
const message = useMessage();

function exportData() {
  try {
    const blob = new Blob([exportCatalogJson()], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `training-catalog-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    message.success("JSON-резервная копия скачана");
  } catch (error) {
    console.error("Failed to export catalog", error);
    message.error(error instanceof Error ? error.message : "Не удалось скачать каталог.");
  }
}
</script>

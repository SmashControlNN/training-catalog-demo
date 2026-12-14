<template>
  <div class="section-heading">
    <div>
      <p class="eyebrow">{{ eyebrow }}</p>
      <h2>{{ title }}</h2>
      <p class="page-subtitle">{{ subtitle }}</p>
    </div>
    <n-button type="primary" size="large" @click="$emit('action')"
      >＋ {{ button }}</n-button
    >
  </div>
</template>
<script setup lang="ts">
import { NButton } from "naive-ui";

defineProps<{
  eyebrow: string;
  title: string;
  subtitle: string;
  button: string;
}>();
defineEmits(["action"]);
</script>

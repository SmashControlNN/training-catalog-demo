<template>
  <section>
    <SectionHeader
      eyebrow="ЕДИНЫЙ СПРАВОЧНИК"
      title="Темы и направления"
      subtitle="Темы связывают проекты и материалы, помогая находить знания по смыслу."
      button="Добавить тему"
      @action="openNewTopic"
    />
    <TopicsList @edit="openEditTopic" @delete="handleDeleteTopic" />
    <n-alert class="note" :bordered="false" type="info">
      ⓘ Тему можно удалить только тогда, когда она не используется ни в одном
      проекте или материале.
    </n-alert>
    <AddTopicForm
      v-model:visible="showAddTopic"
      :groups="groups"
      :topic="topicBeingEdited"
      :loading="isSavingTopic"
      @submit="handleTopicSubmit"
    />
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { NAlert, useMessage } from "naive-ui";
import SectionHeader from "../../../shared/ui/SectionHeader.vue";
import AddTopicForm from "../../../features/topic-create/ui/AddTopicForm.vue";
import TopicsList from "../../../widgets/topics-list/ui/TopicsList.vue";
import { useTopics } from "../../../entities/topic/model/topics";
import type { AddTopicFormSubmitPayload } from "../../../features/topic-create/model/add-topic-form.model";
import { groups } from "../../../shared/config/groups";
import type { Topic } from "../../../entities/topic/model/types";
import { useProjects } from "../../../entities/project/model/projects";

const showAddTopic = ref(false);
const isSavingTopic = ref(false);
const topicBeingEdited = ref<Topic | null>(null);
const { addTopic, editTopic, removeTopic } = useTopics();
const { loadProjects } = useProjects();
const message = useMessage();

function openNewTopic() {
  topicBeingEdited.value = null;
  showAddTopic.value = true;
}

function openEditTopic(topic: Topic) {
  topicBeingEdited.value = topic;
  showAddTopic.value = true;
}

async function handleTopicSubmit(payload: AddTopicFormSubmitPayload) {
  isSavingTopic.value = true;
  try {
    if (topicBeingEdited.value) {
      await editTopic(topicBeingEdited.value.id, payload);
      await loadProjects();
      message.success("Тема обновлена");
    } else {
      await addTopic(payload);
      message.success("Тема добавлена");
    }
    showAddTopic.value = false;
    topicBeingEdited.value = null;
  } catch (error) {
    console.error("Failed to save topic", error);
    message.error(
      error instanceof Error ? error.message : "Не удалось сохранить тему.",
    );
  } finally {
    isSavingTopic.value = false;
  }
}

async function handleDeleteTopic(topic: Topic) {
  if (!window.confirm(`Удалить тему «${topic.title}»?`)) return;
  try {
    await removeTopic(topic.id);
    message.success("Тема удалена");
  } catch (error) {
    console.error("Failed to delete topic", error);
    message.error(
      error instanceof Error ? error.message : "Не удалось удалить тему.",
    );
  }
}
</script>

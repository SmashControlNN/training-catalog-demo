import { ref } from "vue";
import {
  createTopic as createTopicRequest,
  deleteTopic as deleteTopicRequest,
  fetchTopics,
  updateTopic as updateTopicRequest,
} from "../api/topic-api";
import type { Topic } from "./types";
import type { NewTopic } from "../api/topic-api";

const topicList = ref<Topic[]>([]);

export function useTopics() {
  async function loadTopics() {
    topicList.value = await fetchTopics();
  }

  async function addTopic(topic: NewTopic) {
    const createdTopic = await createTopicRequest(topic);
    topicList.value.push(createdTopic);
    return createdTopic;
  }

  async function editTopic(id: string, topic: NewTopic) {
    const updatedTopic = await updateTopicRequest(id, topic);
    await loadTopics();
    return updatedTopic;
  }

  async function removeTopic(id: string) {
    await deleteTopicRequest(id);
    topicList.value = topicList.value.filter((topic) => topic.id !== id);
  }

  return {
    topics: topicList,
    loadTopics,
    addTopic,
    editTopic,
    removeTopic,
  };
}

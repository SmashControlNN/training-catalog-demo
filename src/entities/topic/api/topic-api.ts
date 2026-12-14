import { apiRequest } from "../../../shared/api/request";
import { initializeCatalog, readCatalog, removeCatalogTopic, updateCatalogTopic } from "../../catalog/model/catalog-store";
import type { Topic } from "../model/types";

export type NewTopic = Pick<Topic, "title" | "group" | "keywords">;

export async function fetchTopics(): Promise<Topic[]> {
  await initializeCatalog();
  return readCatalog().topics;
}

export async function createTopic(input: NewTopic): Promise<Topic> {
  const topic = await apiRequest<Topic>("/api/topics", { method: "POST", body: JSON.stringify(input) });
  updateCatalogTopic(topic);
  return topic;
}

export async function updateTopic(id: string, input: NewTopic): Promise<Topic> {
  const topic = await apiRequest<Topic>(`/api/topics/${id}`, { method: "PUT", body: JSON.stringify(input) });
  updateCatalogTopic(topic);
  return topic;
}

export async function deleteTopic(id: string): Promise<void> {
  await apiRequest<void>(`/api/topics/${id}`, { method: "DELETE" });
  removeCatalogTopic(id);
}

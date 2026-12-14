import { shallowRef } from "vue";
import { apiRequest } from "../../../shared/api/request";
import { cloneCatalog, normalizeCatalog, parseCatalog } from "./catalog-format";
import type { CatalogFile } from "./catalog-file";
import type { Project } from "../../project/model/types";
import type { Topic } from "../../topic/model/types";
import type { Trainer } from "../../trainer/model/types";

const catalogState = shallowRef<CatalogFile | null>(null);
let initialization: Promise<void> | null = null;

export function initializeCatalog(): Promise<void> {
  if (catalogState.value) return Promise.resolve();
  if (!initialization) initialization = loadCatalog();
  return initialization;
}

export async function refreshCatalog(): Promise<void> {
  initialization = loadCatalog();
  await initialization;
}

export function readCatalog(): CatalogFile {
  if (!catalogState.value) throw new Error("Каталог ещё не загружен.");
  return cloneCatalog(catalogState.value);
}

export function replaceCatalog(catalog: CatalogFile): void {
  catalogState.value = normalizeCatalog(cloneCatalog(catalog));
}

export function updateCatalogProject(project: CatalogFile["projects"][number]): void {
  if (!catalogState.value) return;
  const projects = catalogState.value.projects.some((item) => item.id === project.id)
    ? catalogState.value.projects.map((item) => item.id === project.id ? project : item)
    : [...catalogState.value.projects, project];
  replaceCatalog({ ...catalogState.value, projects });
}

export function removeCatalogProject(id: string): void {
  if (!catalogState.value) return;
  replaceCatalog({ ...catalogState.value, projects: catalogState.value.projects.filter((item) => item.id !== id) });
}

export function updateCatalogMaterial(material: CatalogFile["projects"][number]["materials"][number], projectId: string): void {
  if (!catalogState.value) return;
  replaceCatalog({ ...catalogState.value, projects: catalogState.value.projects.map((project) => ({
    ...project,
    materials: project.id === projectId
      ? [...project.materials.filter((item) => item.id !== material.id), material]
      : project.materials.filter((item) => item.id !== material.id),
  })) });
}

export function removeCatalogMaterial(id: string): void {
  if (!catalogState.value) return;
  replaceCatalog({ ...catalogState.value, projects: catalogState.value.projects.map((project) => ({
    ...project,
    materials: project.materials.filter((item) => item.id !== id),
  })) });
}

export function updateCatalogTopic(topic: CatalogFile["topics"][number]): void {
  if (!catalogState.value) return;
  replaceCatalog({ ...catalogState.value, topics: catalogState.value.topics.some((item) => item.id === topic.id)
    ? catalogState.value.topics.map((item) => item.id === topic.id ? topic : item)
    : [...catalogState.value.topics, topic] });
}

export function removeCatalogTopic(id: string): void {
  if (!catalogState.value) return;
  replaceCatalog({ ...catalogState.value, topics: catalogState.value.topics.filter((item) => item.id !== id) });
}

export function updateCatalogTrainer(trainer: CatalogFile["trainers"][number]): void {
  if (!catalogState.value) return;
  replaceCatalog({ ...catalogState.value, trainers: catalogState.value.trainers.some((item) => item.id === trainer.id)
    ? catalogState.value.trainers.map((item) => item.id === trainer.id ? trainer : item)
    : [...catalogState.value.trainers, trainer] });
}

export function removeCatalogTrainer(id: string): void {
  if (!catalogState.value) return;
  replaceCatalog({ ...catalogState.value, trainers: catalogState.value.trainers.filter((item) => item.id !== id) });
}

export function exportCatalogJson(): string {
  return JSON.stringify(readCatalog(), null, 2);
}

async function loadCatalog(): Promise<void> {
  const summary = await apiRequest<{
    projects: Array<Project & { createdAt: string; updatedAt: string; materialTitles?: string[] }>;
    topics: Topic[];
    trainers: Trainer[];
  }>("/api/catalog-summary-fast");
  replaceCatalog({
    format: "training-catalog",
    version: 1,
    exportedAt: new Date().toISOString(),
    topics: summary.topics,
    trainers: summary.trainers,
    projects: summary.projects.map((project) => ({
      id: project.id,
      title: project.title,
      type: project.type,
      group: project.group,
      participantDescription: project.description,
      methodologistDescription: project.methodologistDescription ?? "",
      goals: project.goals ?? "",
      audience: project.audience,
      duration: project.duration,
      projectManager: project.projectManager ?? null,
      leadMethodologist: project.leadMethodologist ?? null,
      status: project.status ?? "draft",
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      topics: [],
      summaryTags: project.tags ?? [],
      summarySearchText: project.searchText ?? "",
      trainers: (project.authors ?? []).map((name, index) => ({ id: `summary-author-${project.id}-${index}`, name, role: "author" as const })),
      materials: (project.materialTitles ?? []).map((title, index) => ({
        id: `summary-material-${project.id}-${index}`, title, type: "", description: "", url: "", notes: "",
        status: "active" as const, authors: [], topics: [],
      })),
      detailsLoaded: false,
    })),
  });
}

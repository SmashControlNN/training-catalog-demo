import { apiRequest } from "../../../shared/api/request";
import { initializeCatalog, readCatalog, removeCatalogProject, updateCatalogProject } from "../../catalog/model/catalog-store";
import type { Project, ProjectDetails, ProjectTopic, ProjectTrainer, ProjectWritePayload } from "../model/types";

export async function fetchProjects(): Promise<Project[]> {
  await initializeCatalog();
  return readCatalog().projects.map(toProjectSummary);
}

export async function fetchProject(id: string): Promise<ProjectDetails> {
  await initializeCatalog();
  const current = readCatalog().projects.find((item) => item.id === id);
  if (!current) throw new Error("Проект не найден.");
  if (current.detailsLoaded !== false) return current;
  const details = await apiRequest<ProjectDetails>(`/api/projects/${id}`);
  updateCatalogProject({ ...details, detailsLoaded: true });
  return details;
}

export async function createProject(payload: ProjectWritePayload): Promise<Project> {
  const project = await apiRequest<ProjectDetails>("/api/projects", { method: "POST", body: JSON.stringify(payload) });
  updateCatalogProject({ ...project, detailsLoaded: true });
  return toProjectSummary(project);
}

export async function updateProject(id: string, payload: ProjectWritePayload): Promise<ProjectDetails> {
  await initializeCatalog();
  const current = readCatalog().projects.find((item) => item.id === id);
  if (!current) throw new Error("Проект не найден.");
  const project = await apiRequest<ProjectDetails>(`/api/projects/${id}`, {
    method: "PUT",
    body: JSON.stringify({ ...payload, expectedUpdatedAt: current.updatedAt }),
  });
  updateCatalogProject({ ...project, detailsLoaded: true });
  return project;
}

export async function deleteProject(id: string): Promise<void> {
  await apiRequest<void>(`/api/projects/${id}`, { method: "DELETE" });
  removeCatalogProject(id);
}

function toProjectSummary(project: ProjectDetails): Project {
  return {
    id: project.id,
    title: project.title,
    type: project.type,
    group: project.group,
    description: project.participantDescription,
    audience: project.audience,
    duration: project.duration,
    materials: project.materials.filter((material) => material.status === "active").length,
    materialTitles: project.materials.filter((material) => material.status === "active").map((material) => material.title),
    authors: uniqueStrings(project.trainers.filter((trainer) => trainer.role === "author" || trainer.role === "trainer").map((trainer) => trainer.name)),
    tags: uniqueStrings(project.summaryTags ?? project.topics.flatMap((topic) => topic.keywords)),
    methodologistDescription: project.methodologistDescription,
    goals: project.goals,
    projectManager: project.projectManager,
    leadMethodologist: project.leadMethodologist,
    status: project.status,
    searchText: project.summarySearchText ?? [
      project.title,
      project.participantDescription,
      project.methodologistDescription,
      project.goals,
      project.audience,
      project.duration,
      project.group,
      ...project.topics.flatMap((topic) => [topic.title, ...topic.keywords]),
      ...project.trainers.map((trainer) => trainer.name),
      ...project.materials.flatMap((material) => [material.title, material.type, material.description, material.url, material.notes, ...material.topics, ...material.authors]),
    ].join(" "),
  };
}

function resolveTopics(catalog: ReturnType<typeof readCatalog>, ids: string[]): ProjectTopic[] {
  return ids.map((id) => {
    const topic = catalog.topics.find((item) => item.id === id);
    if (!topic) throw new Error("Выбрана тема, которой нет в каталоге.");
    return { ...topic };
  });
}

function resolveTrainers(catalog: ReturnType<typeof readCatalog>, authorIds: string[], trainerIds: string[]): ProjectTrainer[] {
  const resolve = (ids: string[], role: ProjectTrainer["role"]): ProjectTrainer[] => ids.map((id) => {
    const trainer = catalog.trainers.find((item) => item.id === id);
    if (!trainer) throw new Error("Выбран тренер, которого нет в каталоге.");
    return { id, name: trainer.name, role };
  });
  return [...resolve(authorIds, "author"), ...resolve(trainerIds, "trainer")];
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

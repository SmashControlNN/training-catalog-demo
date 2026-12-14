import type {
  ProjectDetails,
  ProjectMaterial,
  ProjectTopic,
  ProjectTrainer,
} from "../../project/model/types";
import type { CatalogFile } from "./catalog-file";
import type { Topic } from "../../topic/model/types";
import type { Trainer } from "../../trainer/model/types";

export function parseCatalog(value: unknown): CatalogFile {
  if (
    !isRecord(value) ||
    value.format !== "training-catalog" ||
    value.version !== 1 ||
    !Array.isArray(value.projects) ||
    !value.projects.every(isProjectDetails) ||
    !Array.isArray(value.topics) ||
    !value.topics.every(isTopic) ||
    !Array.isArray(value.trainers) ||
    !value.trainers.every(isTrainer)
  ) {
    throw new Error(
      "Файл каталога повреждён или имеет неподдерживаемый формат.",
    );
  }
  const parsed: CatalogFile = {
    format: "training-catalog",
    version: 1,
    exportedAt:
      typeof value.exportedAt === "string"
        ? value.exportedAt
        : new Date().toISOString(),
    projects: value.projects,
    topics: value.topics,
    trainers: value.trainers,
  };
  validateRelations(parsed);
  return normalizeCatalog(parsed);
}

export function normalizeCatalog(value: CatalogFile): CatalogFile {
  const topicsById = new Map(value.topics.map((topic) => [topic.id, topic]));
  const trainersById = new Map(
    value.trainers.map((trainer) => [trainer.id, trainer]),
  );
  const projects = value.projects.map((project) => ({
    ...project,
    topics: project.topics.map((topic) => topicsById.get(topic.id) ?? topic),
    trainers: project.trainers.map((trainer) => ({
      ...trainer,
      name: trainersById.get(trainer.id)?.name ?? trainer.name,
    })),
    materials: project.materials.map((material) => {
      const topicIds =
        material.topicIds ??
        value.topics
          .filter((topic) => material.topics.includes(topic.title))
          .map((topic) => topic.id);
      const trainerIds =
        material.trainerIds ??
        value.trainers
          .filter((trainer) => material.authors.includes(trainer.name))
          .map((trainer) => trainer.id);
      return {
        ...material,
        topicIds,
        trainerIds,
        topics: topicIds
          .map((id) => topicsById.get(id)?.title)
          .filter((title): title is string => Boolean(title)),
        authors: trainerIds
          .map((id) => trainersById.get(id)?.name)
          .filter((name): name is string => Boolean(name)),
      };
    }),
  }));
  const hasIncompleteProjects = projects.some((project) => project.detailsLoaded === false);
  return {
    ...value,
    projects,
    topics: value.topics.map((topic) => ({
      ...topic,
      ...(hasIncompleteProjects ? {} : {
        projects: projects.filter((project) => project.topics.some((item) => item.id === topic.id)).length,
        materials: projects.reduce((count, project) => count + project.materials.filter((material) => material.topicIds?.includes(topic.id)).length, 0),
      }),
    })),
    trainers: value.trainers.map((trainer) => ({
      ...trainer,
      ...(hasIncompleteProjects ? {} : {
        projects: projects.filter((project) => project.trainers.some((item) => item.id === trainer.id)).length,
        materials: projects.reduce((count, project) => count + project.materials.filter((material) => material.trainerIds?.includes(trainer.id)).length, 0),
      }),
    })),
  };
}

export function cloneCatalog(value: CatalogFile): CatalogFile {
  return JSON.parse(JSON.stringify(value)) as CatalogFile;
}

function validateRelations(catalog: CatalogFile): void {
  const topicIds = new Set(catalog.topics.map((topic) => topic.id));
  const trainerIds = new Set(catalog.trainers.map((trainer) => trainer.id));
  for (const project of catalog.projects) {
    if (project.topics.some((topic) => !topicIds.has(topic.id))) {
      throw new Error(`В проекте «${project.title}» есть неизвестная тема.`);
    }
    if (project.trainers.some((trainer) => !trainerIds.has(trainer.id))) {
      throw new Error(`В проекте «${project.title}» есть неизвестный тренер.`);
    }
    for (const material of project.materials) {
      if (material.topicIds?.some((id) => !topicIds.has(id))) {
        throw new Error(
          `У материала «${material.title}» есть неизвестная тема.`,
        );
      }
      if (material.trainerIds?.some((id) => !trainerIds.has(id))) {
        throw new Error(
          `У материала «${material.title}» есть неизвестный тренер.`,
        );
      }
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

function isProjectDetails(value: unknown): value is ProjectDetails {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.type === "string" &&
    typeof value.group === "string" &&
    typeof value.participantDescription === "string" &&
    typeof value.methodologistDescription === "string" &&
    typeof value.goals === "string" &&
    typeof value.audience === "string" &&
    typeof value.duration === "string" &&
    (typeof value.projectManager === "string" ||
      value.projectManager === null) &&
    (typeof value.leadMethodologist === "string" ||
      value.leadMethodologist === null) &&
    ["draft", "published", "archived"].includes(String(value.status)) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string" &&
    Array.isArray(value.topics) &&
    value.topics.every(isProjectTopic) &&
    Array.isArray(value.trainers) &&
    value.trainers.every(isProjectTrainer) &&
    Array.isArray(value.materials) &&
    value.materials.every(isProjectMaterial)
  );
}

function isProjectTopic(value: unknown): value is ProjectTopic {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.group === "string" &&
    isStringArray(value.keywords)
  );
}

function isProjectTrainer(value: unknown): value is ProjectTrainer {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    ["author", "trainer", "manager", "methodologist"].includes(
      String(value.role),
    )
  );
}

function isProjectMaterial(value: unknown): value is ProjectMaterial {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.type === "string" &&
    typeof value.description === "string" &&
    typeof value.url === "string" &&
    typeof value.notes === "string" &&
    ["active", "archived"].includes(String(value.status)) &&
    isStringArray(value.authors) &&
    isStringArray(value.topics) &&
    (value.topicIds === undefined || isStringArray(value.topicIds)) &&
    (value.trainerIds === undefined || isStringArray(value.trainerIds))
  );
}

function isTopic(value: unknown): value is Topic {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.group === "string" &&
    isStringArray(value.keywords) &&
    typeof value.projects === "number" &&
    typeof value.materials === "number"
  );
}

function isTrainer(value: unknown): value is Trainer {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.projects === "number" &&
    typeof value.materials === "number"
  );
}

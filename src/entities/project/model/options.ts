import type { ProjectType } from "./types";

const projectTypes: ProjectType[] = [
  "Тренинг",
  "Мастер-класс",
  "Стратегическая сессия",
  "Вебинар",
  "Воркшоп",
];

export const projectTypeOptions = projectTypes.map((value) => ({
  label: value,
  value,
}));

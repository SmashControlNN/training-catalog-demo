import type { Topic } from "./types";

export const demoTopics: Topic[] = [
  {
    id: "t1",
    title: "Обратная связь подчинённому",
    group: "Коммуникации",
    keywords: ["обратная связь", "фидбек", "развивающая беседа"],
    projects: 3,
    materials: 8,
  },
  {
    id: "t2",
    title: "Постановка задач",
    group: "Управление людьми",
    keywords: ["задачи", "делегирование", "ожидаемый результат"],
    projects: 2,
    materials: 5,
  },
  {
    id: "t3",
    title: "Мотивация сотрудников",
    group: "Управление людьми",
    keywords: ["мотивация", "вовлечённость", "признание"],
    projects: 2,
    materials: 4,
  },
  {
    id: "t4",
    title: "Управленческие коммуникации",
    group: "Лидерство",
    keywords: ["диалог", "влияние", "ясность"],
    projects: 2,
    materials: 6,
  },
  {
    id: "t5",
    title: "Работа с сопротивлением",
    group: "Изменения",
    keywords: ["сопротивление", "адаптация", "внедрение"],
    projects: 1,
    materials: 3,
  },
];

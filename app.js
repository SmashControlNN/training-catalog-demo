'use strict';

(() => {
  const STORAGE_KEY = 'training_catalog_v1';
  const PROJECT_TYPES = [
    'Тренинг', 'Мастер-класс', 'Стратегическая сессия', 'Вебинар',
    'Воркшоп', 'Модуль программы развития', 'Другое'
  ];
  const MATERIAL_TYPES = [
    'Презентация', 'Сценарий', 'Упражнение', 'Методологические материалы',
    'Чек-лист', 'Шаблон', 'Видеоматериал', 'Ссылка', 'Другое'
  ];
  const TOPIC_GROUPS = [
    'Лидерство', 'Коммуникации', 'Управление людьми', 'Стратегия', 'Изменения',
    'Продажи', 'Клиентский сервис', 'Личная эффективность', 'Командная работа', 'Другое'
  ];
  const DEFAULT_TRAINERS = ['Иванова Елена', 'Кузин Павел', 'Грачева Елена'];

  const state = {
    data: null,
    activeScreen: 'catalog',
    currentProjectId: null,
    descriptionTab: 'participant',
    stagedTopics: [],
    stagedMaterials: [],
    toastTimers: new Set()
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const modalBackdrop = $('#modalBackdrop');
  const modalPanel = $('#modalPanel');
  const modalContent = $('#modalContent');

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function normalizeText(value) {
    return String(value ?? '')
      .toLocaleLowerCase('ru-RU')
      .replace(/ё/g, 'е')
      .trim();
  }

  function makeId(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return `${prefix}_${window.crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function splitKeywords(value) {
    return String(value ?? '')
      .split(/[,;\n]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function getEntityAuthors(entity) {
    if (Array.isArray(entity.authors)) return entity.authors;
    return typeof entity.author === 'string' && entity.author.trim() ? [entity.author] : [];
  }

  function uniqueTrainerNames(names) {
    const seen = new Set();
    return names.map((name) => String(name || '').trim()).filter((name) => {
      const normalized = normalizeText(name);
      if (!normalized || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  }

  function createDemoData() {
    const topics = [
      { id: 't_1', title: 'Обратная связь подчинённому', group: 'Коммуникации', keywords: ['обратная связь', 'фидбек', 'развивающая беседа', 'оценка сотрудника', 'корректирующая обратная связь'] },
      { id: 't_2', title: 'Постановка задач', group: 'Управление людьми', keywords: ['задачи', 'делегирование', 'ожидаемый результат', 'контроль исполнения'] },
      { id: 't_3', title: 'Мотивация сотрудников', group: 'Управление людьми', keywords: ['мотивация', 'вовлечённость', 'признание', 'стимулирование'] },
      { id: 't_4', title: 'Управленческие коммуникации', group: 'Лидерство', keywords: ['коммуникация руководителя', 'диалог', 'влияние', 'ясность'] },
      { id: 't_5', title: 'Стратегические приоритеты', group: 'Стратегия', keywords: ['стратегия', 'приоритеты', 'цели', 'фокус'] },
      { id: 't_6', title: 'Работа с сопротивлением', group: 'Изменения', keywords: ['сопротивление', 'изменения', 'адаптация', 'внедрение'] },
      { id: 't_7', title: 'Клиентский диалог', group: 'Клиентский сервис', keywords: ['клиент', 'сервис', 'вопросы', 'потребности'] },
      { id: 't_8', title: 'Управление временем', group: 'Личная эффективность', keywords: ['приоритеты', 'планирование', 'фокус', 'тайм-менеджмент'] },
      { id: 't_9', title: 'Командные договорённости', group: 'Командная работа', keywords: ['правила команды', 'договорённости', 'взаимодействие', 'ответственность'] },
      { id: 't_10', title: 'Развитие лидерского потенциала', group: 'Лидерство', keywords: ['лидерство', 'развитие', 'саморефлексия', 'управленческие навыки'] }
    ];

    const projects = [
      {
        id: 'p_1', title: 'Обратная связь для руководителей', type: 'Тренинг',
        participantDescription: 'Практический тренинг о том, как обсуждать результаты работы, замечать сильные стороны и договариваться об улучшениях. Участники потренируются давать конкретную, уважительную и полезную обратную связь в рабочих ситуациях.',
        methodologistDescription: 'Программа развивает навык регулярной развивающей и корректирующей обратной связи. В основе - модель наблюдаемого поведения и его последствий, отделение фактов от интерпретаций, проверка понимания и совместное формирование следующего шага. Основная часть проходит в тройках: руководитель, сотрудник и наблюдатель. Тренер проводит разбор по критериям конкретности, своевременности, баланса и договорённости о дальнейшем действии. Рекомендуется предварительный сбор сложных рабочих ситуаций участников.',
        audience: 'Руководители команд и линейные менеджеры', duration: '1 день · 7 часов',
        goals: 'Научиться готовить разговор на основе фактов и наблюдаемого поведения.\nОтрабатывать развивающую обратную связь без ярлыков и оценочных суждений.\nЗавершать разговор конкретной договорённостью о следующем шаге.',
        topicIds: ['t_1', 't_2', 't_4'], materialIds: ['m_1', 'm_2', 'm_3'], createdAt: '2026-02-12T09:00:00.000Z'
      },
      {
        id: 'p_2', title: 'Развивающая беседа с сотрудником', type: 'Мастер-класс',
        participantDescription: 'За короткое время разберём структуру развивающей беседы и попробуем инструменты, которые помогают сотруднику самому увидеть варианты решения и взять ответственность за развитие.',
        methodologistDescription: 'Мастер-класс рассчитан на закрепление навыка диалоговой обратной связи через вопросы. Ведущий демонстрирует разницу между советом и исследующим вопросом, моделирует беседу по этапам: контракт, исследование ситуации, поиск вариантов, выбор действия и фиксация договорённости. Участники работают с парами коротких кейсов. Методологу важно следить, чтобы вопросы не превращались в скрытые подсказки, а ответственность за выбор оставалась у сотрудника.',
        audience: 'Руководители, наставники, HR-партнёры', duration: '3 часа',
        goals: 'Использовать вопросы для самостоятельного поиска решений сотрудником.\nПроводить короткую беседу с понятной целью и структурой.\nФиксировать договорённости и критерии проверки результата.',
        topicIds: ['t_1', 't_3', 't_4', 't_10'], materialIds: ['m_4', 'm_5', 'm_6'], createdAt: '2026-03-05T09:00:00.000Z'
      },
      {
        id: 'p_3', title: 'Команда в фокусе: договорённости и взаимодействие', type: 'Воркшоп',
        participantDescription: 'Командная рабочая сессия, на которой участники согласуют правила взаимодействия, зоны ответственности и способы обсуждать сложные вопросы без потери рабочего темпа.',
        methodologistDescription: 'Воркшоп помогает команде сформировать минимальный набор рабочих договорённостей. Участники анализируют текущие сбои взаимодействия, определяют поведенческие правила и переводят их в проверяемые формулировки. Фасилитатор удерживает фокус на наблюдаемом поведении, а не на персональных претензиях. Итогом становится командный протокол с владельцами договорённостей и датой пересмотра.',
        audience: 'Рабочие команды и их руководители', duration: '4 часа',
        goals: 'Выявить повторяющиеся препятствия во взаимодействии.\nСформулировать правила коммуникации и распределения ответственности.\nДоговориться о способе контроля и пересмотра командных правил.',
        topicIds: ['t_4', 't_9', 't_8'], materialIds: ['m_7', 'm_8', 'm_9'], createdAt: '2026-04-18T09:00:00.000Z'
      },
      {
        id: 'p_4', title: 'Стратегическая сессия: от приоритетов к действиям', type: 'Стратегическая сессия',
        participantDescription: 'Сессия помогает команде увидеть общие приоритеты, проверить согласованность целей и превратить стратегические намерения в конкретные действия на ближайший период.',
        methodologistDescription: 'Дизайн сессии включает синхронизацию контекста, анализ ограничений, выбор стратегических приоритетов и каскадирование в инициативы. Модератор работает с критериями влияния и реализуемости, визуализирует взаимозависимости и помогает команде отделить важное от срочного. Для каждой инициативы фиксируются владелец, ожидаемый эффект, первый шаг и контрольная точка.',
        audience: 'Руководители направлений и проектные команды', duration: '1 день · 6 часов',
        goals: 'Согласовать 3-5 приоритетов на период.\nОпределить инициативы и ответственных за результат.\nСформировать календарь контрольных точек и критерии успеха.',
        topicIds: ['t_5', 't_2', 't_9'], materialIds: ['m_10', 'm_11', 'm_12'], createdAt: '2026-05-21T09:00:00.000Z'
      },
      {
        id: 'p_5', title: 'Клиентский диалог: вопросы, которые помогают', type: 'Вебинар',
        participantDescription: 'Разберём, как лучше понимать запрос клиента, задавать точные вопросы и переводить разговор из обсуждения проблемы к согласованному решению.',
        methodologistDescription: 'Вебинар построен вокруг последовательности клиентского диалога: контакт, уточнение контекста, выявление потребности, проверка понимания и согласование следующего шага. Ведущий использует короткие демонстрации и чат-опросы, а участники анализируют примеры вопросов. Материал подходит для вводного этапа программы клиентского сервиса и может быть дополнен практикумом с ролевыми упражнениями.',
        audience: 'Специалисты клиентского сервиса и продаж', duration: '90 минут',
        goals: 'Различать открытые, уточняющие и проверочные вопросы.\nВыявлять потребность за первоначальным запросом клиента.\nПодводить итог диалога и согласовывать дальнейшие действия.',
        topicIds: ['t_7', 't_4'], materialIds: ['m_13', 'm_14', 'm_15'], createdAt: '2026-06-09T09:00:00.000Z'
      }
    ];

    const materials = [
      { id: 'm_1', projectId: 'p_1', type: 'Презентация', title: 'Презентация «Обратная связь: от оценки к развитию»', description: 'Основные модели, этапы разговора и примеры формулировок.', link: 'materials/feedback-training.pdf', notes: 'Основной визуальный материал тренера.', topicIds: ['t_1', 't_4'] },
      { id: 'm_2', projectId: 'p_1', type: 'Сценарий', title: 'Сценарий тренинга для ведущего', description: 'Тайминг, инструкции к упражнениям и вопросы для дебрифинга.', link: 'materials/feedback-facilitator-guide.docx', notes: 'Есть варианты сокращения до 4 часов.', topicIds: ['t_1', 't_2'] },
      { id: 'm_3', projectId: 'p_1', type: 'Чек-лист', title: 'Чек-лист качественной обратной связи', description: 'Короткая памятка для подготовки и проведения разговора.', link: 'materials/feedback-checklist.pdf', notes: 'Можно использовать после тренинга.', topicIds: ['t_1'] },
      { id: 'm_4', projectId: 'p_2', type: 'Методологические материалы', title: 'Каркас развивающей беседы', description: 'Логика встречи, вопросы ведущего и критерии результата.', link: 'materials/development-conversation-guide.pdf', notes: 'Для тренера и внутреннего заказчика.', topicIds: ['t_1', 't_3', 't_10'] },
      { id: 'm_5', projectId: 'p_2', type: 'Упражнение', title: 'Упражнение «Вопрос вместо совета»', description: 'Практика перевода директивных реплик в открытые вопросы.', link: 'materials/question-instead-of-advice.docx', notes: 'Работа в парах, 15 минут.', topicIds: ['t_1', 't_4'] },
      { id: 'm_6', projectId: 'p_2', type: 'Шаблон', title: 'Шаблон договорённости по итогам беседы', description: 'Фиксация решения, первого шага и даты проверки.', link: 'materials/conversation-agreement.docx', notes: 'Заполняется руководителем вместе с сотрудником.', topicIds: ['t_1', 't_2'] },
      { id: 'm_7', projectId: 'p_3', type: 'Сценарий', title: 'Сценарий командного воркшопа', description: 'Пошаговый план фасилитации сессии на четыре часа.', link: 'materials/team-workshop-scenario.docx', notes: 'Предусмотреть сбор ожиданий заранее.', topicIds: ['t_9', 't_4'] },
      { id: 'm_8', projectId: 'p_3', type: 'Шаблон', title: 'Карта командных договорённостей', description: 'Общий формат фиксации правил, владельцев и сроков.', link: 'materials/team-agreements.xlsx', notes: 'Итоговый документ команды.', topicIds: ['t_9'] },
      { id: 'm_9', projectId: 'p_3', type: 'Упражнение', title: 'Упражнение «Точки передачи»', description: 'Поиск провалов на стыках ролей и процессов.', link: 'materials/handoffs-exercise.pdf', notes: 'Подходит для групп 6-12 человек.', topicIds: ['t_9', 't_8'] },
      { id: 'm_10', projectId: 'p_4', type: 'Презентация', title: 'Стратегический контекст и приоритеты', description: 'Материал для синхронизации целей и ограничений.', link: 'materials/strategy-context.pdf', notes: 'Обновлять перед каждой сессией.', topicIds: ['t_5'] },
      { id: 'm_11', projectId: 'p_4', type: 'Шаблон', title: 'Матрица инициатив и ответственности', description: 'Помогает связать приоритет, эффект, владельца и контрольную точку.', link: 'materials/initiative-matrix.xlsx', notes: 'Одна строка на каждую инициативу.', topicIds: ['t_5', 't_2'] },
      { id: 'm_12', projectId: 'p_4', type: 'Методологические материалы', title: 'Памятка модератора стратегической сессии', description: 'Вопросы для проверки фокуса и согласованности решений.', link: 'materials/strategy-facilitator-notes.pdf', notes: 'Для подготовки модератора.', topicIds: ['t_5', 't_9'] },
      { id: 'm_13', projectId: 'p_5', type: 'Презентация', title: 'Клиентский диалог: структура разговора', description: 'Этапы диалога и примеры открытых и уточняющих вопросов.', link: 'materials/customer-dialogue.pdf', notes: 'Материал для вебинара.', topicIds: ['t_7', 't_4'] },
      { id: 'm_14', projectId: 'p_5', type: 'Чек-лист', title: 'Чек-лист вопросов для выявления потребности', description: 'Подсказки для подготовки к разговору с клиентом.', link: 'materials/customer-needs-checklist.pdf', notes: 'Использовать в качестве рабочей памятки.', topicIds: ['t_7'] },
      { id: 'm_15', projectId: 'p_5', type: 'Ссылка', title: 'Пример разбора клиентского диалога', description: 'Дополнительный пример для самостоятельного анализа.', link: 'https://example.com/customer-dialogue-case', notes: 'Демонстрационная внешняя ссылка.', topicIds: ['t_7', 't_4'] }
    ];

    return {
      projects: projects.map((project) => ({
        ...project,
        authors: [],
        index: '',
        projectManager: '',
        leadMethodologist: ''
      })),
      topics,
      materials: materials.map((material) => ({ ...material, authors: [] })),
      trainers: [...DEFAULT_TRAINERS]
    };
  }

  function validateCatalog(candidate) {
    if (!candidate || typeof candidate !== 'object' ||
        !Array.isArray(candidate.projects) || !Array.isArray(candidate.topics) || !Array.isArray(candidate.materials)) {
      throw new Error('Файл должен содержать три массива: projects, topics и materials.');
    }
    if (candidate.trainers !== undefined &&
        (!Array.isArray(candidate.trainers) || !candidate.trainers.every((trainer) => typeof trainer === 'string'))) {
      throw new Error('Поле trainers должно содержать список имён тренеров.');
    }
    if (![...candidate.projects, ...candidate.materials].every((item) => item &&
      (item.authors === undefined || (Array.isArray(item.authors) && item.authors.every((author) => typeof author === 'string'))) &&
      (item.author === undefined || typeof item.author === 'string'))) {
      throw new Error('Список авторов должен содержать имена тренеров.');
    }
    const requiredProjectFields = ['id', 'title', 'type', 'participantDescription', 'methodologistDescription', 'audience', 'duration', 'goals'];
    const requiredTopicFields = ['id', 'title', 'group'];
    const requiredMaterialFields = ['id', 'projectId', 'type', 'title'];
    const hasFields = (item, fields) => item && typeof item === 'object' && fields.every((field) => typeof item[field] === 'string');

    if (!candidate.projects.every((item) => hasFields(item, requiredProjectFields))) {
      throw new Error('В массиве projects найдена запись с некорректными или отсутствующими полями.');
    }
    if (!candidate.topics.every((item) => hasFields(item, requiredTopicFields))) {
      throw new Error('В массиве topics найдена запись с некорректными или отсутствующими полями.');
    }
    if (!candidate.materials.every((item) => hasFields(item, requiredMaterialFields))) {
      throw new Error('В массиве materials найдена запись с некорректными или отсутствующими полями.');
    }

    const uniqueIds = (items, label) => {
      const ids = items.map((item) => item.id);
      if (new Set(ids).size !== ids.length) throw new Error(`В массиве ${label} есть повторяющиеся ID.`);
    };
    uniqueIds(candidate.projects, 'projects');
    uniqueIds(candidate.topics, 'topics');
    uniqueIds(candidate.materials, 'materials');

    const projectIds = new Set(candidate.projects.map((item) => item.id));
    const topicIds = new Set(candidate.topics.map((item) => item.id));
    for (const material of candidate.materials) {
      if (!projectIds.has(material.projectId)) throw new Error(`Материал «${material.title}» связан с отсутствующим проектом.`);
    }
    for (const project of candidate.projects) {
      if (Array.isArray(project.topicIds) && project.topicIds.some((id) => !topicIds.has(id))) {
        throw new Error(`В проекте «${project.title}» есть ссылка на отсутствующую тему.`);
      }
    }
    for (const material of candidate.materials) {
      if (Array.isArray(material.topicIds) && material.topicIds.some((id) => !topicIds.has(id))) {
        throw new Error(`В материале «${material.title}» есть ссылка на отсутствующую тему.`);
      }
    }

    const trainers = uniqueTrainerNames([
      ...DEFAULT_TRAINERS,
      ...(candidate.trainers || []),
      ...candidate.projects.flatMap(getEntityAuthors),
      ...candidate.materials.flatMap(getEntityAuthors)
    ]);
    const trainerNames = new Map(trainers.map((trainer) => [normalizeText(trainer), trainer]));
    const normalizeAuthors = (entity) => uniqueTrainerNames(getEntityAuthors(entity))
      .map((trainer) => trainerNames.get(normalizeText(trainer)) || trainer);

    return {
      projects: candidate.projects.map((project) => {
        const projectData = { ...project };
        delete projectData.author;
        return {
          ...projectData,
          authors: normalizeAuthors(project),
          index: typeof project.index === 'string' ? project.index : '',
          projectManager: typeof project.projectManager === 'string' ? project.projectManager : '',
          leadMethodologist: typeof project.leadMethodologist === 'string' ? project.leadMethodologist : '',
          topicIds: Array.isArray(project.topicIds) ? project.topicIds : [],
          materialIds: candidate.materials.filter((material) => material.projectId === project.id).map((material) => material.id),
          createdAt: project.createdAt || nowIso()
        };
      }),
      trainers: [...new Set(trainers)],
      topics: candidate.topics.map((topic) => ({
        ...topic,
        keywords: Array.isArray(topic.keywords) ? topic.keywords.map(String) : []
      })),
      materials: candidate.materials.map((material) => {
        const materialData = { ...material };
        delete materialData.author;
        return {
          ...materialData,
          authors: normalizeAuthors(material),
          description: typeof material.description === 'string' ? material.description : '',
          link: typeof material.link === 'string' ? material.link : '',
          notes: typeof material.notes === 'string' ? material.notes : '',
          topicIds: Array.isArray(material.topicIds) ? material.topicIds : []
        };
      })
    };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        try {
          state.data = validateCatalog(JSON.parse(raw));
          saveData(false);
          return;
        } catch (error) {
          console.warn('Локальные данные не прошли проверку. Созданы новые демонстрационные данные.', error);
        }
      }
    } catch (error) {
      console.warn('Не удалось прочитать localStorage.', error);
    }
    state.data = createDemoData();
    saveData(false);
  }

  function saveData(showMessage = false) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
      if (showMessage) showToast('Изменения сохранены в этом браузере.');
      return true;
    } catch (error) {
      console.error('Не удалось сохранить данные.', error);
      showToast('Не удалось сохранить данные в localStorage. Проверьте настройки браузера.', 'error');
      return false;
    }
  }

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast${type === 'error' ? ' error' : ''}`;
    toast.innerHTML = `<span class="toast-icon" aria-hidden="true">${type === 'error' ? '!' : '✓'}</span><span>${escapeHtml(message)}</span>`;
    $('#toastRegion').append(toast);
    const timer = window.setTimeout(() => {
      toast.remove();
      state.toastTimers.delete(timer);
    }, 3600);
    state.toastTimers.add(timer);
  }

  function pluralize(count, one, few, many) {
    const mod100 = count % 100;
    const mod10 = count % 10;
    if (mod100 >= 11 && mod100 <= 14) return many;
    if (mod10 === 1) return one;
    if (mod10 >= 2 && mod10 <= 4) return few;
    return many;
  }

  function typeClass(type) {
    const map = {
      'Тренинг': 'type-training', 'Мастер-класс': 'type-master',
      'Стратегическая сессия': 'type-strategy', 'Вебинар': 'type-webinar',
      'Воркшоп': 'type-workshop', 'Модуль программы развития': 'type-module'
    };
    return map[type] || 'type-other';
  }

  function getTopic(topicId) {
    return state.data.topics.find((topic) => topic.id === topicId);
  }

  function getProject(projectId) {
    return state.data.projects.find((project) => project.id === projectId);
  }

  function getProjectMaterials(projectId) {
    return state.data.materials.filter((material) => material.projectId === projectId);
  }

  function getTopicUsage(topicId) {
    const projects = state.data.projects.filter((project) => (project.topicIds || []).includes(topicId)).length;
    const materials = state.data.materials.filter((material) => (material.topicIds || []).includes(topicId)).length;
    return { projects, materials };
  }

  function safeLink(link) {
    const value = String(link ?? '').trim();
    if (!value) return '';
    if (/^https?:\/\//i.test(value)) return value;
    if (/^(javascript|data|vbscript):/i.test(value)) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return '';
    return value;
  }

  function renderMaterialLink(link, label = 'Открыть материал') {
    const href = safeLink(link);
    if (!href) return link ? `<span class="form-hint">${escapeHtml(link)}</span>` : '';
    const isExternal = /^https?:\/\//i.test(href);
    return `<a href="${escapeHtml(href)}" ${isExternal ? 'target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(label)}</a>`;
  }

  function renderTopicTags(topicIds, includeGroups = false) {
    const topics = (topicIds || []).map(getTopic).filter(Boolean);
    if (!topics.length) return '<span class="form-hint">Темы не указаны</span>';
    const tags = topics.map((topic) => `<span class="topic-tag">${escapeHtml(topic.title)}</span>`).join('');
    if (!includeGroups) return tags;
    const groups = [...new Set(topics.map((topic) => topic.group))];
    return tags + groups.map((group) => `<span class="topic-tag group-tag">${escapeHtml(group)}</span>`).join('');
  }

  function getSearchResults(query, typeFilter = '', groupFilter = '') {
    const normalizedQuery = normalizeText(query);
    const matchedTopicIds = new Set();
    if (normalizedQuery) {
      for (const topic of state.data.topics) {
        const haystack = normalizeText([topic.title, topic.group, ...(topic.keywords || [])].join(' '));
        if (haystack.includes(normalizedQuery)) matchedTopicIds.add(topic.id);
      }
    }

    const matchedMaterials = [];
    for (const material of state.data.materials) {
      const materialTopics = (material.topicIds || []).map(getTopic).filter(Boolean);
      const directMatch = normalizedQuery && normalizeText([
        material.title, material.description, material.notes, material.type,
        ...materialTopics.flatMap((topic) => [topic.title, topic.group, ...(topic.keywords || [])])
      ].join(' ')).includes(normalizedQuery);
      const topicMatch = (material.topicIds || []).some((id) => matchedTopicIds.has(id));
      if (normalizedQuery && (directMatch || topicMatch)) matchedMaterials.push(material);
    }

    const matchedMaterialIds = new Set(matchedMaterials.map((material) => material.id));
    const filteredProjects = state.data.projects.filter((project) => {
      if (typeFilter && project.type !== typeFilter) return false;
      const projectTopics = (project.topicIds || []).map(getTopic).filter(Boolean);
      const materialTopics = getProjectMaterials(project.id).flatMap((material) => (material.topicIds || []).map(getTopic).filter(Boolean));
      if (groupFilter && ![...projectTopics, ...materialTopics].some((topic) => topic.group === groupFilter)) return false;
      if (!normalizedQuery) return true;

      const directMatch = normalizeText([
        project.title, project.participantDescription, project.methodologistDescription,
        project.goals, project.audience, project.duration, project.type
      ].join(' ')).includes(normalizedQuery);
      const topicMatch = (project.topicIds || []).some((id) => matchedTopicIds.has(id));
      const materialMatch = getProjectMaterials(project.id).some((material) => matchedMaterialIds.has(material.id));
      return directMatch || topicMatch || materialMatch;
    });

    const visibleProjectIds = new Set(filteredProjects.map((project) => project.id));
    const visibleMaterials = matchedMaterials.filter((material) => visibleProjectIds.has(material.projectId));
    return { projects: filteredProjects, materials: visibleMaterials };
  }

  function renderProjectCard(project, query) {
    const materials = getProjectMaterials(project.id);
    const topics = (project.topicIds || []).map(getTopic).filter(Boolean);
    const groups = [...new Set(topics.map((topic) => topic.group))];
    const materialMatches = query ? materials.filter((material) => {
      const topicMatches = (material.topicIds || []).some((id) => {
        const topic = getTopic(id);
        return topic && normalizeText([topic.title, topic.group, ...(topic.keywords || [])].join(' ')).includes(normalizeText(query));
      });
      return topicMatches || normalizeText([material.title, material.description, material.notes].join(' ')).includes(normalizeText(query));
    }) : [];

    return `
      <article class="project-card">
        <div class="project-card-top">
          <span class="project-type ${typeClass(project.type)}">${escapeHtml(project.type)}</span>
          <span class="card-material-count">${materials.length} ${pluralize(materials.length, 'материал', 'материала', 'материалов')}</span>
        </div>
        <h3>${escapeHtml(project.title)}</h3>
        <p class="project-description">${escapeHtml(project.participantDescription)}</p>
        <div class="tag-list card-tags">
          ${topics.slice(0, 4).map((topic) => `<span class="topic-tag">${escapeHtml(topic.title)}</span>`).join('')}
          ${topics.length > 4 ? `<span class="topic-tag">+${topics.length - 4}</span>` : ''}
          ${groups.filter((group) => !topics.slice(0, 4).some((topic) => topic.group === group)).slice(0, 1).map((group) => `<span class="topic-tag group-tag">${escapeHtml(group)}</span>`).join('')}
        </div>
        <div class="card-meta">
          <span><span class="meta-symbol" aria-hidden="true">◷</span>${escapeHtml(project.duration || 'Длительность не указана')}</span>
          <span><span class="meta-symbol" aria-hidden="true">▣</span>${materials.length} ${pluralize(materials.length, 'материал', 'материала', 'материалов')}</span>
        </div>
        <div class="project-card-footer">
          <span class="audience-label" title="${escapeHtml(project.audience)}">${escapeHtml(project.audience || 'Аудитория не указана')}</span>
          <button class="text-button" type="button" data-action="open-project" data-id="${escapeHtml(project.id)}">Открыть проект <span aria-hidden="true">→</span></button>
        </div>
        ${materialMatches.length ? `<div class="search-hit"><strong>Совпадения в материалах:</strong> ${materialMatches.slice(0, 3).map((material) => escapeHtml(material.title)).join(' · ')}${materialMatches.length > 3 ? ` и ещё ${materialMatches.length - 3}` : ''}</div>` : ''}
      </article>`;
  }

  function renderMaterialResult(material) {
    const project = getProject(material.projectId);
    return `
      <article class="material-result">
        <div class="material-result-top">
          <span class="material-type">${escapeHtml(material.type)}</span>
          <span class="material-project">${escapeHtml(project ? project.title : 'Проект не найден')}</span>
        </div>
        <h3>${escapeHtml(material.title)}</h3>
        ${material.authors.length ? `<p class="material-author">Авторы: ${material.authors.map(escapeHtml).join(', ')}</p>` : ''}
        <p>${escapeHtml(material.description || 'Описание не добавлено.')}</p>
        <div class="tag-list" style="margin-bottom:8px">${(material.topicIds || []).map(getTopic).filter(Boolean).slice(0, 3).map((topic) => `<span class="topic-tag">${escapeHtml(topic.title)}</span>`).join('')}</div>
        ${renderMaterialLink(material.link, material.link || 'Открыть материал')}
        ${project ? `<div style="margin-top:8px"><button class="text-button" type="button" data-action="open-project" data-id="${escapeHtml(project.id)}">Перейти к проекту →</button></div>` : ''}
      </article>`;
  }

  function populateFilterOptions() {
    const typeFilter = $('#typeFilter');
    const groupFilter = $('#groupFilter');
    const topicGroupFilter = $('#topicGroupFilter');
    const currentType = typeFilter.value;
    const currentGroup = groupFilter.value;
    const currentTopicGroup = topicGroupFilter.value;
    typeFilter.innerHTML = '<option value="">Все типы</option>' + PROJECT_TYPES.map((type) => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join('');
    const groups = [...new Set([...TOPIC_GROUPS, ...state.data.topics.map((topic) => topic.group)])];
    const groupOptions = '<option value="">Все группы</option>' + groups.map((group) => `<option value="${escapeHtml(group)}">${escapeHtml(group)}</option>`).join('');
    groupFilter.innerHTML = groupOptions;
    topicGroupFilter.innerHTML = groupOptions;
    typeFilter.value = PROJECT_TYPES.includes(currentType) ? currentType : '';
    groupFilter.value = groups.includes(currentGroup) ? currentGroup : '';
    topicGroupFilter.value = groups.includes(currentTopicGroup) ? currentTopicGroup : '';
  }

  function renderCatalog() {
    populateFilterOptions();
    const query = $('#searchInput').value.trim();
    const typeFilter = $('#typeFilter').value;
    const groupFilter = $('#groupFilter').value;
    const results = getSearchResults(query, typeFilter, groupFilter);
    $('#projectGrid').innerHTML = results.projects.map((project) => renderProjectCard(project, query)).join('');
    $('#projectGrid').classList.toggle('hidden', results.projects.length === 0);
    $('#emptyState').classList.toggle('hidden', results.projects.length > 0);
    $('#projectCount').textContent = `${results.projects.length} ${pluralize(results.projects.length, 'проект', 'проекта', 'проектов')}`;
    $('#catalogTitle').textContent = query || typeFilter || groupFilter ? 'Результаты поиска' : 'Все проекты';
    $('#resultsCaption').textContent = query
      ? `Поиск по проектам, темам и материалам: «${query}»`
      : 'Подборка обучающих решений и практических инструментов';

    const materialSection = $('#materialSearchSection');
    materialSection.classList.toggle('hidden', !query || results.materials.length === 0);
    if (query && results.materials.length) {
      $('#materialCount').textContent = `${results.materials.length} ${pluralize(results.materials.length, 'материал', 'материала', 'материалов')}`;
      $('#materialResults').innerHTML = results.materials.map(renderMaterialResult).join('');
    }
    $('#topicsTabCount').textContent = state.data.topics.length;
    $('#topicList').innerHTML = renderTopicRows($('#topicSearchInput').value, $('#topicGroupFilter').value);
  }

  function renderTopicRows(query = '', groupFilter = '') {
    const normalized = normalizeText(query);
    const topics = state.data.topics.filter((topic) => {
      if (groupFilter && topic.group !== groupFilter) return false;
      if (!normalized) return true;
      return normalizeText([topic.title, topic.group, ...(topic.keywords || [])].join(' ')).includes(normalized);
    }).sort((a, b) => a.title.localeCompare(b.title, 'ru'));

    $('#topicEmptyState').classList.toggle('hidden', topics.length > 0);
    return topics.map((topic) => {
      const usage = getTopicUsage(topic.id);
      const canDelete = usage.projects === 0 && usage.materials === 0;
      return `
        <article class="topic-row">
          <div class="topic-main">
            <strong>${escapeHtml(topic.title)}</strong>
            <span class="topic-id">ID: ${escapeHtml(topic.id)}</span>
          </div>
          <div class="topic-group-cell"><span class="topic-tag group-tag">${escapeHtml(topic.group)}</span></div>
          <div class="topic-tags-cell topic-keywords">${(topic.keywords || []).map(escapeHtml).join(' · ') || 'Ключевые слова не заданы'}</div>
          <div class="topic-usage"><span><b>${usage.projects}</b> ${pluralize(usage.projects, 'проект', 'проекта', 'проектов')}</span><span><b>${usage.materials}</b> ${pluralize(usage.materials, 'материал', 'материала', 'материалов')}</span></div>
          <div class="topic-actions">
            <button class="icon-button" type="button" data-action="edit-topic" data-id="${escapeHtml(topic.id)}" aria-label="Редактировать тему ${escapeHtml(topic.title)}" title="Редактировать">✎</button>
            <button class="icon-button delete" type="button" data-action="delete-topic" data-id="${escapeHtml(topic.id)}" aria-label="Удалить тему ${escapeHtml(topic.title)}" title="Удалить" ${canDelete ? '' : 'disabled'}>×</button>
          </div>
        </article>`;
    }).join('');
  }

  function renderTopicsScreen() {
    populateFilterOptions();
    $('#topicList').innerHTML = renderTopicRows($('#topicSearchInput').value, $('#topicGroupFilter').value);
    $('#topicsTabCount').textContent = state.data.topics.length;
  }

  function getTrainerUsage(trainer) {
    const projects = state.data.projects.filter((project) => (project.authors || []).includes(trainer)).length;
    const materials = state.data.materials.filter((material) => (material.authors || []).includes(trainer)).length;
    return { projects, materials };
  }

  function renderTrainerRows(query = '') {
    const normalized = normalizeText(query);
    const trainers = state.data.trainers
      .filter((trainer) => !normalized || normalizeText(trainer).includes(normalized))
      .sort((a, b) => a.localeCompare(b, 'ru'));

    $('#trainerEmptyState').classList.toggle('hidden', trainers.length > 0);
    return trainers.map((trainer) => {
      const usage = getTrainerUsage(trainer);
      const canDelete = usage.projects === 0 && usage.materials === 0;
      return `
        <article class="trainer-row">
          <div class="trainer-main">
            <strong>${escapeHtml(trainer)}</strong>
          </div>
          <div class="trainer-usage">
            <span><b>${usage.projects}</b> ${pluralize(usage.projects, 'проект', 'проекта', 'проектов')}</span>
            <span><b>${usage.materials}</b> ${pluralize(usage.materials, 'материал', 'материала', 'материалов')}</span>
          </div>
          <div class="trainer-actions">
            <button class="icon-button" type="button" data-action="edit-trainer" data-name="${escapeHtml(trainer)}" aria-label="Редактировать тренера ${escapeHtml(trainer)}" title="Редактировать">✎</button>
            <button class="icon-button delete" type="button" data-action="delete-trainer" data-name="${escapeHtml(trainer)}" aria-label="Удалить тренера ${escapeHtml(trainer)}" title="Удалить" ${canDelete ? '' : 'disabled'}>×</button>
          </div>
        </article>`;
    }).join('');
  }

  function renderTrainersScreen() {
    $('#trainerList').innerHTML = renderTrainerRows($('#trainerSearchInput').value);
    $('#trainersTabCount').textContent = state.data.trainers.length;
  }

  function setActiveScreen(screen) {
    state.activeScreen = screen;
    $$('.nav-tab').forEach((button) => {
      const isActive = button.dataset.screen === screen;
      button.classList.toggle('is-active', isActive);
      if (isActive) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    $('#catalogScreen').classList.toggle('is-active', screen === 'catalog');
    $('#topicsScreen').classList.toggle('is-active', screen === 'topics');
    $('#trainersScreen').classList.toggle('is-active', screen === 'trainers');
    if (screen === 'catalog') renderCatalog();
    else if (screen === 'topics') renderTopicsScreen();
    else renderTrainersScreen();
  }

  function openModal(content, wide = false) {
    modalContent.innerHTML = content;
    modalPanel.classList.toggle('modal-wide', wide);
    modalBackdrop.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(() => modalPanel.focus());
  }

  function closeModal() {
    modalBackdrop.classList.add('hidden');
    document.body.style.overflow = '';
    modalContent.innerHTML = '';
    state.currentProjectId = null;
    state.stagedTopics = [];
    state.stagedMaterials = [];
  }

  function renderProjectDetail(projectId) {
    const project = getProject(projectId);
    if (!project) {
      closeModal();
      showToast('Проект не найден. Возможно, он был удалён.', 'error');
      return;
    }
    state.currentProjectId = projectId;
    const materials = getProjectMaterials(projectId);
    const topics = (project.topicIds || []).map(getTopic).filter(Boolean);
    const groups = [...new Set(topics.map((topic) => topic.group))];
    const goals = String(project.goals || '').split(/\n+/).map((goal) => goal.trim()).filter(Boolean);
    const description = state.descriptionTab === 'participant' ? project.participantDescription : project.methodologistDescription;

    openModal(`
      <div class="modal-header">
        <div>
          <div class="detail-topline"><span class="project-type ${typeClass(project.type)}">${escapeHtml(project.type)}</span></div>
          <h2 id="modalTitle">${escapeHtml(project.title)}</h2>
          <p>Карточка обучающего проекта</p>
        </div>
        <button class="modal-close" type="button" data-action="close-modal" aria-label="Закрыть">×</button>
      </div>
      <div class="modal-body">
        <div class="detail-meta-grid">
          <div class="detail-meta"><span>Аудитория</span><strong>${escapeHtml(project.audience || 'Не указана')}</strong></div>
          <div class="detail-meta"><span>Длительность</span><strong>${escapeHtml(project.duration || 'Не указана')}</strong></div>
          <div class="detail-meta"><span>Индекс</span><strong>${escapeHtml(project.index || 'Не указан')}</strong></div>
          <div class="detail-meta"><span>Авторы программы</span><strong>${escapeHtml(project.authors.join(', ') || 'Не указаны')}</strong></div>
          <div class="detail-meta"><span>Руководитель проекта</span><strong>${escapeHtml(project.projectManager || 'Не указан')}</strong></div>
          <div class="detail-meta"><span>Основной методолог</span><strong>${escapeHtml(project.leadMethodologist || 'Не указан')}</strong></div>
          <div class="detail-meta"><span>Материалы</span><strong>${materials.length} ${pluralize(materials.length, 'файл', 'материала', 'материалов')}</strong></div>
        </div>
        <section class="detail-section">
          <h3>Цели проекта</h3>
          ${goals.length ? `<ul class="goal-list">${goals.map((goal) => `<li>${escapeHtml(goal)}</li>`).join('')}</ul>` : '<p>Цели не указаны.</p>'}
        </section>
        <section class="detail-section">
          <h3>Темы и тематические группы</h3>
          <div class="tag-list">${topics.map((topic) => `<span class="topic-tag">${escapeHtml(topic.title)}</span>`).join('') || '<span class="form-hint">Темы не указаны</span>'}${groups.map((group) => `<span class="topic-tag group-tag">${escapeHtml(group)}</span>`).join('')}</div>
        </section>
        <section class="detail-section">
          <div class="description-tabs" role="tablist" aria-label="Варианты описания">
            <button class="description-tab ${state.descriptionTab === 'participant' ? 'is-active' : ''}" type="button" role="tab" aria-selected="${state.descriptionTab === 'participant'}" data-action="description-tab" data-tab="participant">Для участников</button>
            <button class="description-tab ${state.descriptionTab === 'methodologist' ? 'is-active' : ''}" type="button" role="tab" aria-selected="${state.descriptionTab === 'methodologist'}" data-action="description-tab" data-tab="methodologist">Для методологов</button>
          </div>
          <div class="description-panel">
            ${project.authors.length ? `<p class="description-author">Авторы программы: ${project.authors.map(escapeHtml).join(', ')}</p>` : ''}
            <p>${escapeHtml(description || 'Описание не добавлено.')}</p>
          </div>
        </section>
        <section class="detail-section">
          <div class="materials-heading">
            <h3>Материалы проекта <span class="result-count">${materials.length}</span></h3>
            <button class="button button-secondary" type="button" data-action="add-material" data-project-id="${escapeHtml(project.id)}">+ Добавить материал</button>
          </div>
          <div class="material-list" style="margin-top:10px">
            ${materials.length ? materials.map((material) => `
              <div class="material-item">
                <div class="material-item-main">
                  <span class="material-type">${escapeHtml(material.type)}</span>
                  <strong>${escapeHtml(material.title)}</strong>
                  ${material.authors.length ? `<p class="material-author">Авторы: ${material.authors.map(escapeHtml).join(', ')}</p>` : ''}
                  <p>${escapeHtml(material.description || 'Описание не добавлено.')}</p>
                  ${renderMaterialLink(material.link, material.link || 'Открыть материал')}
                  ${material.topicIds && material.topicIds.length ? `<div class="tag-list" style="margin-top:8px">${renderTopicTags(material.topicIds)}</div>` : ''}
                </div>
                <div class="material-item-actions">
                  <button class="icon-button" type="button" data-action="edit-material" data-id="${escapeHtml(material.id)}" aria-label="Редактировать материал" title="Редактировать">✎</button>
                  <button class="icon-button delete" type="button" data-action="delete-material" data-id="${escapeHtml(material.id)}" aria-label="Удалить материал" title="Удалить">×</button>
                </div>
              </div>`).join('') : '<div class="material-empty">К этому проекту пока не добавлены материалы.</div>'}
          </div>
        </section>
      </div>
      <div class="modal-footer">
        <button class="button button-danger-quiet" type="button" data-action="delete-project" data-id="${escapeHtml(project.id)}">Удалить проект</button>
        <div class="modal-footer-right">
          <button class="button button-secondary" type="button" data-action="close-modal">Назад в каталог</button>
          <button class="button button-primary" type="button" data-action="edit-project" data-id="${escapeHtml(project.id)}">Редактировать</button>
        </div>
      </div>`, true);
  }

  function renderTopicCheckboxes(selectedIds = [], staged = []) {
    const options = state.data.topics.map((topic) => `
      <label class="checkbox-option"><input type="checkbox" name="topicIds" value="${escapeHtml(topic.id)}" ${selectedIds.includes(topic.id) ? 'checked' : ''}> <span>${escapeHtml(topic.title)} <span class="form-hint">· ${escapeHtml(topic.group)}</span></span></label>`).join('');
    const stagedOptions = staged.map((topic, index) => `
      <label class="checkbox-option"><input type="checkbox" name="stagedTopicIds" value="${index}" checked> <span>${escapeHtml(topic.title)} <span class="form-hint">· новая тема</span></span></label>`).join('');
    return options + stagedOptions || '<span class="form-hint">Тем пока нет. Добавьте новую тему ниже.</span>';
  }

  function renderTrainerCheckboxes(fieldName, selected = []) {
    return state.data.trainers.map((trainer) => `
      <label class="checkbox-option"><input type="checkbox" name="${fieldName}" value="${escapeHtml(trainer)}" ${selected.includes(trainer) ? 'checked' : ''}> <span>${escapeHtml(trainer)}</span></label>`
    ).join('') || '<span class="form-hint">В справочнике пока нет тренеров.</span>';
  }

  function renderProjectForm(projectId = null) {
    const project = projectId ? getProject(projectId) : null;
    state.currentProjectId = projectId;
    state.stagedTopics = [];
    state.stagedMaterials = [];
    const selectedTopics = project ? project.topicIds || [] : [];
    const materialOptions = MATERIAL_TYPES.map((type) => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join('');
    const projectTypeOptions = PROJECT_TYPES.map((type) => `<option value="${escapeHtml(type)}" ${project && project.type === type ? 'selected' : (!project && type === 'Тренинг' ? 'selected' : '')}>${escapeHtml(type)}</option>`).join('');

    openModal(`
      <div class="modal-header">
        <div><p class="eyebrow">КАРТОЧКА ПРОЕКТА</p><h2 id="modalTitle">${project ? 'Редактировать проект' : 'Новый обучающий проект'}</h2><p>Заполните описание и свяжите проект с темами и материалами.</p></div>
        <button class="modal-close" type="button" data-action="close-modal" aria-label="Закрыть">×</button>
      </div>
      <form id="projectForm" class="modal-body" novalidate>
        <div class="form-grid">
          <div class="form-field full"><label for="projectTitle">Название проекта <span class="required-mark">*</span></label><input id="projectTitle" name="title" required maxlength="160" placeholder="Например, Эффективная коммуникация руководителя" value="${escapeHtml(project?.title || '')}"></div>
          <div class="form-field"><label for="projectType">Тип проекта <span class="required-mark">*</span></label><select id="projectType" name="type" required>${projectTypeOptions}</select></div>
          <div class="form-field"><label for="projectDuration">Длительность</label><input id="projectDuration" name="duration" placeholder="Например, 1 день · 7 часов" value="${escapeHtml(project?.duration || '')}"></div>
          <div class="form-field"><label for="projectIndex">Индекс</label><input id="projectIndex" name="index" value="${escapeHtml(project?.index || '')}" placeholder="Введите индекс"></div>
          <div class="form-field full"><label>Авторы / тренеры</label><div class="checkbox-grid">${renderTrainerCheckboxes('projectAuthors', project?.authors || [])}</div></div>
          <div class="form-field"><label for="projectManager">Руководитель проекта</label><input id="projectManager" name="projectManager" value="${escapeHtml(project?.projectManager || '')}" placeholder="Имя руководителя"></div>
          <div class="form-field"><label for="leadMethodologist">Основной методолог</label><input id="leadMethodologist" name="leadMethodologist" value="${escapeHtml(project?.leadMethodologist || '')}" placeholder="Имя методолога"></div>
          <div class="form-field full"><label for="participantDescription">Краткое описание для участников <span class="required-mark">*</span></label><textarea id="participantDescription" name="participantDescription" required placeholder="Что участники узнают и смогут применять...">${escapeHtml(project?.participantDescription || '')}</textarea></div>
          <div class="form-field full"><label for="methodologistDescription">Подробное описание для методологов и тренеров <span class="required-mark">*</span></label><textarea id="methodologistDescription" name="methodologistDescription" required rows="5" placeholder="Методика, логика программы, форматы работы, рекомендации ведущему...">${escapeHtml(project?.methodologistDescription || '')}</textarea></div>
          <div class="form-field full"><label for="projectGoals">Цели проекта</label><textarea id="projectGoals" name="goals" placeholder="Каждую цель укажите с новой строки">${escapeHtml(project?.goals || '')}</textarea><span class="form-hint">Каждая строка станет отдельной целью в карточке проекта.</span></div>
          <div class="form-field full"><label for="projectAudience">Аудитория</label><input id="projectAudience" name="audience" placeholder="Например, руководители команд и линейные менеджеры" value="${escapeHtml(project?.audience || '')}"></div>

          <div class="form-section-title">Темы проекта</div>
          <div class="form-field full">
            <span class="field-label">Выберите существующие темы</span>
            <div class="checkbox-grid" id="projectTopicOptions">${renderTopicCheckboxes(selectedTopics)}</div>
          </div>
          <div class="form-field full">
            <div class="inline-add-panel">
              <div class="inline-add-header"><strong>Добавить новую тему к проекту</strong><span class="form-hint">Тема попадёт в общий справочник после сохранения проекта</span></div>
              <div class="inline-add-grid">
                <div class="form-field"><label for="newTopicTitle">Название темы</label><input id="newTopicTitle" placeholder="Например, Управление конфликтами"></div>
                <div class="form-field"><label for="newTopicGroup">Тематическая группа</label><select id="newTopicGroup">${TOPIC_GROUPS.map((group) => `<option value="${escapeHtml(group)}">${escapeHtml(group)}</option>`).join('')}</select></div>
                <div class="form-field full"><label for="newTopicKeywords">Ключевые слова</label><input id="newTopicKeywords" placeholder="конфликт, переговоры, сложный разговор"></div>
              </div>
              <div class="inline-add-actions"><button class="button button-secondary" type="button" data-action="stage-topic">Добавить тему</button></div>
              <div id="stagedTopicList" class="tag-list" style="margin-top:8px"></div>
            </div>
          </div>

          <div class="form-section-title">Материалы проекта</div>
          <div class="form-field full">
            <div class="inline-add-panel">
              <div class="inline-add-header"><strong>Добавить несколько материалов</strong><span class="form-hint">Файл не загружается, сохраняется только ссылка или путь</span></div>
              <div class="inline-add-grid">
                <div class="form-field"><label for="draftMaterialType">Тип материала</label><select id="draftMaterialType">${materialOptions}</select></div>
                <div class="form-field"><label for="draftMaterialTitle">Название материала</label><input id="draftMaterialTitle" placeholder="Например, Чек-лист руководителя"></div>
                <div class="form-field full"><span class="field-label">Авторы / тренеры материала</span><div class="checkbox-grid">${renderTrainerCheckboxes('draftMaterialAuthors')}</div></div>
                <div class="form-field full"><label for="draftMaterialDescription">Краткое описание</label><input id="draftMaterialDescription" placeholder="Для чего нужен материал"></div>
                <div class="form-field full"><label for="draftMaterialLink">Ссылка или путь к файлу</label><input id="draftMaterialLink" placeholder="materials/checklist.pdf или https://example.com"></div>
                <div class="form-field full"><label for="draftMaterialNotes">Заметки</label><input id="draftMaterialNotes" placeholder="Внутренние комментарии"></div>
                <div class="form-field full"><label for="draftMaterialTopics">Темы материала</label><select id="draftMaterialTopics" multiple size="3">${state.data.topics.map((topic) => `<option value="${escapeHtml(topic.id)}">${escapeHtml(topic.title)}</option>`).join('')}</select><span class="form-hint">Для выбора нескольких тем используйте Ctrl (Windows) или Command (Mac).</span></div>
              </div>
              <div class="inline-add-actions"><button class="button button-secondary" type="button" data-action="stage-material">Добавить материал в список</button></div>
              <div id="stagedMaterialList" class="staged-materials" style="margin-top:9px"></div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <span class="form-hint"><span class="required-mark">*</span> Обязательные поля</span>
          <div class="modal-footer-right"><button class="button button-secondary" type="button" data-action="close-modal">Отмена</button><button class="button button-primary" type="submit">${project ? 'Сохранить изменения' : 'Сохранить проект'}</button></div>
        </div>
      </form>`, true);
  }

  function addStagedTopic() {
    const titleInput = $('#newTopicTitle', modalContent);
    const groupInput = $('#newTopicGroup', modalContent);
    const keywordsInput = $('#newTopicKeywords', modalContent);
    const title = titleInput.value.trim();
    if (!title) {
      titleInput.focus();
      showToast('Введите название новой темы.', 'error');
      return;
    }
    const normalizedTitle = normalizeText(title);
    const exists = state.data.topics.some((topic) => normalizeText(topic.title) === normalizedTitle) || state.stagedTopics.some((topic) => normalizeText(topic.title) === normalizedTitle);
    if (exists) {
      showToast('Тема с таким названием уже есть в справочнике или списке.', 'error');
      return;
    }
    state.stagedTopics.push({ title, group: groupInput.value, keywords: splitKeywords(keywordsInput.value) });
    const options = $('#projectTopicOptions', modalContent);
    options.innerHTML = renderTopicCheckboxes($$('input[name="topicIds"]:checked', options).map((input) => input.value), state.stagedTopics);
    $('#stagedTopicList', modalContent).innerHTML = state.stagedTopics.map((topic, index) => `<span class="topic-tag">${escapeHtml(topic.title)} <button type="button" data-action="remove-staged-topic" data-index="${index}" aria-label="Убрать тему" style="border:0;background:none;color:inherit;padding:0 0 0 4px">×</button></span>`).join('');
    titleInput.value = '';
    keywordsInput.value = '';
    showToast('Тема добавлена к проекту.');
  }

  function addStagedMaterial() {
    const titleInput = $('#draftMaterialTitle', modalContent);
    const title = titleInput.value.trim();
    if (!title) {
      titleInput.focus();
      showToast('Укажите название материала.', 'error');
      return;
    }
    const selectedTopics = $$('#draftMaterialTopics option:checked', modalContent).map((option) => option.value);
    state.stagedMaterials.push({
      type: $('#draftMaterialType', modalContent).value,
      title,
      authors: $$('input[name="draftMaterialAuthors"]:checked', modalContent).map((input) => input.value),
      description: $('#draftMaterialDescription', modalContent).value.trim(),
      link: $('#draftMaterialLink', modalContent).value.trim(),
      notes: $('#draftMaterialNotes', modalContent).value.trim(),
      topicIds: selectedTopics
    });
    $('#stagedMaterialList', modalContent).innerHTML = state.stagedMaterials.map((material, index) => `
      <div class="staged-material"><span><b>${escapeHtml(material.type)}</b> · ${escapeHtml(material.title)}${material.authors.length ? ` · ${material.authors.map(escapeHtml).join(', ')}` : ''}</span><button class="icon-button delete" type="button" data-action="remove-staged-material" data-index="${index}" aria-label="Удалить из списка">×</button></div>`).join('');
    titleInput.value = '';
    $('#draftMaterialDescription', modalContent).value = '';
    $('#draftMaterialLink', modalContent).value = '';
    $('#draftMaterialNotes', modalContent).value = '';
    $$('#draftMaterialTopics option', modalContent).forEach((option) => { option.selected = false; });
    showToast('Материал добавлен в список проекта.');
  }

  function saveProjectForm(form) {
    if (!form.reportValidity()) return;
    const formData = new FormData(form);
    const projectId = state.currentProjectId;
    const existing = projectId ? getProject(projectId) : null;
    const chosenTopicIds = $$('input[name="topicIds"]:checked', form).map((input) => input.value);
    const createdTopicIds = state.stagedTopics.map((topic) => {
      const id = makeId('t');
      state.data.topics.push({ id, title: topic.title, group: topic.group, keywords: topic.keywords });
      return id;
    });
    const materialIds = existing ? [...(existing.materialIds || [])] : [];
    const project = {
      id: existing ? existing.id : makeId('p'),
      title: String(formData.get('title')).trim(),
      type: String(formData.get('type')),
      participantDescription: String(formData.get('participantDescription')).trim(),
      methodologistDescription: String(formData.get('methodologistDescription')).trim(),
      audience: String(formData.get('audience') || '').trim(),
      duration: String(formData.get('duration') || '').trim(),
      goals: String(formData.get('goals') || '').trim(),
      index: String(formData.get('index') || '').trim(),
      authors: $$('input[name="projectAuthors"]:checked', form).map((input) => input.value),
      projectManager: String(formData.get('projectManager') || '').trim(),
      leadMethodologist: String(formData.get('leadMethodologist') || '').trim(),
      topicIds: [...new Set([...chosenTopicIds, ...createdTopicIds])],
      materialIds,
      createdAt: existing ? existing.createdAt : nowIso()
    };

    for (const draft of state.stagedMaterials) {
      const materialId = makeId('m');
      state.data.materials.push({ id: materialId, projectId: project.id, ...draft });
      project.materialIds.push(materialId);
    }

    if (existing) {
      state.data.projects = state.data.projects.map((item) => item.id === existing.id ? project : item);
    } else {
      state.data.projects.unshift(project);
    }
    saveData(false);
    closeModal();
    renderAll();
    if (existing) showToast('Изменения проекта сохранены.');
    else showToast('Новый проект добавлен в каталог.');
  }

  function renderMaterialForm(projectId, materialId = null) {
    const project = getProject(projectId);
    const material = materialId ? state.data.materials.find((item) => item.id === materialId) : null;
    if (!project) return;
    state.currentProjectId = projectId;
    const typeOptions = MATERIAL_TYPES.map((type) => `<option value="${escapeHtml(type)}" ${material && material.type === type ? 'selected' : ''}>${escapeHtml(type)}</option>`).join('');
    openModal(`
      <div class="modal-header"><div><p class="eyebrow">МАТЕРИАЛ ПРОЕКТА</p><h2 id="modalTitle">${material ? 'Редактировать материал' : 'Новый материал'}</h2><p>${escapeHtml(project.title)}</p></div><button class="modal-close" type="button" data-action="close-modal" aria-label="Закрыть">×</button></div>
      <form id="materialForm" class="modal-body">
        <input type="hidden" name="materialId" value="${escapeHtml(material?.id || '')}">
        <div class="form-grid">
          <div class="form-field"><label for="materialType">Тип материала <span class="required-mark">*</span></label><select id="materialType" name="type" required>${typeOptions}</select></div>
          <div class="form-field"><label for="materialTitle">Название <span class="required-mark">*</span></label><input id="materialTitle" name="title" required maxlength="160" value="${escapeHtml(material?.title || '')}" placeholder="Название материала"></div>
          <div class="form-field full"><span class="field-label">Авторы / тренеры материала</span><div class="checkbox-grid">${renderTrainerCheckboxes('materialAuthors', material?.authors || [])}</div></div>
          <div class="form-field full"><label for="materialDescription">Краткое описание</label><textarea id="materialDescription" name="description" rows="3" placeholder="Для чего нужен этот материал">${escapeHtml(material?.description || '')}</textarea></div>
          <div class="form-field full"><label for="materialLink">Ссылка или путь к файлу</label><input id="materialLink" name="link" value="${escapeHtml(material?.link || '')}" placeholder="materials/guide.pdf или https://example.com"><span class="form-hint">Файл не загружается. Укажите путь, который будет доступен пользователю локально, или веб-ссылку.</span></div>
          <div class="form-field full"><label for="materialNotes">Заметки</label><textarea id="materialNotes" name="notes" rows="2" placeholder="Внутренние комментарии">${escapeHtml(material?.notes || '')}</textarea></div>
          <div class="form-field full"><span class="field-label">Темы материала</span><div class="checkbox-grid">${renderTopicCheckboxes(material?.topicIds || project.topicIds || [])}</div></div>
        </div>
        <div class="modal-footer"><span class="form-hint"><span class="required-mark">*</span> Обязательные поля</span><div class="modal-footer-right"><button class="button button-secondary" type="button" data-action="back-to-project">Отмена</button><button class="button button-primary" type="submit">Сохранить материал</button></div></div>
      </form>`, false);
  }

  function saveMaterialForm(form) {
    if (!form.reportValidity()) return;
    const formData = new FormData(form);
    const projectId = state.currentProjectId;
    const project = getProject(projectId);
    if (!project) return;
    const existingId = String(formData.get('materialId') || '');
    const existing = existingId ? state.data.materials.find((item) => item.id === existingId) : null;
    const material = {
      id: existing ? existing.id : makeId('m'),
      projectId,
      type: String(formData.get('type')),
      title: String(formData.get('title')).trim(),
      authors: $$('input[name="materialAuthors"]:checked', form).map((input) => input.value),
      description: String(formData.get('description') || '').trim(),
      link: String(formData.get('link') || '').trim(),
      notes: String(formData.get('notes') || '').trim(),
      topicIds: $$('input[name="topicIds"]:checked', form).map((input) => input.value)
    };
    if (existing) {
      state.data.materials = state.data.materials.map((item) => item.id === existing.id ? material : item);
    } else {
      state.data.materials.push(material);
      project.materialIds = [...(project.materialIds || []), material.id];
    }
    saveData(false);
    renderProjectDetail(projectId);
    showToast(existing ? 'Материал обновлён.' : 'Материал добавлен к проекту.');
  }

  function renderTopicForm(topicId = null) {
    const topic = topicId ? getTopic(topicId) : null;
    const groupOptions = [...new Set([...TOPIC_GROUPS, ...state.data.topics.map((item) => item.group)])];
    openModal(`
      <div class="modal-header"><div><p class="eyebrow">СПРАВОЧНИК ТЕМ</p><h2 id="modalTitle">${topic ? 'Редактировать тему' : 'Новая тема'}</h2><p>Одна тема может использоваться в нескольких проектах и материалах.</p></div><button class="modal-close" type="button" data-action="close-modal" aria-label="Закрыть">×</button></div>
      <form id="topicForm" class="modal-body">
        <input type="hidden" name="topicId" value="${escapeHtml(topic?.id || '')}">
        <div class="form-grid">
          <div class="form-field full"><label for="topicTitle">Название темы <span class="required-mark">*</span></label><input id="topicTitle" name="title" required maxlength="140" value="${escapeHtml(topic?.title || '')}" placeholder="Например, Обратная связь подчинённому"></div>
          <div class="form-field full"><label for="topicGroup">Тематическая группа <span class="required-mark">*</span></label><select id="topicGroup" name="group" required>${groupOptions.map((group) => `<option value="${escapeHtml(group)}" ${topic?.group === group ? 'selected' : ''}>${escapeHtml(group)}</option>`).join('')}</select></div>
          <div class="form-field full"><label for="topicKeywords">Ключевые слова для поиска</label><textarea id="topicKeywords" name="keywords" rows="3" placeholder="обратная связь, фидбек, развивающая беседа">${escapeHtml((topic?.keywords || []).join(', '))}</textarea><span class="form-hint">Разделяйте ключевые слова запятой или новой строкой.</span></div>
        </div>
        <div class="modal-footer"><span class="form-hint"><span class="required-mark">*</span> Обязательные поля</span><div class="modal-footer-right"><button class="button button-secondary" type="button" data-action="close-modal">Отмена</button><button class="button button-primary" type="submit">${topic ? 'Сохранить изменения' : 'Добавить тему'}</button></div></div>
      </form>`);
  }

  function saveTopicForm(form) {
    if (!form.reportValidity()) return;
    const formData = new FormData(form);
    const topicId = String(formData.get('topicId') || '');
    const existing = topicId ? getTopic(topicId) : null;
    const title = String(formData.get('title')).trim();
    const duplicate = state.data.topics.some((topic) => topic.id !== topicId && normalizeText(topic.title) === normalizeText(title));
    if (duplicate) {
      showToast('Тема с таким названием уже существует.', 'error');
      return;
    }
    const topic = {
      id: existing ? existing.id : makeId('t'),
      title,
      group: String(formData.get('group')),
      keywords: splitKeywords(formData.get('keywords'))
    };
    if (existing) state.data.topics = state.data.topics.map((item) => item.id === existing.id ? topic : item);
    else state.data.topics.push(topic);
    saveData(false);
    closeModal();
    renderAll();
    showToast(existing ? 'Тема обновлена.' : 'Новая тема добавлена.');
  }

  function renderTrainerForm(existingName = null) {
    openModal(`
      <div class="modal-header">
        <div><p class="eyebrow">СПРАВОЧНИК ТРЕНЕРОВ</p><h2 id="modalTitle">${existingName ? 'Редактировать тренера' : 'Новый тренер'}</h2><p>Тренер будет доступен для выбора автора у проектов и материалов.</p></div>
        <button class="modal-close" type="button" data-action="close-modal" aria-label="Закрыть">×</button>
      </div>
      <form id="trainerForm" class="modal-body">
        <input type="hidden" name="originalName" value="${escapeHtml(existingName || '')}">
        <div class="form-grid">
          <div class="form-field full"><label for="trainerName">Имя тренера <span class="required-mark">*</span></label><input id="trainerName" name="name" required maxlength="120" value="${escapeHtml(existingName || '')}" placeholder="Например, Иванова Елена"></div>
        </div>
        <div class="modal-footer"><span class="form-hint"><span class="required-mark">*</span> Обязательные поля</span><div class="modal-footer-right"><button class="button button-secondary" type="button" data-action="close-modal">Отмена</button><button class="button button-primary" type="submit">${existingName ? 'Сохранить изменения' : 'Добавить тренера'}</button></div></div>
      </form>`);
  }

  function saveTrainerForm(form) {
    if (!form.reportValidity()) return;
    const formData = new FormData(form);
    const originalName = String(formData.get('originalName') || '');
    const name = String(formData.get('name') || '').trim();
    if (!name) {
      $('#trainerName', form).focus();
      showToast('Введите имя тренера.', 'error');
      return;
    }
    const existing = state.data.trainers.find((trainer) => trainer === originalName);
    const duplicate = state.data.trainers.some((trainer) =>
      trainer !== originalName && normalizeText(trainer) === normalizeText(name)
    );
    if (duplicate) {
      showToast('Тренер с таким именем уже есть в справочнике.', 'error');
      return;
    }

    if (existing) {
      state.data.trainers = state.data.trainers.map((trainer) => trainer === existing ? name : trainer);
      state.data.projects.forEach((project) => {
        project.authors = (project.authors || []).map((author) => author === existing ? name : author);
      });
      state.data.materials.forEach((material) => {
        material.authors = (material.authors || []).map((author) => author === existing ? name : author);
      });
    } else {
      state.data.trainers.push(name);
    }
    saveData(false);
    closeModal();
    renderAll();
    showToast(existing ? 'Тренер обновлён.' : 'Тренер добавлен в справочник.');
  }

  function deleteTrainer(name) {
    const usage = getTrainerUsage(name);
    if (usage.projects || usage.materials) {
      showToast('Нельзя удалить тренера, пока он указан автором проекта или материала.', 'error');
      return;
    }
    if (!window.confirm(`Удалить тренера «${name}» из справочника?`)) return;
    state.data.trainers = state.data.trainers.filter((trainer) => trainer !== name);
    saveData(false);
    renderTrainersScreen();
    showToast('Тренер удалён из справочника.');
  }

  function deleteProject(projectId) {
    const project = getProject(projectId);
    if (!project) return;
    if (!window.confirm(`Удалить проект «${project.title}» и все связанные с ним материалы? Это действие нельзя отменить.`)) return;
    const materialIds = new Set(state.data.materials.filter((material) => material.projectId === projectId).map((material) => material.id));
    state.data.projects = state.data.projects.filter((item) => item.id !== projectId);
    state.data.materials = state.data.materials.filter((material) => material.projectId !== projectId);
    closeModal();
    saveData(false);
    renderAll();
    showToast(`Проект удалён. Удалено материалов: ${materialIds.size}.`);
  }

  function deleteMaterial(materialId) {
    const material = state.data.materials.find((item) => item.id === materialId);
    if (!material) return;
    if (!window.confirm(`Удалить материал «${material.title}»?`)) return;
    const projectId = material.projectId;
    state.data.materials = state.data.materials.filter((item) => item.id !== materialId);
    const project = getProject(projectId);
    if (project) project.materialIds = (project.materialIds || []).filter((id) => id !== materialId);
    saveData(false);
    renderProjectDetail(projectId);
    showToast('Материал удалён.');
  }

  function deleteTopic(topicId) {
    const topic = getTopic(topicId);
    if (!topic) return;
    const usage = getTopicUsage(topicId);
    if (usage.projects || usage.materials) {
      showToast('Нельзя удалить тему, пока она связана с проектами или материалами.', 'error');
      return;
    }
    if (!window.confirm(`Удалить тему «${topic.title}»?`)) return;
    state.data.topics = state.data.topics.filter((item) => item.id !== topicId);
    saveData(false);
    renderAll();
    showToast('Тема удалена.');
  }

  function exportData() {
    try {
      const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'training-catalog.json';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Экспорт подготовлен: training-catalog.json');
    } catch (error) {
      console.error(error);
      showToast('Не удалось экспортировать данные.', 'error');
    }
  }

  async function importData(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validated = validateCatalog(parsed);
      if (!window.confirm(`Импорт заменит текущие данные. В файле: ${validated.projects.length} проектов, ${validated.topics.length} тем, ${validated.materials.length} материалов и ${validated.trainers.length} тренеров. Продолжить?`)) return;
      state.data = validated;
      saveData(false);
      closeModal();
      $('#searchInput').value = '';
      $('#topicSearchInput').value = '';
      $('#typeFilter').value = '';
      $('#groupFilter').value = '';
      $('#topicGroupFilter').value = '';
      renderAll();
      showToast('Данные успешно импортированы.');
    } catch (error) {
      console.error(error);
      showToast(`Импорт не выполнен: ${error.message || 'проверьте формат JSON.'}`, 'error');
    } finally {
      $('#importFileInput').value = '';
    }
  }

  function resetDemoData() {
    if (!window.confirm('Заменить текущие данные исходным демонстрационным набором? Все внесённые изменения будут потеряны.')) return;
    state.data = createDemoData();
    saveData(false);
    $('#searchInput').value = '';
    $('#topicSearchInput').value = '';
    $('#typeFilter').value = '';
    $('#groupFilter').value = '';
    $('#topicGroupFilter').value = '';
    closeModal();
    renderAll();
    showToast('Демонстрационные данные восстановлены.');
  }

  function renderAll() {
    renderCatalog();
    renderTopicsScreen();
    renderTrainersScreen();
  }

  function handleAction(action, target) {
    const id = target.dataset.id;
    switch (action) {
      case 'close-modal':
        closeModal();
        break;
      case 'open-project':
        state.descriptionTab = 'participant';
        renderProjectDetail(id);
        break;
      case 'description-tab':
        state.descriptionTab = target.dataset.tab === 'methodologist' ? 'methodologist' : 'participant';
        if (state.currentProjectId) renderProjectDetail(state.currentProjectId);
        break;
      case 'edit-project':
        renderProjectForm(id);
        break;
      case 'delete-project':
        deleteProject(id);
        break;
      case 'add-material':
        renderMaterialForm(target.dataset.projectId || state.currentProjectId);
        break;
      case 'edit-material': {
        const material = state.data.materials.find((item) => item.id === id);
        if (material) renderMaterialForm(material.projectId, material.id);
        break;
      }
      case 'delete-material':
        deleteMaterial(id);
        break;
      case 'back-to-project':
        if (state.currentProjectId) renderProjectDetail(state.currentProjectId);
        else closeModal();
        break;
      case 'stage-topic':
        addStagedTopic();
        break;
      case 'remove-staged-topic': {
        const index = Number(target.dataset.index);
        state.stagedTopics.splice(index, 1);
        const options = $('#projectTopicOptions', modalContent);
        const selected = $$('input[name="topicIds"]:checked', options).map((input) => input.value);
        options.innerHTML = renderTopicCheckboxes(selected, state.stagedTopics);
        $('#stagedTopicList', modalContent).innerHTML = state.stagedTopics.map((topic, itemIndex) => `<span class="topic-tag">${escapeHtml(topic.title)} <button type="button" data-action="remove-staged-topic" data-index="${itemIndex}" aria-label="Убрать тему" style="border:0;background:none;color:inherit;padding:0 0 0 4px">×</button></span>`).join('');
        break;
      }
      case 'stage-material':
        addStagedMaterial();
        break;
      case 'remove-staged-material':
        state.stagedMaterials.splice(Number(target.dataset.index), 1);
        $('#stagedMaterialList', modalContent).innerHTML = state.stagedMaterials.map((material, index) => `<div class="staged-material"><span><b>${escapeHtml(material.type)}</b> · ${escapeHtml(material.title)}${material.authors.length ? ` · ${material.authors.map(escapeHtml).join(', ')}` : ''}</span><button class="icon-button delete" type="button" data-action="remove-staged-material" data-index="${index}" aria-label="Удалить из списка">×</button></div>`).join('');
        break;
      case 'edit-topic':
        renderTopicForm(id);
        break;
      case 'delete-topic':
        deleteTopic(id);
        break;
      case 'edit-trainer':
        renderTrainerForm(target.dataset.name);
        break;
      case 'delete-trainer':
        deleteTrainer(target.dataset.name);
        break;
      default:
        break;
    }
  }

  function attachEvents() {
    document.addEventListener('click', (event) => {
      const actionTarget = event.target.closest('[data-action]');
      if (actionTarget) {
        event.preventDefault();
        handleAction(actionTarget.dataset.action, actionTarget);
        return;
      }
      const navTarget = event.target.closest('[data-screen]');
      if (navTarget) {
        setActiveScreen(navTarget.dataset.screen);
        return;
      }
    });

    modalContent.addEventListener('submit', (event) => {
      const form = event.target;
      if (form.id === 'projectForm') {
        event.preventDefault();
        saveProjectForm(form);
      } else if (form.id === 'materialForm') {
        event.preventDefault();
        saveMaterialForm(form);
      } else if (form.id === 'topicForm') {
        event.preventDefault();
        saveTopicForm(form);
      } else if (form.id === 'trainerForm') {
        event.preventDefault();
        saveTrainerForm(form);
      }
    });

    modalBackdrop.addEventListener('click', (event) => {
      if (event.target === modalBackdrop) closeModal();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !modalBackdrop.classList.contains('hidden')) closeModal();
    });

    $('#addProjectBtn').addEventListener('click', () => renderProjectForm());
    $('#addTopicBtn').addEventListener('click', () => renderTopicForm());
    $('#addTrainerBtn').addEventListener('click', () => renderTrainerForm());
    $('#searchInput').addEventListener('input', renderCatalog);
    $('#typeFilter').addEventListener('change', renderCatalog);
    $('#groupFilter').addEventListener('change', renderCatalog);
    $('#resetFiltersBtn').addEventListener('click', resetFilters);
    $('#emptyResetBtn').addEventListener('click', resetFilters);
    $('#topicSearchInput').addEventListener('input', renderTopicsScreen);
    $('#topicGroupFilter').addEventListener('change', renderTopicsScreen);
    $('#trainerSearchInput').addEventListener('input', renderTrainersScreen);
    $('#exportBtn').addEventListener('click', exportData);
    $('#importBtn').addEventListener('click', () => $('#importFileInput').click());
    $('#importFileInput').addEventListener('change', (event) => importData(event.target.files[0]));
    $('#resetDemoBtn').addEventListener('click', resetDemoData);
  }

  function resetFilters() {
    $('#searchInput').value = '';
    $('#typeFilter').value = '';
    $('#groupFilter').value = '';
    renderCatalog();
  }

  function init() {
    loadData();
    attachEvents();
    renderAll();
  }

  init();
})();

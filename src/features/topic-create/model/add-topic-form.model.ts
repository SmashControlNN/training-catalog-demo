export interface AddTopicFormValues {
  title: string;
  group: string;
  keywords: string;
}

export interface AddTopicFormErrors {
  title?: string;
  group?: string;
  keywords?: string;
}

export interface AddTopicFormSubmitPayload {
  title: string;
  group: string;
  keywords: string[];
}

export const initialAddTopicFormValues: AddTopicFormValues = {
  title: "",
  group: "",
  keywords: "",
};

export const validateAddTopicForm = (
  values: AddTopicFormValues,
  groups: string[],
): AddTopicFormErrors => {
  const errors: AddTopicFormErrors = {};

  if (!values.title.trim()) {
    errors.title = "Введите название темы";
  }

  if (!values.group.trim()) {
    errors.group = "Выберите тематическую группу";
  } else if (!groups.includes(values.group)) {
    errors.group = "Выбранная группа не существует";
  }

  if (!values.keywords.trim()) {
    errors.keywords = "Добавьте хотя бы одно ключевое слово";
  }

  return errors;
};

export const parseKeywords = (raw: string): string[] =>
  raw
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);

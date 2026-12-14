# Timeweb PostgreSQL и API

## Локальная разработка

1. Скопируйте `.env.example` в `.env`.
2. Заполните `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` и параметры SSL.
3. Проверьте базу и схему:

```powershell
npm run db:check
npm run db:migrate
```

4. Запустите API:

```powershell
npm run dev:api
```

5. В другом терминале запустите frontend:

```powershell
npm run dev
```

Vite проксирует `/api` на `http://127.0.0.1:3001`.

## Production

Разместите `server/index.mjs` на сервере, доступном по HTTPS и находящемся в том же регионе/сети, что и PostgreSQL Timeweb. Задайте:

- `DB_*` — только на API-сервере;
- `API_HOST=0.0.0.0`;
- `API_PORT` — порт приложения;
- `CORS_ORIGIN` — точный Vercel origin.

В Vercel задайте:

```text
VITE_API_BASE_URL=https://api.example.com
```

В браузер не передаются пароль PostgreSQL или любые DB-переменные.

## Быстрый поток данных

- `GET /api/catalog-summary` возвращает лёгкие карточки, темы, тренеров и поисковый текст;
- `GET /api/projects/:id` возвращает одну полную карточку одним SQL-запросом;
- сохранение проекта/материала выполняется транзакционно;
- `updated_at` используется для optimistic locking;
- JSON экспортируется кнопкой из текущего состояния приложения.

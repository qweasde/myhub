# MyHub

Персональный сайт, который собирается из данных пользователя. Концепция — в [idea.md](idea.md).

## Стек

- **backend/** — Django 5.2, DRF, drf-spectacular, django-allauth (headless, сессии), Celery + Redis, django-storages (MinIO/S3), PostgreSQL 17
- **frontend/** — Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS v4

Публичная страница `/@username` рендерится на сервере в одной из 5 тем, с OG-картинкой (`/u/<username>/opengraph-image`) для превью ссылок; несуществующий профиль отдаёт настоящий 404 (проверка в `frontend/src/proxy.ts`).

Браузер ходит только на Next.js: `/api/*`, `/_allauth/*` и `/media/*` проксируются в Django (rewrites в `frontend/next.config.ts`), поэтому cookie сессии и CSRF работают без CORS. Публичный профиль `/@username` переписывается на маршрут `/u/[username]`.

## Запуск для разработки

Всё работает в Docker, включая Next.js:

```bash
cp backend/.env.example backend/.env
docker compose up -d            # db, redis, minio, mailpit, backend, worker, beat, frontend
```

Сервисы с `restart: unless-stopped`: после первого запуска они поднимаются сами при старте Docker Desktop. Остановить всё: `docker compose stop`.

Docker Desktop на Windows и macOS не передаёт в контейнер события изменения файлов, поэтому Next.js в Docker опрашивает файлы раз в секунду (`WATCH_POLL_MS` в `docker-compose.yml`, см. [документацию Next](https://nextjs.org/docs/app/guides/local-development)). Правки появляются через 1–2 секунды. Если нужна мгновенная перезагрузка, запустите фронтенд на хосте:

```bash
docker compose stop frontend
cd frontend && npm install && npm run dev
```

| Сервис | Адрес |
|---|---|
| Сайт | http://localhost:3000 |
| API / Swagger | http://localhost:8000/api/v1/docs |
| Django admin | http://localhost:8000/admin |
| Mailpit (письма) | http://localhost:8025 |
| MinIO console | http://localhost:9001 (myhub / myhub-secret) |

Суперпользователь: `docker compose exec backend python manage.py createsuperuser`

Эталонный профиль `@demo` со всеми заполненными данными (вход `demo@myhub.site` / `demo-password-2026`): `docker compose exec backend python manage.py seed_demo`. Повторный запуск возвращает его к исходному виду; загруженное фото сохраняется. История просмотров и кликов для графиков: `docker compose exec backend python manage.py seed_demo_analytics` (только аналитика, профиль не трогает).

Бэкенд без Docker:

```bash
cd backend
python -m venv .venv && .venv/Scripts/activate   # Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate && python manage.py runserver
```

## Интеграции (необязательные ключи в `backend/.env`)

- `ANTHROPIC_API_KEY`: импорт резюме из PDF («Кабинет → Импорт»). Без ключа загрузка отвечает 503. Модель задаётся `RESUME_IMPORT_MODEL` (по умолчанию `claude-opus-5-5`).
- `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`: «Войти через GitHub». OAuth-приложение создаётся на github.com/settings/developers, callback URL: `http://localhost:3000/accounts/github/login/callback` (в проде с вашим доменом). Подключение GitHub по логину в «Импорте» работает и без них.
- `GITHUB_TOKEN`: необязательный токен для публичного GitHub API, поднимает лимит с 60 до 5000 запросов в час.

После изменения `requirements.txt` пересоберите образ: `docker compose build backend && docker compose up -d`.

## Типы API для фронтенда

Типы в `frontend/src/lib/api-schema.d.ts` генерируются из OpenAPI-схемы Django. После изменения API (бэкенд запущен):

```bash
cd frontend && npm run api:types
```

## Проверки

```bash
cd backend && ruff check . && ruff format --check . && pytest
cd frontend && npm run lint && NEXT_DIST_DIR=.next-check npm run build   # отдельная папка: не мешает запущенному npm run dev
```

## Roadmap MVP 0.1

1. [x] Каркас: монорепо, docker-compose, Django + Next.js, CI
2. [x] Аккаунты: регистрация/вход через allauth headless, username, защита `/dashboard`
3. [x] Profile, Links, Projects, Skills: модели, API, страницы dashboard
4. [x] Blocks: конструктор, drag & drop (dnd-kit), live preview
5. [x] Публичная страница `/@username`: темы, OG-теги, адаптив
6. [x] Аналитика: просмотры и клики, `/dashboard/analytics`, очистка старых событий в Celery
7. [ ] Деплой на VPS (Docker Compose + Caddy)

## Roadmap 0.2

1. [x] QR-код публичной страницы (в «Обзоре»)
2. [x] Вход и регистрация через GitHub (OAuth; кнопка появляется, когда заданы ключи, см. ниже)
3. [x] Интеграция с GitHub: репозитории, языки, звёзды, блок «GitHub», синхронизация через Celery
5. [x] Лендинг на `/`: примеры профилей, вход и регистрация в модальном окне, проверка свободного username
6. [x] Шаблоны стартовой страницы (тема + набор блоков) в «Обзоре» и «Конструкторе»
7. [x] Импорт резюме из PDF через Claude API (`apps/importer`): черновик, проверка, добавление в профиль
8. [x] SEO: `sitemap.xml` с опубликованными профилями, `robots.txt`, OG-картинка лендинга
4. [x] Резюме: опыт, образование, языки; блоки на странице и скачивание PDF (`/u/<username>/resume.pdf`)

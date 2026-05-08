# Meds Reminder

**Стек:** Backend — Python + FastAPI; Frontend — TypeScript + React.

## О проекте: суть, структура и функционал (для контекста)

**Что это за проект:** **PILS (Meds Reminder)** — учебное веб-приложение **трекер приёма лекарств**. Пользователь заводит **напоминания** (название, дата/период, время, дозировка, приём и т.д.), видит их **в календаре**, открывает день/карточку, **отмечает «принято»**, **удаляет** записи, может вывести **список для печати**. Данные напоминаний привязаны к аккаунту.

**Учётные записи и доступ:** есть **регистрация** и **вход**. Реализованы роли **`user`** и **`admin`** (RBAC, ЛР1): обычный пользователь работает только со своими напоминаниями; **администратор** дополнительно видит список пользователей и может **менять роли** (и удалять пользователей — по правилам backend). Аутентификация — **access JWT + refresh** с ротацией refresh и отзывом при logout (ЛР2).

**Структура репозитория (куда смотреть в коде):**
- **`backend/`** — API на FastAPI. Запуск: `uvicorn main:app` из каталога `backend` (см. раздел ниже). Файл **`main.py`** подключает приложение из пакета **`app/`**: **`app/application.py`** собирает приложение и роутеры; **`app/routers/`** — маршруты **`auth`** (login/register/refresh/logout), **`users`** (профиль, список пользователей, смена роли, удаление), **`reminders`** (CRUD напоминаний); **`app/services/auth_service.py`** — выдача и проверка токенов; **`app/repositories/`** — хранение **в оперативной памяти** (пользователи, напоминания, хеши refresh); **`app/deps.py`** — извлечение текущего пользователя из JWT и **`require_permission(...)`**.
- **`frontend/`** — клиент на **React + TypeScript (Vite)**. В **`src/`**: **`App.tsx`** — главный экран с **календарём** и боковой формой добавления лекарства; **`pages/`** — приветствие, вход, регистрация, настройки (смена пароля, список лекарств, блок управления пользователями для admin); **`api.ts`** — запросы к API и **автообновление access** при 401; **`AuthContext.tsx`** — состояние авторизации и восстановление сессии при загрузке страницы.
- **MinIO (опционально, для ЛР3):** в корне **`docker-compose.minio.yml`** — только контейнер MinIO (backend/frontend **не** контейнеризуются). Примеры переменных: **`minio.env.example`**, **`backend/.env.minio.example`**; проверка S3 API — **`backend/scripts/minio_smoke_test.py`**.

**Важно про данные:** пользователи и напоминания в текущей реализации хранятся **в памяти процесса** Python; **после перезапуска backend** списки обнуляются (первый зарегистрированный снова может стать admin).

---

## 1. Какие токены используются при авторизации: access или refresh?

Используются **2 типа токенов: access и refresh** (с ротацией refresh на сервере)

- **Access token (JWT)**:
  - выдаётся при `POST /api/login` и `POST /api/register`
  - в payload есть `sub` (user id), `email`, `role`, `typ: "access"`
  - срок жизни ограничен (настраивается в `backend/app/config.py` как `access_token_expire_minutes`, сейчас по умолчанию **15 минут**)
  - хранится на фронтенде в `localStorage` как `accessToken` (и продублирован в `token` для совместимости с ранее написанным кодом)
  - используется для доступа к защищённым API: `Authorization: Bearer <accessToken>`
- **Refresh token (случайная строка)**:
  - выдаётся вместе с access при `POST /api/login` и `POST /api/register`
  - срок жизни: настраивается в `backend/app/config.py` как `refresh_token_expire_days` (сейчас по умолчанию **7 дней**)
  - хранится на фронтенде в `localStorage` как `refreshToken`
  - фронтенд при `401` автоматически делает `POST /api/auth/refresh` и передаёт тело вида `{"refreshToken": "<...>"}`
  - на backend refresh хранится **в виде хеша** и поддерживает **ротацию**: при успешном refresh старый refresh отзывается, выдаётся новый
  - при выходе выполняется `POST /api/auth/logout` с `{"refreshToken":"<...>"}` для отзыва refresh-сессии

Ключевые endpoints:
- `POST /api/auth/refresh` — обновить access по refresh (ротация)
- `POST /api/auth/logout` — отзыв refresh при logout

---

## 2. Как запустить проект

### Backend: Python + FastAPI (порт 8000)

Рекомендуется использовать виртуальное окружение:

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Сервер будет доступен по адресу: http://localhost:8000  
Документация API: http://localhost:8000/docs

### Frontend: TypeScript + React (порт 5173)

```bash
cd frontend
npm install
npm run dev
```

Приложение откроется по адресу: http://localhost:5173 (или http://localhost:5174, если 5173 занят).

Перед использованием **обязательно запустите backend** (фронтенд обращается к `http://localhost:8000`). Иначе при регистрации/входе появится ошибка «Load failed» или «Не удалось подключиться к серверу».

### Запуск через Docker (ЛР6)

Поднять **MinIO**, **backend** (uvicorn) и **frontend** (собранный SPA за Nginx; `/api` проксируется на backend):

```bash
cp docker.env.example docker.env
# Отредактируйте docker.env: JWT_SECRET и при необходимости порты / CORS.

docker compose --env-file docker.env up --build -d
```

- Интерфейс (SPA): `http://localhost:8080/` (или порт из `HTTP_PORT` в `docker.env`).
- Swagger UI: `http://localhost:8080/docs`
- OpenAPI JSON: `http://localhost:8080/openapi.json`
- SEO: `http://localhost:8080/robots.txt`, `http://localhost:8080/sitemap.xml`
- MinIO Console: `http://localhost:9001` (если не меняли `MINIO_CONSOLE_PORT`).
- Только MinIO без остального стека по-прежнему: `docker-compose.minio.yml` и `minio.env`.

Проверка после `docker compose --env-file docker.env up --build -d` (порт по умолчанию 8080):

```bash
curl -sS -o /dev/null -w "UI %{http_code}\n"      http://localhost:8080/
curl -sS -o /dev/null -w "docs %{http_code}\n"    http://localhost:8080/docs
curl -sS -o /dev/null -w "openapi %{http_code}\n" http://localhost:8080/openapi.json
curl -sS -o /dev/null -w "robots %{http_code}\n"  http://localhost:8080/robots.txt
curl -sS -o /dev/null -w "sitemap %{http_code}\n" http://localhost:8080/sitemap.xml
```

---

## Лабораторная работа №5 — тестирование

Установка зависимостей для тестов и запуск **pytest** (backend), **Vitest** (frontend) и **Playwright** (e2e) описаны в **[TESTING.md](./TESTING.md)**.

---

## 3. Лабораторная работа №1 — RBAC

См. раздел «Модель ролей и прав» ниже и реализацию в коде (backend + frontend).

---

## Модель ролей и прав (ЛР №1)

### Роли

| Роль   | Описание |
|--------|----------|
| `user` | Обычный пользователь: работа только со своими напоминаниями. |
| `admin`| Администратор: те же права, что у user, плюс управление ролями пользователей и просмотр списка пользователей. |

Гость (неавторизованный) не имеет доступа к защищённым маршрутам и перенаправляется на страницу входа.

### Разрешения (permissions)

- `reminders:read_own` — просмотр своих напоминаний.
- `reminders:create` — создание напоминания (своё).
- `reminders:delete_own` — удаление своего напоминания.
- `users:read` — просмотр списка пользователей (admin).
- `users:manage_roles` — изменение роли пользователя (admin).

### Матрица ролей и прав

| Действие                    | user | admin |
|----------------------------|------|-------|
| reminders:read_own         | ✓    | ✓     |
| reminders:create           | ✓    | ✓     |
| reminders:delete_own      | ✓    | ✓     |
| users:read                  | —    | ✓     |
| users:manage_roles         | —    | ✓     |

Проверка прав реализована на backend (middleware по правам) и на frontend (скрытие/блокировка элементов и защита маршрутов по роли).

**Первый зарегистрированный пользователь** получает роль `admin` (остальные — `user`). Роль можно изменить в разделе «Управление пользователями» (доступен только администратору).

**Примечание:** Backend реализован на **Python + FastAPI**; RBAC выполнен через dependencies ( guards ): `get_current_user`, `require_permission("...")`, ответ 403 при недостатке прав.

---

## Лабораторная работа №4 — SEO и сторонний API

### Публичные индексируемые страницы (SPA)

Для продвижения и смысловой нагрузки **индексируются** только:

- **`/`** — приветствие (гость) / описание приложения  
- **`/login`**, **`/register`** — вход и регистрация  

Для них заданы **title**, **description**, **canonical**, **Open Graph** (компонент `Seo.tsx`), частично семантическая вёрстка (`main`, `article`, `section`, заголовки).

### Закрытые страницы и служебные URL (`noindex, nofollow` и/или `Disallow`)

- **`/settings`**, **`/reminders`**, **`/drug-info`**, **`/admin`** — личный кабинет, списки, справка по препаратам (только для авторизованных), админ-раздел  
- **Календарь** при входе пользователя (`App.tsx`) — `noindex`  
- **`/api/`** — API не индексируется (`robots.txt`)  
- **`NotFoundPage`** — служебная 404  

Маршрут **`/drug-info`** не входит в sitemap, в `robots.txt` указан `Disallow: /drug-info`, на странице задано **`noindex, nofollow`**. Справка доступна **только авторизованным** пользователям (JWT); внешний API (**openFDA**) вызывается с backend и не требует от студента договора с российскими справочниками.

### Технический SEO (backend)

| Ресурс | Описание |
|--------|----------|
| **`GET /robots.txt`** | `Allow: /`, `Disallow` для `/settings`, `/reminders`, **`/drug-info`**, `/admin`, `/api/`, строка **Sitemap** |
| **`GET /sitemap.xml`** | Только публичные URL: `http://localhost:5173/`, `/login`, `/register` |
| **`GET /api/seo/json-ld`** | JSON-LD с кодировкой UTF-8 (`ensure_ascii=False`, `charset=utf-8`) |

Примеры проверки в браузере или через `curl`:

- `GET http://localhost:8000/robots.txt`
- `GET http://localhost:8000/sitemap.xml`
- `GET http://localhost:8000/api/seo/json-ld`

Роутер: `backend/app/routers/seo.py`, подключение в `backend/app/application.py` (без изменения auth/reminders).

### Внешний API: openFDA Drug Label

Первоначально рассматривались российские источники **Vidal**, **РЛС** и **ГРЛС**, так как проект ориентирован на аудиторию РФ/СНГ. Однако свободный публичный REST API без заявки и договора у этих сервисов недоступен. Поэтому для учебной реализации выбран **openFDA Drug Label API** как открытый внешний API, доступный без обязательного ключа (ключ только повышает лимиты).

- Сервис: **`backend/app/services/drug_info_service.py`** (`DrugInfoService`), клиент **`httpx`**.  
- Запрос к **`https://api.fda.gov/drug/label.json`**: сначала поиск по `openfda.brand_name` / `openfda.generic_name`, при пустом результате — fallback по свободному тексту; **`limit=3`**.  
- Backend endpoint (только с JWT): **`GET /api/drug-info?query=aspirin`** (и др.), параметр `query`: 2–100 символов. **Без токена — 401.**  
- Ответ: `DrugInfoResponse` в `api_schemas.py` — `found`, торговые и генерические названия, `purpose`, `indications`, `warnings`, `dosage`, `source`, `sourceUrl`; при отсутствии данных — `found=false`, `error=null`; при лимите/сети — поле **`error`**.  
- **Кэш в памяти** по нормализованному запросу.

Пример `.env` (ключ необязателен):

```env
OPENFDA_API_KEY=
OPENFDA_TIMEOUT_SECONDS=8
```

### Frontend ЛР4

- **`frontend/src/components/Seo.tsx`** — meta, canonical, OG, robots.  
- **`frontend/src/pages/DrugInfoPage.tsx`** — поиск по кнопке «Найти», контент в **`AppLayout`** (верхнее меню), `noindex` для `/drug-info`.  
- **`fetchDrugInfo`** — `frontend/src/services/api.ts` (`GET /api/drug-info?query=...` с заголовком авторизации).  
- **Lazy + Suspense**: `SettingsPage`, `RemindersListPage`, `DrugInfoPage` в `main.tsx`; **`/drug-info`** защищён редиректом на `/login`.  
- Ссылка **«Справка»** в **`AppLayout`** (календарь, список, настройки); на Welcome/Login/Register ссылки на справку **нет**.

### Зависимости

В `backend/requirements.txt` добавлен **`httpx`**.

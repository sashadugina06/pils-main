# Лабораторная работа №5 — тестирование PILS / Meds Reminder

Добавлены **unit/integration** тесты backend (pytest), **unit** тесты frontend (Vitest + Testing Library) и **E2E** сценарии (Playwright). Продакшен-код и API контракты не менялись; изоляция достигается за счёт **нового** экземпляра приложения и in-memory репозиториев на каждый тест backend и моков на frontend.

## Что проверяется

### Backend (`backend/tests/`)

| Файл | Проверки |
|------|-----------|
| `test_auth.py` | Успешная регистрация и логин; ошибка логина при неверном пароле; refresh возвращает новые токены; logout отзывает refresh |
| `test_reminders.py` | 401 без токена; создание 201; список; удаление владельцем; чужое напоминание — 404 |
| `test_rbac.py` | Роль `user` получает **403** на `GET /api/users` |
| `test_drug_info.py` | `GET /api/drug-info` без токена — **401**; с токеном и **mock** сервиса — успешный JSON |

**Моки:** в `conftest.py` для всех backend-тестов отключены реальные вызовы MinIO (`ensure_bucket`, `delete_object_safe`). Запросы к **openFDA** в тестах **не** выполняются: для `/api/drug-info` используется **dependency override** `get_drug_info_service`.

### Frontend (`frontend/src/**/__tests__/`)

- **WelcomePage** — заголовок и ключевой текст.
- **LoginPage** — форма входа; при ошибке API показывается сообщение (mock `api.login`).
- **RegisterPage** — форма регистрации.
- **PrivateRoute** — тот же паттерн, что в `main.tsx`: без пользователя редирект на `/login`.
- **SettingsPage** — для `role=user` блок «Управление пользователями» не отображается.
- **Seo** — выставление `document.title`.

Маршрутизация приложения **не** менялась; для проверки защищённого маршрута используется **локальная копия** паттерна `PrivateRoute` в тесте (как в ТЗ без экспорта из `main.tsx`).

### E2E (`e2e/`)

- **auth.spec.ts** — регистрация, попадание в календарь, выход, недоступность `/settings` и `/reminders` без сессии (редирект на логин).
- **reminders.spec.ts** — регистрация, создание напоминания с боковой формы, текст препарата виден на странице.

Требуются **запущенные** frontend `http://localhost:5173` и backend `http://localhost:8000` с теми же origin/CORS, что в проекте.

---

## Установка зависимостей

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### Frontend

```bash
cd frontend
npm install
```

### E2E (корень репозитория)

```bash
cd /path/to/pils-main
npm install
npx playwright install
```

---

## Запуск тестов

### Backend

```bash
cd backend
source .venv/bin/activate
pytest -v
```

### Frontend

```bash
cd frontend
npm run test:run
# покрытие:
npm run test:coverage
```

### E2E

В **отдельных** терминалах:

```bash
cd backend
source .venv/bin/activate
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

```bash
cd frontend
npm run dev
```

Из **корня** репозитория:

```bash
npx playwright test
```

---

## Почему среда изолирована

- Каждый pytest-тест получает новое приложение через `create_app()` → новые экземпляры **UserRepository**, **ReminderRepository** и т.д.
- Внешний MinIO в тестах не нужен (stub методов MinIO-клиента).
- Drug-info не ходит в openFDA благодаря подмене зависимости FastAPI.
- Frontend-тесты не дергают реальный backend по умолчанию (моки `api` / контекста).

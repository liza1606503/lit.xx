# Слово и эпоха

Образовательная платформа о литературном процессе 1940–1970-х годов:
посты-факты, подкасты, статьи и поп-ап выставки. После каждого материала —
микро-тест на 3 вопроса, баллы копятся в рейтинге активности.

Стек: Next.js 16 (App Router, статический экспорт), TypeScript, Tailwind CSS 4,
shadcn/ui, Supabase (Auth: почта+пароль, Google; Postgres: рейтинг).
Хостинг — GitHub Pages, бэкенд — целиком Supabase: своего сервера нет.

## Архитектура рейтинга

- Аккаунты — Supabase Auth: вход по почте и паролю (с подтверждением почты)
  или через Google.
- Рейтинг и история микро-тестов живут в Supabase (таблицы `profiles` и
  `test_results`). Любое изменение баллов сохраняется в базу через серверную
  функцию `record_test_result` — она же не даёт баллам «уплыть» при
  повторных прохождениях.
- Если сеть недоступна, результат попадает в очередь и отправляется в базу
  при восстановлении соединения (примечание об этом видно на странице
  рейтинга).
- Гость (без входа) может читать материалы, но микро-тесты и баллы — только
  у авторизованных.

## Запуск локально

### 1. Установить зависимости

```bash
bun install
```

### 2. Настроить Supabase

Создайте проект на [supabase.com](https://supabase.com), выполните
`supabase/schema.sql` в SQL Editor и включите провайдеров в дашборде.
Пошаговая инструкция — в [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

### 3. Переменные окружения

```bash
cp .env.example .env.local
```

Заполните `.env.local` (Project Settings → API в дашборде Supabase):

- `NEXT_PUBLIC_SUPABASE_URL` — Project URL;
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — anon public key.

> Значения `NEXT_PUBLIC_*` «запекаются» в статическую сборку, поэтому перед
> `bun run build` для gh-pages они должны быть заполнены.

### 4. Запустить дев-сервер

```bash
bun run dev
```

Откройте http://localhost:3000 (локальный вход работает с redirect URL
`http://localhost:3000/lit.xx/auth/callback/` — добавьте его в дашборде).

## Деплой на GitHub Pages

1. `bun run build` — в `out/` появится статический экспорт
   (basePath `/lit.xx`, trailingSlash включены в `next.config.ts`).
2. Опубликуйте содержимое `out/` в ветку `gh-pages` — так, как принято в
   проекте (сборка выполняется локально, GitHub Actions не используется).

Настройки Supabase для продакшна: Site URL
`https://liza1606503.github.io/lit.xx`, Redirect URLs —
`https://liza1606503.github.io/lit.xx/auth/callback/` (см. SUPABASE_SETUP.md).

## Структура

```
src/
  app/                 — страницы (главная, разделы, лента, рейтинг, auth/callback)
  components/          — UI-компоненты и блоки сайта (auth-card, micro-quiz…)
  lib/
    supabase/client.ts — клиент Supabase (ключи из NEXT_PUBLIC_*)
    auth-store.ts      — сессия: вход, регистрация, Google, сброс пароля
    progress-store.ts  — рейтинг: кеш + синхронизация с БД (RPC + очередь)
    leaderboard.ts     — общий топ-10 и своё место в нём
    tiers.ts           — лестница уровней
supabase/schema.sql    — таблицы, RLS, триггеры, record_test_result
```

## Скрипты

| Команда        | Назначение                       |
| -------------- | -------------------------------- |
| `bun run dev`  | дев-сервер на :3000              |
| `bun run build`| статическая сборка в `out/`      |
| `bun run lint` | ESLint                           |

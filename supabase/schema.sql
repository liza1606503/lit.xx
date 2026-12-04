-- ============================================================================
-- «Слово и эпоха» — схема Supabase для аккаунтов и рейтинга.
--
-- Запуск: Supabase Dashboard → SQL Editor → New query → вставить весь файл
--         → Run. Скрипт идемпотентный: можно запускать повторно, он ничего
--         не сломает (IF NOT EXISTS / DROP IF EXISTS / CREATE OR REPLACE).
--
-- Аккаунт = логин + пароль + отображаемое имя. Почты у аккаунта нет:
-- регистрация и вход идут по логину, подтверждения и письма отключены
-- (в Auth-конфигурации проекта включён mailer_autoconfirm). Внутри
-- Supabase Auth логин превращается в синтетический адрес
--   <hex(логин)>@users.lit-xx.app
-- (UTF-8 байты логина в hex — всегда ASCII, проходит проверку формата
-- почты для любых логинов, включая кириллицу). Пользователь этот адрес
-- никогда не видит. Пароли Supabase хранит сам (bcrypt в auth.users) —
-- в открытом виде их нет нигде.
--
-- Состав:
--   1. profiles         — публичный профиль: логин, ник, баллы, счётчик тестов
--   2. test_results     — история пройденных микро-тестов (1 строка на
--                         материал пользователя: уникальность + лучший балл)
--   3. Триггер на auth.users — создаёт профиль при регистрации (страховка:
--                         клиент дополнительно досоздаёт профиль сам)
--   4. record_test_result() — единственная точка записи результата теста:
--                         считает дельту баллов атомарно на сервере
--   5. RLS-политики     — читать можно всем (для общего рейтинга),
--                         менять своё имя и результаты — только себе
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. Профили пользователей
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  login         text not null unique,
  display_name  text not null default 'Читатель'
                check (char_length(btrim(display_name)) between 1 and 40),
  total_points  integer not null default 0 check (total_points >= 0),
  tests_passed  integer not null default 0 check (tests_passed >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.profiles is
  'Публичный профиль: логин для входа, отображаемое имя и рейтинг. id = auth.users.id.';

-- если таблица создана до столбца login — добавляем
alter table public.profiles add column if not exists login text;
update public.profiles set login = 'legacy-' || left(id::text, 8) where login is null;
alter table public.profiles alter column login set not null;
do $$
begin
  alter table public.profiles add constraint profiles_login_key unique (login);
exception
  when duplicate_object then null; -- ограничение уже есть
end $$;


-- ----------------------------------------------------------------------------
-- 2. Результаты микро-тестов
-- ----------------------------------------------------------------------------

create table if not exists public.test_results (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  content_type    text not null check (content_type in ('post', 'podcast', 'article')),
  content_id      text not null,
  content_title   text not null default '',
  score           integer not null default 0 check (score >= 0),
  total_questions integer not null default 3 check (total_questions > 0),
  completed_at    timestamptz not null default now(),
  -- одна строка на пару «пользователь + материал»: повторное прохождение
  -- обновляет существующую строку, если новый балл лучше
  unique (user_id, content_type, content_id)
);

create index if not exists test_results_user_completed_idx
  on public.test_results (user_id, completed_at desc);

comment on table public.test_results is
  'История микро-тестов. Пишется только через record_test_result().';


-- ----------------------------------------------------------------------------
-- 3. Триггеры
-- ----------------------------------------------------------------------------

-- 3.1. updated_at у профилей
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 3.2. Создание профиля при регистрации пользователя.
--      Логин и имя приходят из метаданных регистрации (options.data у
--      signUp). Это страховка: клиент после регистрации дополнительно
--      гарантирует профиль через upsert, а record_test_result() умеет
--      досоздать профиль на месте.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, login, display_name)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'login'), ''),
      left(split_part(coalesce(new.email, ''), '@', 1), 20),
      'user-' || left(new.id::text, 8)
    ),
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'login'), ''),
      'Читатель'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ----------------------------------------------------------------------------
-- 4. Запись результата теста — единственная точка входа для баллов.
--
--    Логика:
--      • материал пройден впервые  → +score баллов, +1 тест;
--      • повторно, но лучше старого → +(разница), счётчик тестов не растёт;
--      • повторно, хуже или равно   → ничего не меняется.
--    Дельта считается на сервере атомарно, поэтому клиент не может
--    «нарисовать» себе произвольный total_points: этот столбец обновляет
--    только эта функция (security definer), прямые UPDATE закрыты RLS.
-- ----------------------------------------------------------------------------

-- 4.0. Удалить ВСЕ прежние версии функции (в т.ч. возможные старые
--      перегрузки), затем создать заново одну.
do $$
declare r record;
begin
  for r in
    select oid::regprocedure as sig
    from pg_catalog.pg_proc
    where proname = 'record_test_result'
      and pronamespace = 'public'::regnamespace
  loop
    execute format('drop function %s cascade', r.sig);
  end loop;
end $$;

create or replace function public.record_test_result(
  p_content_type   text,
  p_content_id     text,
  p_content_title  text,
  p_score          integer,
  p_total_questions integer
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user         uuid := auth.uid();
  v_old_score    integer;
  v_new_score    integer;
  v_delta        integer := 0;
  v_total_points integer := 0;
  v_tests_passed integer := 0;
  v_updated      boolean := false;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED: запись результата доступна только после входа';
  end if;

  if p_score < 0 or p_total_questions <= 0 or p_score > p_total_questions then
    raise exception 'INVALID_SCORE: score должен быть в диапазоне 0..total_questions';
  end if;

  -- профиль мог не создаться триггером (задержка записи пользователя) —
  -- досоздаём его из метаданных auth.users
  insert into public.profiles (id, login, display_name)
  select u.id,
         coalesce(
           nullif(btrim(u.raw_user_meta_data ->> 'login'), ''),
           left(split_part(coalesce(u.email, ''), '@', 1), 20),
           'user-' || left(u.id::text, 8)
         ),
         coalesce(
           nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''),
           nullif(btrim(u.raw_user_meta_data ->> 'login'), ''),
           'Читатель'
         )
  from auth.users u
  where u.id = v_user
  on conflict (id) do nothing;

  select tr.score into v_old_score
  from public.test_results tr
  where tr.user_id = v_user
    and tr.content_type = p_content_type
    and tr.content_id = p_content_id
  for update;

  if v_old_score is null then
    -- первый результат по материалу
    insert into public.test_results
      (user_id, content_type, content_id, content_title, score, total_questions)
    values
      (v_user, p_content_type, p_content_id, p_content_title, p_score, p_total_questions)
    returning score into v_new_score;

    update public.profiles
    set total_points = total_points + v_new_score,
        tests_passed = tests_passed + 1
    where id = v_user
    returning total_points, tests_passed into v_total_points, v_tests_passed;

    v_delta := v_new_score;
    v_updated := true;

  elsif p_score > v_old_score then
    -- улучшили свой результат — начисляем разницу
    update public.test_results
    set score = p_score,
        total_questions = p_total_questions,
        content_title = p_content_title,
        completed_at = now()
    where user_id = v_user
      and content_type = p_content_type
      and content_id = p_content_id
    returning score into v_new_score;

    v_delta := p_score - v_old_score;

    update public.profiles
    set total_points = total_points + v_delta
    where id = v_user
    returning total_points, tests_passed into v_total_points, v_tests_passed;

    v_updated := true;

  else
    -- предыдущий результат был не хуже
    v_new_score := v_old_score;
    select total_points, tests_passed into v_total_points, v_tests_passed
    from public.profiles
    where id = v_user;
  end if;

  return json_build_object(
    'updated'      , v_updated,
    'delta'        , v_delta,
    'score'        , v_new_score,
    'total_points' , v_total_points,
    'tests_passed' , v_tests_passed
  );
end;
$$;

revoke execute on function public.record_test_result(text, text, text, integer, integer) from public, anon;
grant execute on function public.record_test_result(text, text, text, integer, integer) to authenticated;


-- ----------------------------------------------------------------------------
-- 5. Row Level Security
-- ----------------------------------------------------------------------------

alter table public.profiles    enable row level security;
alter table public.test_results enable row level security;

-- 5.0. Явные права на чтение. Без GRANT SELECT PostgREST вообще не видит
--      таблицу («permission denied»), RLS лишь фильтрует строки ПОСЛЕ
--      выдачи права — поэтому выдаём их явно и не полагаемся на дефолты.
grant select on table public.profiles     to anon, authenticated, service_role;
grant select on table public.test_results to anon, authenticated, service_role;
grant insert, update, delete on table public.profiles     to service_role;
grant insert, update, delete on table public.test_results to service_role;

-- 5.1. profiles: читать можно всем (общий рейтинг доступен и гостям) —
--      в таблице нет ничего секретного, пароли и служебные данные — в auth.users.
drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all"
  on public.profiles for select
  using (true);

--      свой профиль можно вставить только себе (досоздание после
--      регистрации) и поменять только себе
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

--      страховка на уровне колонок: менять можно только display_name
--      и вставлять только id/login/display_name. Даже найдя форму, нельзя
--      вручную выставить себе total_points или чужой login.
revoke insert, update, delete on table public.profiles from anon, authenticated;
grant insert (id, login, display_name) on table public.profiles to authenticated;
grant update (display_name)            on table public.profiles to authenticated;

-- 5.2. test_results: каждый видит только свою историю.
--      Запись — строго через record_test_result(): прямой INSERT/UPDATE
--      пользователям не выдаётся вовсе.
drop policy if exists "test_results_select_own" on public.test_results;
create policy "test_results_select_own"
  on public.test_results for select
  using (auth.uid() = user_id);

revoke insert, update, delete on table public.test_results from anon, authenticated;

-- ----------------------------------------------------------------------------
-- Готово. Проверка в SQL Editor:
--   select login, display_name, total_points, tests_passed
--   from public.profiles order by total_points desc limit 10;
-- ----------------------------------------------------------------------------

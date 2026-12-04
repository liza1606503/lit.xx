// Состояние аутентификации Supabase — паттерн тот же, что у progress-store:
// модульное хранилище + useSyncExternalStore.
//
// Аккаунт = логин + пароль + отображаемое имя. Почты нет: Supabase Auth
// работает с синтетическим адресом вида <hex(логин)>@users.lit-xx.app —
// пользователю он никогда не показывается, письма не отправляются
// (в проекте включена мгновенная регистрация: mailer_autoconfirm).
// Пароли Supabase хранит сам в виде bcrypt-хэшей в auth.users — в открытом
// виде их нет нигде.
//
// Статусы:
//   loading        — сессия ещё проверяется (первый кадр, в том числе SSR)
//   unconfigured   — ключи Supabase не заданы (сайт работает, но без входа)
//   guest          — гость: входа не было
//   authenticated  — есть валидная сессия

import { useSyncExternalStore, useEffect } from "react";
import type { AuthError, SupabaseClient } from "@supabase/supabase-js";
import { getSupabase, SUPABASE_CONFIGURED } from "@/lib/supabase/client";

// удобный реэкспорт: потребители флага настроенности обычно уже импортируют
// что-то ещё из auth-store
export { SUPABASE_CONFIGURED };

export type AuthStatus = "loading" | "unconfigured" | "guest" | "authenticated";

export interface AuthState {
  status: AuthStatus;
  userId: string | null;
}

const SSR_STATE: AuthState = { status: "loading", userId: null };

let state: AuthState = SSR_STATE;
let initialized = false;
let lastUserId: string | null = null;

type Listener = () => void;
const listeners = new Set<Listener>();
const signedInCbs = new Set<(userId: string) => void>();
const signedOutCbs = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function setState(patch: Partial<AuthState>) {
  state = { ...state, ...patch };
  emit();
}

export function subscribeAuth(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAuthSnapshot(): AuthState {
  return state;
}

export function getAuthServerSnapshot(): AuthState {
  return SSR_STATE;
}

/** Подписка на «пользователь вошёл» (для progress-store: подгрузить данные из БД). */
export function onSignedIn(cb: (userId: string) => void): () => void {
  signedInCbs.add(cb);
  return () => signedInCbs.delete(cb);
}

/** Подписка на «пользователь вышел». */
export function onSignedOut(cb: () => void): () => void {
  signedOutCbs.add(cb);
  return () => signedOutCbs.delete(cb);
}

/**
 * Единственная инициализация: восстановить сессию и слушать изменения.
 * Идемпотентна — вызывайте из useEffect любого клиентского компонента
 * (см. useAuth ниже), повторные вызовы игнорируются.
 */
export function initAuth(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const sb = getSupabase();
  if (!sb) {
    setState({ status: "unconfigured" });
    return;
  }

  sb.auth.onAuthStateChange((event, session) => {
    const user = session?.user ?? null;

    if (user && (event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED")) {
      const isNew = lastUserId !== user.id;
      lastUserId = user.id;
      setState({ status: "authenticated", userId: user.id });
      if (isNew) {
        for (const cb of signedInCbs) cb(user.id);
      }
      return;
    }

    if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !user)) {
      const wasAuth = lastUserId !== null;
      lastUserId = null;
      setState({ status: "guest", userId: null });
      if (wasAuth) {
        for (const cb of signedOutCbs) cb();
      }
      return;
    }
  });
  // INITIAL_SESSION придёт сразу после подписки — отдельно getSession не нужен
}

// ============ Логин: правила и синтетический адрес почты ============

/**
 * Логин: 3–20 символов — буквы (латиница/кириллица), цифры, точка, дефис
 * и подчёркивание. Храним и сравниваем в нижнем регистре: «Иван» и «иван» —
 * один и тот же логин.
 */
const LOGIN_RE = /^[a-zа-яё0-9._-]{3,20}$/i;

/** Привести логин к каноническому виду (trim + нижний регистр). */
export function normalizeLogin(raw: string): string {
  return raw.trim().toLowerCase();
}

/** true, если логин подходит под правила сайта. */
export function isValidLogin(login: string): boolean {
  return LOGIN_RE.test(normalizeLogin(login));
}

/**
 * Синтетический адрес почты для Supabase Auth: UTF-8 байты логина в hex.
 * Hex всегда ASCII, поэтому проходит проверку формата почты для любых
 * логинов, включая кириллицу. Отображается пользователю только логин.
 */
function loginToEmail(login: string): string {
  const bytes = new TextEncoder().encode(normalizeLogin(login));
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex}@users.lit-xx.app`;
}

// ============ Перевод ошибок Supabase на русский ============

function mapAuthError(error: AuthError | null | undefined, fallback: string): string {
  if (!error) return fallback;
  const code = (error as AuthError & { code?: string }).code ?? "";
  const msg = error.message ?? "";

  if (code === "invalid_credentials" || /invalid login credentials/i.test(msg)) {
    return "Неверный логин или пароль.";
  }
  if (code === "user_already_exists" || code === "email_exists" || /already (registered|exists)/i.test(msg)) {
    return "Такой логин уже занят — попробуйте другой или войдите под ним.";
  }
  if (code === "email_not_confirmed" || /email not confirmed/i.test(msg)) {
    // теоретически возможно только для аккаунтов, созданных до включения
    // мгновенной регистрации; таких после чистки базы не осталось
    return "Аккаунт не активирован. Зарегистрируйтесь заново.";
  }
  if (code === "weak_password" || /password.*characters/i.test(msg)) {
    return "Слишком короткий пароль — минимум 6 символов.";
  }
  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || /rate limit/i.test(msg)) {
    return "Слишком много попыток подряд. Подождите немного и попробуйте снова.";
  }
  if (/fetch failed|network|Failed to fetch/i.test(msg)) {
    return "Нет соединения с сервером. Проверьте интернет и попробуйте снова.";
  }
  return msg || fallback;
}

// ============ Действия ============

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

/** Вход по логину и паролю. */
export async function signInWithLogin(login: string, password: string): Promise<AuthActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: "Сервис входа недоступен — не заданы ключи Supabase." };
  const normalized = normalizeLogin(login);
  if (!normalized) return { ok: false, error: "Введите логин." };
  if (!password) return { ok: false, error: "Введите пароль." };
  const { error } = await sb.auth.signInWithPassword({
    email: loginToEmail(normalized),
    password,
  });
  if (error) return { ok: false, error: mapAuthError(error, "Не удалось войти.") };
  return { ok: true };
}

/**
 * Регистрация по логину и паролю. Сессия возвращается сразу — подтверждений
 * и писем нет. Отображаемое имя можно не указывать: тогда в рейтинге будет
 * логин. Профиль (строка в profiles с логином и именем) обычно создаёт
 * триггер handle_new_user; на случай, если запись пользователя ещё пишется
 * в базу, профиль досоздаётся клиентом (RLS разрешает вставку только своей
 * строки) — см. ensureProfileExists.
 */
export async function signUpWithLogin(
  login: string,
  password: string,
  displayName?: string,
): Promise<AuthActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: "Сервис регистрации недоступен — не заданы ключи Supabase." };
  const normalized = normalizeLogin(login);
  if (!isValidLogin(normalized)) {
    return { ok: false, error: "Логин: 3–20 символов — буквы, цифры, точка, дефис или подчёркивание." };
  }
  if (password.length < 6) return { ok: false, error: "Пароль должен быть не короче 6 символов." };
  const nick = displayName?.trim().slice(0, 40) || normalized;

  const { data, error } = await sb.auth.signUp({
    email: loginToEmail(normalized),
    password,
    options: {
      // триггер handle_new_user прочитает логин и имя из raw_user_meta_data
      data: { login: normalized, display_name: nick },
    },
  });
  if (error) return { ok: false, error: mapAuthError(error, "Не удалось зарегистрироваться.") };

  if (data.session && data.user) {
    await ensureProfileExists(sb, data.user.id, normalized, nick);
  }
  return { ok: true };
}

/**
 * Гарантировать наличие профиля после регистрации. Обычно профиль уже создан
 * триггером — upsert с ignoreDuplicates ничего не меняет. Если пользователь
 * ещё «доезжает» до базы (ошибка внешнего ключа 23503) — повторяем попытку.
 */
async function ensureProfileExists(
  sb: SupabaseClient,
  userId: string,
  login: string,
  displayName: string,
): Promise<void> {
  for (let attempt = 0; attempt < 12; attempt++) {
    const { error } = await sb
      .from("profiles")
      .upsert(
        { id: userId, login, display_name: displayName },
        { onConflict: "id", ignoreDuplicates: true },
      );
    if (!error) return;
    const code = (error as { code?: string }).code ?? "";
    if (code === "23503") {
      await new Promise((resolve) => setTimeout(resolve, 250));
      continue;
    }
    // прочие ошибки не фатальны: профиль досоздаст record_test_result()
    return;
  }
}

/** Выход. */
export async function signOutUser(): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  await sb.auth.signOut();
}

// ============ Хук ============

/** Реактивный доступ к состоянию аутентификации. Заодно инициализирует сессию. */
export function useAuth(): AuthState {
  useEffect(() => {
    initAuth();
  }, []);
  return useSyncExternalStore(subscribeAuth, getAuthSnapshot, getAuthServerSnapshot);
}

/** Нужно ли пускать к тестам: настроенный Supabase + активная сессия. */
export function canTakeQuizzes(auth: AuthState): boolean {
  return SUPABASE_CONFIGURED && auth.status === "authenticated";
}

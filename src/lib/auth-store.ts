// Состояние аутентификации Supabase — аналог того, что раньше делал NextAuth.
// Паттерн тот же, что у progress-store: модульное хранилище + useSyncExternalStore.
//
// Статусы:
//   loading        — сессия ещё проверяется (первый кадр, в том числе SSR)
//   unconfigured   — ключи Supabase не заданы (сайт работает, но без входа)
//   guest          — гость: входа не было
//   authenticated  — есть валидная сессия
//
// Сюда же собраны все действия: вход по паролю, регистрация (сразу со входом —
// подтверждение почты в нашем сценарии выключено), вход через Google,
// сброс пароля, выход. Ошибки переводятся на русский.

import { useSyncExternalStore, useEffect } from "react";
import type { AuthError } from "@supabase/supabase-js";
import { getSupabase, authCallbackUrl, SUPABASE_CONFIGURED } from "@/lib/supabase/client";

// удобный реэкспорт: потребители флага настроенности обычно уже импортируют
// что-то ещё из auth-store
export { SUPABASE_CONFIGURED };

export type AuthStatus = "loading" | "unconfigured" | "guest" | "authenticated";

export interface AuthState {
  status: AuthStatus;
  userId: string | null;
  email: string | null;
  /** Переход по ссылке «восстановление пароля» — показать форму нового пароля. */
  recoveryMode: boolean;
}

const SSR_STATE: AuthState = {
  status: "loading",
  userId: null,
  email: null,
  recoveryMode: false,
};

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
      setState({
        status: "authenticated",
        userId: user.id,
        email: user.email ?? null,
        // после установки нового пароля выходим из режима восстановления
        ...(event === "USER_UPDATED" ? { recoveryMode: false } : null),
      });
      if (isNew) {
        for (const cb of signedInCbs) cb(user.id);
      }
      return;
    }

    if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !user)) {
      const wasAuth = lastUserId !== null;
      lastUserId = null;
      setState({ status: "guest", userId: null, email: null, recoveryMode: false });
      if (wasAuth) {
        for (const cb of signedOutCbs) cb();
      }
      return;
    }

    if (event === "PASSWORD_RECOVERY") {
      setState({ recoveryMode: true });
    }
  });
  // INITIAL_SESSION придёт сразу после подписки — отдельно getSession не нужен
}

export function clearRecoveryMode(): void {
  if (state.recoveryMode) setState({ recoveryMode: false });
}

// ============ Перевод ошибок Supabase на русский ============

function mapAuthError(error: AuthError | null | undefined, fallback: string): string {
  if (!error) return fallback;
  const code = (error as AuthError & { code?: string }).code ?? "";
  const msg = error.message ?? "";

  if (code === "invalid_credentials" || /invalid login credentials/i.test(msg)) {
    return "Неверная почта или пароль.";
  }
  if (code === "email_not_confirmed" || /email not confirmed/i.test(msg)) {
    return "Почта не подтверждена. Проверьте письмо со ссылкой подтверждения.";
  }
  if (code === "user_not_found" || /user not found/i.test(msg)) {
    return "Аккаунт с такой почтой не найден.";
  }
  if (code === "email_exists" || code === "user_already_exists" || /already (registered|exists)/i.test(msg)) {
    return "Эта почта уже зарегистрирована. Попробуйте войти.";
  }
  if (code === "over_email_send_rate_limit" || /rate limit/i.test(msg)) {
    return "Превышен лимит писем (2 письма в час на бесплатном тарифе Supabase). Попробуйте позже.";
  }
  if (code === "weak_password" || /password.*characters/i.test(msg)) {
    return "Слишком короткий пароль — минимум 6 символов.";
  }
  if (code === "same_password" || /same password/i.test(msg)) {
    return "Новый пароль совпадает со старым.";
  }
  if (/fetch failed|network|Failed to fetch/i.test(msg)) {
    return "Нет соединения с сервером. Проверьте интернет и попробуйте снова.";
  }
  return msg || fallback;
}

// ============ Действия ============

export interface AuthActionResult {
  ok: boolean;
  /** true для регистрации — аккаунт создан, ждём подтверждение по почте */
  needsConfirm?: boolean;
  error?: string;
}

/** Вход по почте и паролю. */
export async function signInWithPassword(email: string, password: string): Promise<AuthActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: "Supabase не настроен — заполните .env.local (см. SUPABASE_SETUP.md)." };
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, error: mapAuthError(error, "Не удалось войти.") };
  return { ok: true };
}

/**
 * Регистрация по почте и паролю. Когда в Supabase выключен «Confirm email»
 * (наш основной сценарий), сессия возвращается сразу — человек уже вошёл.
 * needsConfirm = true остаётся страховкой на случай, если подтверждение
 * в дашборде включено.
 */
export async function signUpWithPassword(
  email: string,
  password: string,
  displayName?: string,
): Promise<AuthActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: "Supabase не настроен — заполните .env.local (см. SUPABASE_SETUP.md)." };
  const nick = displayName?.trim();
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: {
      // куда вернуться после клика по ссылке из письма (восстановление пароля
      // или резервное подтверждение, если оно всё же включено)
      emailRedirectTo: authCallbackUrl(),
      // имя при регистрации: триггер handle_new_user прочитает его из
      // raw_user_meta_data->>'full_name' и запишет в profiles.display_name
      ...(nick ? { data: { full_name: nick } } : null),
    },
  });
  if (error) return { ok: false, error: mapAuthError(error, "Не удалось зарегистрироваться.") };
  return { ok: true, needsConfirm: !data.session };
}

/** Вход через Google (провайдер настраивается в дашборде Supabase, см. SUPABASE_SETUP.md). */
export async function signInWithGoogle(): Promise<AuthActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: "Supabase не настроен — заполните .env.local (см. SUPABASE_SETUP.md)." };
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: authCallbackUrl() },
  });
  if (error) {
    return { ok: false, error: mapAuthError(error, "Не удалось открыть вход через Google. Проверьте, что провайдер включён в дашборде Supabase.") };
  }
  // браузер уходит на страницы Google — здесь делать больше ничего не нужно
  return { ok: true };
}

/** Письмо для сброса пароля (ссылка вернёт на /auth/callback). */
export async function requestPasswordReset(email: string): Promise<AuthActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: "Supabase не настроен — заполните .env.local (см. SUPABASE_SETUP.md)." };
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: authCallbackUrl(),
  });
  if (error) return { ok: false, error: mapAuthError(error, "Не удалось отправить письмо.") };
  return { ok: true };
}

/** Установить новый пароль (после перехода по ссылке восстановления). */
export async function updatePassword(newPassword: string): Promise<AuthActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: "Supabase не настроен — заполните .env.local (см. SUPABASE_SETUP.md)." };
  const { error } = await sb.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, error: mapAuthError(error, "Не удалось обновить пароль.") };
  setState({ recoveryMode: false });
  return { ok: true };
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

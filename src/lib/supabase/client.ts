// Единый клиент Supabase для статического сайта (GitHub Pages).
//
// Ключи берутся из переменных окружения NEXT_PUBLIC_* — Next.js подставляет
// их значения прямо в сборку на этапе `next build` (для статического экспорта
// это единственный способ). Локально они лежат в .env.local, при сборке для
// gh-pages — в том же .env.local на машине, где выполняется сборка.
//
// Анонимный ключ (anon key) — публичный по дизайну Supabase: он даёт доступ
// только к тому, что разрешено RLS-политиками. Секретов в нём нет.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** true, если обе переменные окружения заданы. Проверять до вызова getSupabase(). */
export const SUPABASE_CONFIGURED = Boolean(
  SUPABASE_URL.trim() && SUPABASE_ANON_KEY.trim(),
);

let client: SupabaseClient | null = null;

/**
 * Ленивый синглтон клиента. Возвращает null:
 *  - на сервере (SSR/prerender — там Supabase не нужен);
 *  - если переменные окружения не заданы (сайт остаётся работоспособным,
 *    страницы показывают подсказку о настройке вместо краша).
 */
export function getSupabase(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (!SUPABASE_CONFIGURED) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        // сессия живёт в localStorage, токен сам продлевается
        persistSession: true,
        autoRefreshToken: true,
        // подтверждение почты / OAuth возвращают на сайт с ?code=... —
        // клиент сам обменяет код на сессию (PKCE)
        detectSessionInUrl: true,
        flowType: "pkce",
      },
    });
  }
  return client;
}

/**
 * Базовый адрес сайта. При статическом экспорте basePath из next.config.ts
 * ("/lit.xx") не подставляется в window.location автоматически, поэтому
 * адреса для редиректов собираем вручную.
 */
export function siteOrigin(): string {
  if (typeof window === "undefined") return "";
  return window.location.origin;
}

/** Полный URL страницы обработки подтверждения почты / OAuth-редиректа. */
export function authCallbackUrl(): string {
  return `${siteOrigin()}/lit.xx/auth/callback/`;
}

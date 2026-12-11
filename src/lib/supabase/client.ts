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

// Supabase живёт за Cloudflare. Периодически уже открытое TLS-соединение
// «залипает»: запрос уходит, ответ не приходит, и браузер ждёт десятки секунд.
// Свежее соединение при этом отвечает за доли секунды. Поэтому чтения
// ограничиваем по времени и один раз повторяем — повтор обычно попадает
// в новое соединение. Записи (POST/PATCH) не повторяем: они не идемпотентны.
const READ_TIMEOUT_MS = 6000;
const WRITE_TIMEOUT_MS = 15000;
const READ_ATTEMPTS = 2;

function abortError(): DOMException {
  return new DOMException("Aborted", "AbortError");
}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  timeoutMs: number,
): Promise<Response> {
  const externalSignal = init?.signal ?? null;
  if (externalSignal?.aborted) throw abortError();

  const controller = new AbortController();
  const onAbort = () => controller.abort();
  externalSignal?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onAbort);
  }
}

async function resilientFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const method = (
    init?.method ??
    (typeof Request !== "undefined" && input instanceof Request
      ? input.method
      : "GET")
  ).toUpperCase();
  const idempotent = method === "GET" || method === "HEAD";
  const attempts = idempotent ? READ_ATTEMPTS : 1;
  const timeoutMs = idempotent ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS;

  let lastError: unknown = null;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetchWithTimeout(input, init, timeoutMs);
      const retriableStatus =
        response.status === 502 ||
        response.status === 503 ||
        response.status === 504;
      if (idempotent && attempt + 1 < attempts && retriableStatus) {
        await response.body?.cancel().catch(() => {});
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (init?.signal?.aborted) throw error;
    }
  }
  throw lastError ?? new Error("Supabase request failed");
}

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
      global: {
        fetch: resilientFetch,
      },
      auth: {
        // сессия живёт в localStorage, токен сам продлевается
        persistSession: true,
        autoRefreshToken: true,
        // редиректов с кодом в URL больше нет (регистрация мгновенная,
        // без писем и внешних провайдеров) — парсить URL не нужно
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}

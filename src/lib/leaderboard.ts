// Общий рейтинг: топ участников по баллам из таблицы profiles.
// Чтение публичное (RLS-политика profiles_select_all) — гостям тоже показываем.
//
// Кроме живого запроса к Supabase есть два «мгновенных» источника:
//  1) снимок в localStorage — последний успешно загруженный топ;
//  2) статический /data/leaderboard.json — обновляется при сборке сайта.
// Они нужны потому, что соединения к Supabase периодически «залипают»
// (см. комментарий в supabase/client.ts): страница не должна ждать сеть,
// чтобы показать таблицу.

import { getSupabase } from "@/lib/supabase/client";

export interface LeaderboardEntry {
  id: string;
  name: string;
  totalPoints: number;
  testsPassed: number;
}

export interface LeaderboardSnapshot {
  entries: LeaderboardEntry[];
  /** Время, когда данные были получены (ms). 0 — дата неизвестна. */
  at: number;
}

interface ProfileRow {
  id: string;
  display_name: string | null;
  total_points: number | null;
  tests_passed: number | null;
}

const CACHE_KEY = "lit-xx:leaderboard:v1";

function toEntry(value: unknown): LeaderboardEntry | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || !row.id) return null;
  const name = typeof row.name === "string" ? row.name.trim() : "";
  return {
    id: row.id,
    name: name || "Читатель",
    totalPoints: Number(row.totalPoints) || 0,
    testsPassed: Number(row.testsPassed) || 0,
  };
}

function toEntries(value: unknown): LeaderboardEntry[] {
  if (!Array.isArray(value)) return [];
  return value.map(toEntry).filter((e): e is LeaderboardEntry => e !== null);
}

/** Последний удачный топ из localStorage (null — кэша нет). */
export function readCachedLeaderboard(): LeaderboardSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: unknown; entries?: unknown };
    const entries = toEntries(parsed.entries);
    if (entries.length === 0) return null;
    return {
      entries,
      at: typeof parsed.at === "number" && Number.isFinite(parsed.at) ? parsed.at : 0,
    };
  } catch {
    return null;
  }
}

/** Запомнить удачный топ, чтобы в следующий раз показать его сразу. */
export function writeCachedLeaderboard(entries: LeaderboardEntry[]): void {
  if (typeof window === "undefined" || entries.length === 0) return;
  try {
    window.localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ at: Date.now(), entries }),
    );
  } catch {
    // переполненный или отключённый localStorage — не критично
  }
}

/**
 * Статический снимок рейтинга, собранный при сборке сайта.
 * Лежит рядом с сайтом (GitHub Pages), поэтому не зависит от Supabase.
 */
export async function fetchLeaderboardSnapshot(): Promise<LeaderboardSnapshot | null> {
  try {
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    const res = await fetch(`${base}/data/leaderboard.json`, {
      cache: "no-cache",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { updatedAt?: unknown; entries?: unknown };
    const entries = toEntries(data.entries);
    if (entries.length === 0) return null;
    const parsedAt =
      typeof data.updatedAt === "string" ? Date.parse(data.updatedAt) : NaN;
    return { entries, at: Number.isFinite(parsedAt) ? parsedAt : 0 };
  } catch {
    return null;
  }
}

/**
 * Топ пользователей. null — Supabase не настроен или БД недоступна
 * (страница покажет снимок или «не удалось загрузить», но не сломается).
 */
export async function fetchLeaderboard(limit = 10): Promise<LeaderboardEntry[] | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from("profiles")
    .select("id, display_name, total_points, tests_passed")
    .order("total_points", { ascending: false })
    .order("tests_passed", { ascending: false })
    .order("display_name", { ascending: true })
    .limit(limit);
  if (error) return null;
  return (data as ProfileRow[]).map((row) => ({
    id: row.id,
    name: row.display_name?.trim() || "Читатель",
    totalPoints: Number(row.total_points) || 0,
    testsPassed: Number(row.tests_passed) || 0,
  }));
}

/**
 * Место пользователя в общем зачёте: сколько участников набрали больше баллов.
 * null — не удалось посчитать.
 */
export async function fetchMyRank(totalPoints: number): Promise<number | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { count, error } = await sb
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .gt("total_points", totalPoints);
  if (error || count === null) return null;
  return count + 1;
}

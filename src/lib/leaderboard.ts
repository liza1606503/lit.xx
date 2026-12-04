// Общий рейтинг: топ участников по баллам из таблицы profiles.
// Чтение публичное (RLS-политика profiles_select_all) — гостям тоже показываем.

import { getSupabase } from "@/lib/supabase/client";

export interface LeaderboardEntry {
  id: string;
  name: string;
  totalPoints: number;
  testsPassed: number;
}

interface ProfileRow {
  id: string;
  display_name: string | null;
  total_points: number | null;
  tests_passed: number | null;
}

/**
 * Топ пользователей. null — Supabase не настроен или БД недоступна
 * (страница покажет «не удалось загрузить», но не сломается).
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

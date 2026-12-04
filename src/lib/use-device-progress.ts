"use client";

import { useSyncExternalStore } from "react";
import {
  subscribe,
  getProgressSnapshot,
  getProgressServerSnapshot,
  type DeviceProfile,
  type TestResultRecord,
  type SyncStatus,
} from "@/lib/progress-store";

/**
 * Реактивный доступ к прогрессу: для гостя — локальный ноль, для
 * авторизованного — кеш синхронизированный с Supabase. Во время
 * SSR/prerender отдаёт стабильный нулевой снапшот, после гидратации —
 * реальные данные.
 */
export function useDeviceProgress(): {
  profile: DeviceProfile;
  results: TestResultRecord[];
  sync: SyncStatus;
  /** guest | auth — режим после гидратации */
  mode: "guest" | "auth";
  /** true — браузер (localStorage доступен), false — сервер */
  ready: boolean;
} {
  const snap = useSyncExternalStore(
    subscribe,
    getProgressSnapshot,
    getProgressServerSnapshot,
  );
  const ready = typeof window !== "undefined";
  return {
    profile: snap.profile,
    results: snap.results,
    sync: snap.sync,
    mode: ready ? snap.mode : "guest",
    ready,
  };
}

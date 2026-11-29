"use client";

import { useSyncExternalStore } from "react";
import {
  subscribe,
  getProfileSnapshot,
  getProfileServerSnapshot,
  getResultsSnapshot,
  getResultsServerSnapshot,
  type DeviceProfile,
  type TestResultRecord,
} from "@/lib/progress-store";

/**
 * Реактивный доступ к локальному прогрессу устройства (localStorage).
 * Заменяет серверный useSession/useCurrentUser. Во время SSR/prerender
 * отдаёт стабильный нулевой снапшот, после гидратации — реальные данные.
 */
export function useDeviceProgress(): {
  profile: DeviceProfile;
  results: TestResultRecord[];
  ready: boolean;
} {
  const profile = useSyncExternalStore(
    subscribe,
    getProfileSnapshot,
    getProfileServerSnapshot,
  );
  const results = useSyncExternalStore(
    subscribe,
    getResultsSnapshot,
    getResultsServerSnapshot,
  );
  // ready = браузер (localStorage доступен). На сервере false.
  const ready = typeof window !== "undefined";
  return { profile, results, ready };
}

// Локальный прогресс пользователя — хранится в localStorage этого браузера/устройства.
// Заменяет серверную регистрацию + БД (Prisma/Turso/NextAuth): рейтинг привязан
// к устройству, без сервера и базы. Все функции безопасны для SSR/static export —
// доступ к localStorage только в браузере.

export type ContentType = "post" | "podcast" | "article";

export interface TestResultRecord {
  id: string;
  contentType: ContentType;
  contentId: string;
  contentTitle: string;
  score: number;
  totalQuestions: number;
  completedAt: string; // ISO-строка
}

export interface DeviceProfile {
  deviceId: string;
  name: string;
  totalPoints: number;
  testsPassed: number;
}

const DEVICE_KEY = "sle_device";
const DEVICE_ID_KEY = "sle_device_id";
const RESULTS_KEY = "sle_results";
const DEFAULT_NAME = "Читатель";

// Стабильный снапшот для SSR/prerender (useSyncExternalStore getServerSnapshot).
// Нулевые значения — на сервере прогресс неизвестен; клиент подставит реальные.
const SSR_PROFILE: DeviceProfile = {
  deviceId: "",
  name: DEFAULT_NAME,
  totalPoints: 0,
  testsPassed: 0,
};
const SSR_RESULTS: TestResultRecord[] = [];

// Кеш снапшотов в браузере — чтобы useSyncExternalStore получал стабильную ссылку
// между рендерами (иначе бесконечный цикл из-за новых объектов).
let cachedProfile: DeviceProfile | null = null;
let cachedResults: TestResultRecord[] | null = null;

type Listener = () => void;
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l();
}

/** Подписка на изменения прогресса (для useSyncExternalStore). */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function ensureDeviceId(): string {
  if (!isBrowser()) return "";
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return "";
  }
}

function readProfile(): DeviceProfile {
  if (!isBrowser()) return SSR_PROFILE;
  if (cachedProfile) return cachedProfile;
  let profile: DeviceProfile | null = null;
  try {
    const raw = localStorage.getItem(DEVICE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<DeviceProfile>;
      profile = {
        deviceId: p.deviceId || ensureDeviceId(),
        name: p.name?.trim() || DEFAULT_NAME,
        totalPoints: Number(p.totalPoints) || 0,
        testsPassed: Number(p.testsPassed) || 0,
      };
    }
  } catch {
    profile = null;
  }
  if (!profile) {
    profile = {
      deviceId: ensureDeviceId(),
      name: DEFAULT_NAME,
      totalPoints: 0,
      testsPassed: 0,
    };
    try {
      localStorage.setItem(DEVICE_KEY, JSON.stringify(profile));
    } catch {
      /* квота недоступна — работаем в памяти */
    }
  }
  cachedProfile = profile;
  return profile;
}

function writeProfile(profile: DeviceProfile): void {
  cachedProfile = profile;
  if (!isBrowser()) return;
  try {
    localStorage.setItem(DEVICE_KEY, JSON.stringify(profile));
  } catch {
    /* игнорируем ошибку квоты */
  }
  emit();
}

function readResults(): TestResultRecord[] {
  if (!isBrowser()) return SSR_RESULTS;
  if (cachedResults) return cachedResults;
  let results: TestResultRecord[] = [];
  try {
    const raw = localStorage.getItem(RESULTS_KEY);
    if (raw) results = JSON.parse(raw) as TestResultRecord[];
  } catch {
    results = [];
  }
  cachedResults = results;
  return results;
}

function writeResults(results: TestResultRecord[]): void {
  cachedResults = results;
  if (!isBrowser()) return;
  try {
    localStorage.setItem(RESULTS_KEY, JSON.stringify(results));
  } catch {
    /* игнорируем ошибку квоты */
  }
  emit();
}

// ============ Публичный API ============

/** Снапшот профиля устройства (для useSyncExternalStore — клиентский). */
export function getProfileSnapshot(): DeviceProfile {
  return readProfile();
}

/** Снапшот для SSR/prerender — стабильный нулевой. */
export function getProfileServerSnapshot(): DeviceProfile {
  return SSR_PROFILE;
}

/** Снапшот истории тестов (клиентский). */
export function getResultsSnapshot(): TestResultRecord[] {
  return readResults();
}

export function getResultsServerSnapshot(): TestResultRecord[] {
  return SSR_RESULTS;
}

/** Найти сохранённый результат по конкретному материалу. */
export function getResultFor(
  contentType: ContentType,
  contentId: string,
): TestResultRecord | undefined {
  return readResults().find(
    (r) => r.contentType === contentType && r.contentId === contentId,
  );
}

export interface SubmitInput {
  contentType: ContentType;
  contentId: string;
  contentTitle: string;
  score: number;
  totalQuestions: number;
}

export interface SubmitResult {
  result: TestResultRecord;
  updated: boolean; // улучшили предыдущий результат
  noChange: boolean; // предыдущий был не хуже — ничего не записано
  totalPoints: number; // итоговые баллы устройства после сохранения
}

/**
 * Сохранить результат микро-теста. Логика как на сервере была:
 * - новый результат → +score к баллам, +1 к счётчику тестов;
 * - повторный по тому же материалу → баллы увеличиваются только на дельту,
 *   если новый результат лучше; иначе без изменений.
 */
export function submitQuizResult(input: SubmitInput): SubmitResult {
  const profile = readProfile();
  const results = readResults();
  const existingIdx = results.findIndex(
    (r) => r.contentType === input.contentType && r.contentId === input.contentId,
  );

  if (existingIdx >= 0) {
    const existing = results[existingIdx];
    if (input.score > existing.score) {
      const delta = input.score - existing.score;
      const updated: TestResultRecord = {
        ...existing,
        score: input.score,
        totalQuestions: input.totalQuestions,
        contentTitle: input.contentTitle,
        completedAt: new Date().toISOString(),
      };
      const nextResults = results.slice();
      nextResults[existingIdx] = updated;
      writeResults(nextResults);
      const totalPoints = profile.totalPoints + delta;
      writeProfile({ ...profile, totalPoints });
      return { result: updated, updated: true, noChange: false, totalPoints };
    }
    return {
      result: existing,
      updated: false,
      noChange: true,
      totalPoints: profile.totalPoints,
    };
  }

  const record: TestResultRecord = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `res-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    contentType: input.contentType,
    contentId: input.contentId,
    contentTitle: input.contentTitle,
    score: input.score,
    totalQuestions: input.totalQuestions,
    completedAt: new Date().toISOString(),
  };
  writeResults([...results, record]);
  const totalPoints = profile.totalPoints + input.score;
  writeProfile({
    ...profile,
    totalPoints,
    testsPassed: profile.testsPassed + 1,
  });
  return { result: record, updated: false, noChange: false, totalPoints };
}

/** Задать отображаемое имя устройства. */
export function setDisplayName(name: string): void {
  const profile = readProfile();
  writeProfile({ ...profile, name: name.trim() || DEFAULT_NAME });
}

/** Полный сброс прогресса на этом устройстве. */
export function resetProgress(): void {
  cachedProfile = null;
  cachedResults = null;
  if (!isBrowser()) return;
  localStorage.removeItem(DEVICE_KEY);
  localStorage.removeItem(RESULTS_KEY);
  emit();
}

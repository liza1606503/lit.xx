// Рейтинг пользователя: локальный реактивный кеш + Supabase как источник истины.
//
// Гость (входа не было):
//   данные — в localStorage этого браузера (ключи sle_*), тесты гостям
//   недоступны, поэтому запись здесь оставлена на случай будущих сценариев.
//
// Авторизованный пользователь:
//   любое изменение рейтинга (результат микро-теста) — сохраняется в БД:
//   оптимистично пишем в локальный кеш (мгновенный отклик UI) и вызываем
//   серверную функцию record_test_result(), которая атомарно считает дельту
//   баллов. Если сеть недоступна — операция попадает в очередь и доставляется
//   позже (по событию online, при следующем тесте или входе).
//
// При входе локальный гостевой прогресс НЕ переносится: аккаунт начинается
// с нуля, данные загружаются из БД. Все функции безопасны для SSR/static
// export — доступ к localStorage и сети только в браузере.

import {
  onSignedIn,
  onSignedOut,
} from "@/lib/auth-store";
import { getSupabase } from "@/lib/supabase/client";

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

export interface SyncStatus {
  /** сколько результатов ещё не доставлено в БД (очередь на отправку) */
  pending: number;
  /** последняя попытка синхронизации завершилась ошибкой */
  syncError: boolean;
  /** идёт начальная загрузка профиля из БД после входа */
  loading: boolean;
}

export interface ProgressSnapshot {
  mode: "guest" | "auth";
  profile: DeviceProfile;
  results: TestResultRecord[];
  sync: SyncStatus;
}

const DEFAULT_NAME = "Читатель";

// гостевые ключи (наследие локального рейтинга)
const GUEST_DEVICE_KEY = "sle_device";
const GUEST_DEVICE_ID_KEY = "sle_device_id";
const GUEST_RESULTS_KEY = "sle_results";

// авторизованные ключи — на пользователя: без «протекания» между аккаунтами
function authProfileKey(uid: string) {
  return `sle_auth_profile_${uid}`;
}
function authResultsKey(uid: string) {
  return `sle_auth_results_${uid}`;
}
function authQueueKey(uid: string) {
  return `sle_auth_queue_${uid}`;
}

const SSR_SNAPSHOT: ProgressSnapshot = {
  mode: "guest",
  profile: { deviceId: "", name: DEFAULT_NAME, totalPoints: 0, testsPassed: 0 },
  results: [],
  sync: { pending: 0, syncError: false, loading: false },
};

type Listener = () => void;
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l();
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

// ============ Состояние модуля ============

let snapshot: ProgressSnapshot = SSR_SNAPSHOT;
let currentUid: string | null = null;
let loadSeq = 0; // защита от гонки: ответ старой загрузки не перезапишет новую
let flushing = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

function setSnapshot(next: ProgressSnapshot) {
  snapshot = next;
  emit();
}

function patchSnapshot(patch: Partial<ProgressSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  emit();
}

// ============ Хранилище (localStorage) ============

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* квота недоступна — переживаем в памяти до конца сессии */
  }
}

function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* игнорируем */
  }
}

function ensureGuestDeviceId(): string {
  try {
    const existing = localStorage.getItem(GUEST_DEVICE_ID_KEY);
    if (existing) return existing;
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(GUEST_DEVICE_ID_KEY, id);
    return id;
  } catch {
    return "";
  }
}

function clearGuestStorage(): void {
  removeKey(GUEST_DEVICE_KEY);
  removeKey(GUEST_RESULTS_KEY);
}

// ============ Очередь недоставленных результатов ============

interface PendingOp {
  contentType: ContentType;
  contentId: string;
  contentTitle: string;
  score: number;
  totalQuestions: number;
  at: string;
}

function readQueue(uid: string): PendingOp[] {
  return readJson<PendingOp[]>(authQueueKey(uid)) ?? [];
}

function writeQueue(uid: string, queue: PendingOp[]): void {
  writeJson(authQueueKey(uid), queue);
}

/**
 * Отправить очередь в БД. Операции обрабатываются по порядку; при ошибке
 * остаток очереди сохраняется до следующей попытки.
 */
async function flushQueue(): Promise<void> {
  const uid = currentUid;
  const sb = getSupabase();
  if (!uid || !sb || flushing) return;
  flushing = true;
  try {
    let queue = readQueue(uid);
    while (queue.length > 0) {
      const op = queue[0];
      const { data, error } = await sb.rpc("record_test_result", {
        p_content_type: op.contentType,
        p_content_id: op.contentId,
        p_content_title: op.contentTitle,
        p_score: op.score,
        p_total_questions: op.totalQuestions,
      });
      if (error) {
        patchSnapshot({ sync: { ...snapshot.sync, pending: queue.length, syncError: true } });
        scheduleRetry();
        return;
      }
      // сервер вернул итоговые значения — он источник истины
      applyServerTotals(uid, data);
      queue = queue.slice(1);
      writeQueue(uid, queue);
      patchSnapshot({
        sync: { ...snapshot.sync, pending: queue.length, syncError: false },
      });
    }
  } finally {
    flushing = false;
  }
}

function scheduleRetry(): void {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void flushQueue();
  }, 20_000);
}

/** Итоговые total_points/tests_passed от сервера → кеш + снапшот. */
function applyServerTotals(
  uid: string,
  data: { total_points?: number; tests_passed?: number } | null,
): void {
  if (!data) return;
  const cached = readJson<Partial<DeviceProfile>>(authProfileKey(uid)) ?? {};
  const nextProfile: DeviceProfile = {
    deviceId: uid,
    name: cached.name ?? DEFAULT_NAME,
    totalPoints: Number(data.total_points) || 0,
    testsPassed: Number(data.tests_passed) || 0,
  };
  writeJson(authProfileKey(uid), nextProfile);
  patchSnapshot({ profile: nextProfile });
}

// ============ Загрузка данных пользователя из БД ============

interface ProfileRow {
  display_name: string | null;
  total_points: number | null;
  tests_passed: number | null;
}

interface ResultRow {
  id: string;
  content_type: ContentType;
  content_id: string;
  content_title: string;
  score: number;
  total_questions: number;
  completed_at: string;
}

function mapResultRow(row: ResultRow): TestResultRecord {
  return {
    id: row.id,
    contentType: row.content_type,
    contentId: row.content_id,
    contentTitle: row.content_title,
    score: row.score,
    totalQuestions: row.total_questions,
    completedAt: row.completed_at,
  };
}

async function loadFromServer(uid: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) {
    patchSnapshot({ sync: { ...snapshot.sync, loading: false } });
    return;
  }
  const seq = ++loadSeq;

  const [profileRes, resultsRes] = await Promise.all([
    sb
      .from("profiles")
      .select("display_name, total_points, tests_passed")
      .eq("id", uid)
      .maybeSingle(),
    sb
      .from("test_results")
      .select("id, content_type, content_id, content_title, score, total_questions, completed_at")
      .eq("user_id", uid)
      .order("completed_at", { ascending: false }),
  ]);

  // пока грузили — пользователь сменился (выход/другой аккаунт): выбрасываем
  if (currentUid !== uid || seq !== loadSeq) return;

  if (profileRes.error || resultsRes.error) {
    patchSnapshot({
      sync: { ...snapshot.sync, loading: false, syncError: true },
    });
    return;
  }

  const prof = (profileRes.data ?? null) as ProfileRow | null;
  const rows = (resultsRes.data ?? []) as ResultRow[];

  const profile: DeviceProfile = {
    deviceId: uid,
    name: prof?.display_name?.trim() || DEFAULT_NAME,
    totalPoints: Number(prof?.total_points) || 0,
    testsPassed: Number(prof?.tests_passed) || 0,
  };
  const results = rows.map(mapResultRow);

  writeJson(authProfileKey(uid), profile);
  writeJson(authResultsKey(uid), results);

  const pending = readQueue(uid).length;
  setSnapshot({
    mode: "auth",
    profile,
    results,
    sync: { pending, syncError: false, loading: false },
  });
}

// ============ Реакция на вход/выход ============

// подписки регистрируются при первом импорте модуля (раньше, чем initAuth)
onSignedIn((uid) => {
  currentUid = uid;
  // «начать с нуля»: гостевой прогресс этого браузера больше не нужен
  clearGuestStorage();

  // мгновенно показываем кеш этого пользователя (если заходил с устройства),
  // затем обновляем из БД
  const cachedProfile = readJson<Partial<DeviceProfile>>(authProfileKey(uid));
  const cachedResults = readJson<TestResultRecord[]>(authResultsKey(uid)) ?? [];
  const pending = readQueue(uid).length;

  setSnapshot({
    mode: "auth",
    profile: {
      deviceId: uid,
      name: cachedProfile?.name?.trim() || DEFAULT_NAME,
      totalPoints: Number(cachedProfile?.totalPoints) || 0,
      testsPassed: Number(cachedProfile?.testsPassed) || 0,
    },
    results: cachedResults,
    sync: { pending, syncError: false, loading: true },
  });

  void flushQueue();
  void loadFromServer(uid);
});

onSignedOut(() => {
  currentUid = null;
  loadSeq++;
  clearGuestStorage();
  setSnapshot({
    mode: "guest",
    profile: { deviceId: "", name: DEFAULT_NAME, totalPoints: 0, testsPassed: 0 },
    results: [],
    sync: { pending: 0, syncError: false, loading: false },
  });
});

if (isBrowser()) {
  // сеть вернулась — немедленно доставляем накопленное
  window.addEventListener("online", () => {
    void flushQueue();
  });
}

// ============ Публичный API ============

/** Снапшот для useSyncExternalStore (клиентский). */
export function getProgressSnapshot(): ProgressSnapshot {
  return snapshot;
}

/** Стабильный нулевой снапшот для SSR/prerender. */
export function getProgressServerSnapshot(): ProgressSnapshot {
  return SSR_SNAPSHOT;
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
  noChange: boolean; // предыдущий был не хуже — баллы не изменились
  totalPoints: number; // баллы после сохранения (локальный оптимистичный итог)
  /** true — результат уходит (или уже ушёл) в БД; false — остался локальным */
  syncedToDb: boolean;
}

/**
 * Сохранить результат микро-теста.
 *
 * Локальная логика (и серверная — в record_test_result):
 *  - материал пройден впервые → +score к баллам, +1 тест;
 *  - повторно, лучше старого → +(разница);
 *  - повторно, не лучше → без изменений.
 */
export function submitQuizResult(input: SubmitInput): SubmitResult {
  const current = snapshot;
  const results = current.results;
  const profile = current.profile;
  const existingIdx = results.findIndex(
    (r) => r.contentType === input.contentType && r.contentId === input.contentId,
  );

  // ---- гость: только локально (тесты гостям закрыты, ветка на будущее) ----
  if (current.mode !== "auth" || !currentUid) {
    if (existingIdx >= 0) {
      const existing = results[existingIdx];
      if (input.score > existing.score) {
        const delta = input.score - existing.score;
        const updated: TestResultRecord = { ...existing, score: input.score, totalQuestions: input.totalQuestions, contentTitle: input.contentTitle, completedAt: new Date().toISOString() };
        const nextResults = results.slice();
        nextResults[existingIdx] = updated;
        const totalPoints = profile.totalPoints + delta;
        setSnapshot({
          ...current,
          results: nextResults,
          profile: { ...profile, totalPoints },
        });
        return { result: updated, updated: true, noChange: false, totalPoints, syncedToDb: false };
      }
      return { result: existing, updated: false, noChange: true, totalPoints: profile.totalPoints, syncedToDb: false };
    }
    const record: TestResultRecord = {
      id: newId(),
      contentType: input.contentType,
      contentId: input.contentId,
      contentTitle: input.contentTitle,
      score: input.score,
      totalQuestions: input.totalQuestions,
      completedAt: new Date().toISOString(),
    };
    const totalPoints = profile.totalPoints + input.score;
    setSnapshot({
      ...current,
      results: [...results, record],
      profile: { ...profile, totalPoints, testsPassed: profile.testsPassed + 1 },
    });
    return { result: record, updated: false, noChange: false, totalPoints, syncedToDb: false };
  }

  // ---- авторизованный: оптимистично локально + очередь на отправку в БД ----
  const uid = currentUid;
  let record: TestResultRecord;
  let updated: boolean;
  let noChange: boolean;
  let totalPoints: number;
  let testsPassed: number;

  if (existingIdx >= 0) {
    const existing = results[existingIdx];
    if (input.score > existing.score) {
      const delta = input.score - existing.score;
      record = {
        ...existing,
        score: input.score,
        totalQuestions: input.totalQuestions,
        contentTitle: input.contentTitle,
        completedAt: new Date().toISOString(),
      };
      const nextResults = results.slice();
      nextResults[existingIdx] = record;
      totalPoints = profile.totalPoints + delta;
      testsPassed = profile.testsPassed;
      updated = true;
      noChange = false;
      writeJson(authResultsKey(uid), nextResults);
      const nextProfile: DeviceProfile = { ...profile, totalPoints, testsPassed };
      writeJson(authProfileKey(uid), nextProfile);
      setSnapshot({ ...current, results: nextResults, profile: nextProfile });
    } else {
      record = existing;
      updated = false;
      noChange = true;
      totalPoints = profile.totalPoints;
      testsPassed = profile.testsPassed;
      return { result: record, updated, noChange, totalPoints, syncedToDb: true };
    }
  } else {
    record = {
      id: newId(),
      contentType: input.contentType,
      contentId: input.contentId,
      contentTitle: input.contentTitle,
      score: input.score,
      totalQuestions: input.totalQuestions,
      completedAt: new Date().toISOString(),
    };
    totalPoints = profile.totalPoints + input.score;
    testsPassed = profile.testsPassed + 1;
    updated = false;
    noChange = false;
    const nextResults = [...results, record];
    writeJson(authResultsKey(uid), nextResults);
    const nextProfile: DeviceProfile = { ...profile, totalPoints, testsPassed };
    writeJson(authProfileKey(uid), nextProfile);
    setSnapshot({ ...current, results: nextResults, profile: nextProfile });
  }

  // операция в очередь: повторные попытки безопасны — сервер сам не даст
  // баллам упасть (берёт максимум из старого и нового результата)
  const queue = readQueue(uid);
  const sameIdx = queue.findIndex(
    (op) => op.contentType === input.contentType && op.contentId === input.contentId,
  );
  const op: PendingOp = {
    contentType: input.contentType,
    contentId: input.contentId,
    contentTitle: input.contentTitle,
    score: input.score,
    totalQuestions: input.totalQuestions,
    at: new Date().toISOString(),
  };
  if (sameIdx >= 0) {
    // в очереди уже есть этот материал — оставляем лучший балл
    if (input.score > queue[sameIdx].score) queue[sameIdx] = op;
  } else {
    queue.push(op);
  }
  writeQueue(uid, queue);
  patchSnapshot({ sync: { ...snapshot.sync, pending: queue.length } });

  void flushQueue();

  return { result: record, updated, noChange, totalPoints, syncedToDb: true };
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `res-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Сменить отображаемое имя. Авторизованным — пишем в БД (profiles.display_name),
 * для гостя — локально. Возвращает ошибку, если БД недоступна.
 */
export async function saveDisplayName(
  name: string,
): Promise<{ ok: boolean; error?: string }> {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Имя не может быть пустым." };
  if (trimmed.length > 40) return { ok: false, error: "Имя длиннее 40 символов." };

  if (snapshot.mode === "auth" && currentUid) {
    const uid = currentUid;
    const sb = getSupabase();
    if (!sb) return { ok: false, error: "Supabase не настроен — заполните .env.local." };

    // оптимистично
    const nextProfile: DeviceProfile = { ...snapshot.profile, name: trimmed };
    writeJson(authProfileKey(uid), nextProfile);
    patchSnapshot({ profile: nextProfile });

    const { error } = await sb
      .from("profiles")
      .update({ display_name: trimmed })
      .eq("id", uid);

    if (error) {
      // откат к серверному значению
      void loadFromServer(uid);
      return { ok: false, error: "Не удалось сохранить имя в базе. Попробуйте ещё раз." };
    }
    return { ok: true };
  }

  // гость: локально (в интерфейсе сейчас недоступно, оставлено для совместимости)
  const nextProfile: DeviceProfile = { ...snapshot.profile, name: trimmed };
  setSnapshot({ ...snapshot, profile: nextProfile });
  return { ok: true };
}

/** Ручная повторная отправка недоставленных результатов (кнопка на странице рейтинга). */
export function retrySync(): void {
  void flushQueue();
}

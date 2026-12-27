"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useAuth, signOutUser, SUPABASE_CONFIGURED } from "@/lib/auth-store";
import { useDeviceProgress } from "@/lib/use-device-progress";
import { saveDisplayName, retrySync } from "@/lib/progress-store";
import {
  fetchLeaderboard,
  fetchMyRank,
  fetchLeaderboardSnapshot,
  readCachedLeaderboard,
  writeCachedLeaderboard,
  type LeaderboardSnapshot,
} from "@/lib/leaderboard";
import {
  TIERS,
  tierFor,
  nextTier,
  QUIZ_COUNT,
  MAX_QUIZ_POINTS,
} from "@/lib/tiers";
import { AuthGatePlate } from "@/components/site/auth-plate";
import { openAuthModal } from "@/components/site/auth-modal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  IconTrophy,
  IconQuiz,
  IconArrowRight,
  IconContext,
  IconText,
  IconTelegraph,
  IconCheck,
  IconLogin,
  IconLogout,
  IconStar,
} from "@/components/site/sharp-icons";
import { toast } from "sonner";

const contentTypeConfig = {
  post: { label: "Пост-факт", Icon: IconContext },
  podcast: { label: "Подкаст", Icon: IconText },
  article: { label: "Статья", Icon: IconTelegraph },
};

function formatWhen(ms: number): string {
  if (!ms) return "";
  try {
    return new Date(ms).toLocaleString("ru-RU", {
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

// pluralPoints(21) === "21 балла", pluralPoints(98) === "98 баллов"
function pluralPoints(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  const word =
    mod10 === 1 && mod100 !== 11
      ? "балл"
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? "балла"
        : "баллов";
  return `${n} ${word}`;
}

export default function LeaderboardPage() {
  const auth = useAuth();
  const { profile, results, sync, mode } = useDeviceProgress();

  const nameInputRef = useRef<HTMLInputElement>(null);
  const [nameBusy, setNameBusy] = useState(false);
  const [board, setBoard] = useState<LeaderboardSnapshot | null>(null);
  const [topFailed, setTopFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [myRank, setMyRank] = useState<number | null>(null);
  const top = board?.entries ?? null;

  const isAuthed = SUPABASE_CONFIGURED && auth.status === "authenticated" && mode === "auth";
  const isGuest = SUPABASE_CONFIGURED && auth.status === "guest";
  const tier = tierFor(profile.totalPoints);
  const next = nextTier(profile.totalPoints);
  const sortedResults = [...results].sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt),
  );

  // Мгновенный первый кадр: кэш из localStorage, затем статический снимок,
  // собранный при сборке. Таблица не должна ждать Supabase: соединения к нему
  // периодически «залипают» (см. supabase/client.ts).
  useEffect(() => {
    if (!SUPABASE_CONFIGURED) return;

    const cached = readCachedLeaderboard();
    if (cached) {
      setBoard((prev) => prev ?? cached);
      return;
    }

    let cancelled = false;
    (async () => {
      const snapshot = await fetchLeaderboardSnapshot();
      if (!cancelled && snapshot) setBoard((prev) => prev ?? snapshot);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Общий топ: загружаем при изменении баллов и по кнопке «Повторить».
  // Статус входа сюда не входит: список публичный и должен появляться, даже
  // если восстановление сессии задерживается.
  useEffect(() => {
    if (!SUPABASE_CONFIGURED) return;
    let cancelled = false;

    (async () => {
      const entries = await fetchLeaderboard(10);
      if (cancelled) return;
      if (entries) {
        setBoard({ entries, at: Date.now() });
        writeCachedLeaderboard(entries);
        setTopFailed(false);
      } else {
        setTopFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [profile.totalPoints, reloadKey]);

  // Своё место, если в топ-10 не попали.
  useEffect(() => {
    if (!isAuthed || !top || top.some((e) => e.id === auth.userId)) return;
    let cancelled = false;
    (async () => {
      const rank = await fetchMyRank(profile.totalPoints);
      if (!cancelled) setMyRank(rank);
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthed, top, profile.totalPoints, auth.userId]);

  const saveName = async () => {
    const value = nameInputRef.current?.value ?? profile.name;
    setNameBusy(true);
    const res = await saveDisplayName(value);
    setNameBusy(false);
    if (res.ok) {
      toast.success("Имя сохранено — оно появится в общем рейтинге");
    } else {
      toast.error(res.error ?? "Не удалось сохранить имя");
    }
  };

  const onSignOut = async () => {
    await signOutUser();
    toast.info("Вы вышли из аккаунта");
  };

  const progressToNext = next
    ? Math.min(
        100,
        Math.round(
          ((profile.totalPoints - tier.min) / (next.min - tier.min)) * 100,
        ),
      )
    : 100;

  return (
    <div>
      {/* ================= Заголовок ================= */}
      <section className="border-b-2 border-primary bg-secondary/30">
        <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
          <div className="flex items-center gap-2">
            <IconTrophy size={20} className="text-primary" />
            <span className="font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
              Мой рейтинг
            </span>
          </div>

          {auth.status === "loading" && (
            <h1 className="mt-3 font-display text-5xl text-muted-foreground md:text-6xl">
              …
            </h1>
          )}

          {auth.status === "unconfigured" && (
            <h1 className="mt-3 font-display text-5xl text-foreground md:text-6xl">
              Рейтинг
            </h1>
          )}

          {isAuthed && (
            <>
              <h1 className="mt-3 font-display text-5xl text-foreground md:text-6xl">
                {profile.name}
              </h1>
              <p className="mt-2 font-serif text-base text-muted-foreground">
                Рейтинг сохраняется в аккаунте — доступен с любого устройства
                после входа.
              </p>
            </>
          )}

          {auth.status === "authenticated" && !isAuthed && (
            <h1 className="mt-3 font-display text-5xl text-foreground md:text-6xl">
              {profile.name}
            </h1>
          )}

          {isGuest && (
            <>
              <h1 className="mt-3 font-display text-5xl text-foreground md:text-6xl">
                Гость
              </h1>
              <p className="mt-2 max-w-2xl font-serif text-base text-muted-foreground">
                Материалы доступны всем, а микро-тесты и баллы — только
                зарегистрированным читателям. Войдите или создайте аккаунт,
                чтобы копить рейтинг и попасть в общий зачёт.
              </p>
              <div className="mt-5">
                <AuthGatePlate />
              </div>
            </>
          )}

          {auth.status === "unconfigured" && (
            <p className="mt-2 font-serif text-base text-muted-foreground">
              Данные аккаунтов и рейтинг пока не подключены — сайт работает в
              режиме просмотра.
            </p>
          )}

          {isAuthed && (
            <div className="mt-5">
              <Button
                onClick={onSignOut}
                variant="outline"
                className="border-border font-sans-ui font-bold uppercase tracking-widest text-muted-foreground"
              >
                <IconLogout size={14} className="mr-2" />
                Выйти
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* ================= Supabase не настроен ================= */}
      {auth.status === "unconfigured" && (
        <section className="border-b border-border">
          <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
            <div className="border-2 border-destructive/60 bg-card p-6">
              <h2 className="font-display text-2xl text-foreground">
                Supabase не настроен
              </h2>
              <p className="mt-2 font-serif text-base text-muted-foreground">
                Создайте проект на supabase.com, выполните SQL-скрипт
                <code className="mx-1 bg-secondary px-1 font-sans-ui text-sm">
                  supabase/schema.sql
                </code>
                и добавьте в файл
                <code className="mx-1 bg-secondary px-1 font-sans-ui text-sm">
                  .env.local
                </code>
                ключи
                <code className="mx-1 bg-secondary px-1 font-sans-ui text-sm">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>
                и
                <code className="mx-1 bg-secondary px-1 font-sans-ui text-sm">
                  NEXT_PUBLIC_SUPABASE_ANON_KEY
                </code>
                , затем пересоберите сайт. Пошаговая инструкция — в
                SUPABASE_SETUP.md.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ================= Статистика (авторизованному) ================= */}
      {isAuthed && (
        <section className="border-b border-border">
          <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="border-2 border-primary bg-card p-6">
                <div className="mb-2 font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
                  Всего баллов
                </div>
                <div className="font-display text-5xl text-primary">
                  {profile.totalPoints}
                </div>
              </div>

              <div className="border-2 border-accent bg-card p-6">
                <div className="mb-2 flex items-center gap-2 font-sans-ui text-xs font-bold uppercase tracking-widest text-accent">
                  <IconQuiz size={14} />
                  Пройдено тестов
                </div>
                <div className="font-display text-5xl text-accent">
                  {profile.testsPassed}
                </div>
              </div>

              <div className="border-2 border-primary bg-primary p-6 text-primary-foreground">
                <div className="mb-2 flex items-center gap-2 font-sans-ui text-xs font-bold uppercase tracking-widest text-primary-foreground/85">
                  <IconTrophy size={14} />
                  Уровень
                </div>
                <div className="font-display text-3xl text-primary-foreground">
                  {tier.name}
                </div>
                {next ? (
                  <div className="mt-2 font-serif text-sm text-primary-foreground/85">
                    до уровня «{next.name}» —{" "}
                    {pluralPoints(next.min - profile.totalPoints)}
                  </div>
                ) : (
                  <div className="mt-2 font-serif text-sm text-primary-foreground/85">
                    Высший уровень достигнут
                  </div>
                )}
              </div>
            </div>

            {/* Прогресс-бар к следующему уровню */}
            {next && (
              <div className="mt-6">
                <div className="mb-1 flex items-center justify-between font-sans-ui text-[10px] uppercase tracking-widest text-muted-foreground">
                  <span>{tier.name}</span>
                  <span>{next.name}</span>
                </div>
                <div className="h-2 w-full border border-border bg-card">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${progressToNext}%` }}
                  />
                </div>
              </div>
            )}

            {/* Статус синхронизации с базой */}
            <div className="mt-6">
              {sync.loading ? (
                <p className="font-sans-ui text-xs uppercase tracking-widest text-muted-foreground">
                  Загружаем данные аккаунта…
                </p>
              ) : sync.pending > 0 ? (
                <div className="flex flex-wrap items-center gap-3 border border-primary/40 bg-primary/5 p-3">
                  <p className="font-serif text-sm text-foreground">
                    Ещё не сохранено в базе: {sync.pending}.{" "}
                    {sync.syncError
                      ? "Не удалось связаться с сервером — повторим автоматически при подключении."
                      : "Отправляем…"}
                  </p>
                  <Button
                    onClick={retrySync}
                    variant="outline"
                    className="border-primary font-sans-ui text-[10px] font-bold uppercase tracking-widest text-primary"
                  >
                    Отправить сейчас
                  </Button>
                </div>
              ) : sync.syncError ? (
                <p className="font-sans-ui text-xs uppercase tracking-widest text-muted-foreground">
                  База недоступна — новые результаты будут отправлены при
                  восстановлении соединения.
                </p>
              ) : (
                <p className="flex items-center gap-1.5 font-sans-ui text-xs uppercase tracking-widest text-muted-foreground">
                  <IconCheck size={12} className="text-primary" />
                  Все результаты сохранены в базе
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ================= Общий рейтинг ================= */}
      {SUPABASE_CONFIGURED && auth.status !== "loading" && (
        <section className="border-b border-border bg-secondary/30">
          <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
            <span className="tag-stamp">Общий зачёт</span>
            <h2 className="mt-3 font-display text-3xl text-foreground md:text-4xl">
              Рейтинг читателей
            </h2>
            <p className="mt-2 max-w-2xl font-serif text-sm text-muted-foreground">
              Десять лучших — по баллам за микро-тесты. Баллы начисляются на
              сервере, поэтому список одинаков на всех устройствах.
            </p>

            {top === null && topFailed ? (
              <div className="mt-6 border border-dashed border-border bg-card p-6 text-center">
                <p className="font-serif text-base text-muted-foreground">
                  Не удалось загрузить рейтинг — сервер не ответил. Попробуйте
                  ещё раз.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTopFailed(false);
                    setReloadKey((key) => key + 1);
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 bg-primary px-4 py-2 font-sans-ui text-xs font-bold uppercase tracking-widest text-primary-foreground"
                >
                  Повторить
                </button>
              </div>
            ) : top === null ? (
              <p className="mt-6 font-sans-ui text-xs uppercase tracking-widest text-muted-foreground">
                Загружаем рейтинг…
              </p>
            ) : top.length === 0 ? (
              <div className="mt-6 border border-dashed border-border bg-card p-8 text-center">
                <p className="font-serif text-base text-muted-foreground">
                  Пока никто не набрал баллов. Пройдите первый микро-тест — и
                  возглавьте список.
                </p>
              </div>
            ) : (
              <div className="mt-6 overflow-hidden border border-border bg-card">
                <table className="w-full text-left">
                  <thead className="border-b border-border bg-secondary/60">
                    <tr>
                      <th className="px-4 py-3 font-sans-ui text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        №
                      </th>
                      <th className="px-4 py-3 font-sans-ui text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Читатель
                      </th>
                      <th className="hidden px-4 py-3 font-sans-ui text-[10px] font-bold uppercase tracking-widest text-muted-foreground sm:table-cell">
                        Уровень
                      </th>
                      <th className="px-4 py-3 text-right font-sans-ui text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Баллы
                      </th>
                      <th className="hidden px-4 py-3 text-right font-sans-ui text-[10px] font-bold uppercase tracking-widest text-muted-foreground sm:table-cell">
                        Тесты
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {top.map((entry, idx) => {
                      const isMe = isAuthed && entry.id === auth.userId;
                      return (
                        <tr
                          key={entry.id}
                          className={
                            isMe
                              ? "border-b border-border bg-primary/5"
                              : "border-b border-border last:border-b-0"
                          }
                        >
                          <td className="px-4 py-3 font-display text-base text-muted-foreground">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-serif text-sm font-bold text-foreground">
                                {entry.name}
                              </span>
                              {isMe && (
                                <span className="tag-stamp tag-stamp-filled !text-[10px]">
                                  вы
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="hidden px-4 py-3 sm:table-cell">
                            <span className="font-sans-ui text-xs uppercase tracking-widest text-muted-foreground">
                              {tierFor(entry.totalPoints).name}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-display text-base text-primary">
                            {entry.totalPoints}
                          </td>
                          <td className="hidden px-4 py-3 text-right font-sans-ui text-xs text-muted-foreground sm:table-cell">
                            {entry.testsPassed}
                          </td>
                        </tr>
                      );
                    })}
                    {/* своё место, если не вошли в топ-10 */}
                    {isAuthed &&
                      myRank !== null &&
                      myRank > 10 &&
                      !top.some((e) => e.id === auth.userId) && (
                        <tr className="border-t border-primary bg-primary/5">
                          <td className="px-4 py-3 font-display text-base text-muted-foreground">
                            {myRank}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-serif text-sm font-bold text-foreground">
                                {profile.name}
                              </span>
                              <span className="tag-stamp tag-stamp-filled !text-[10px]">
                                вы
                              </span>
                            </div>
                          </td>
                          <td className="hidden px-4 py-3 sm:table-cell">
                            <span className="font-sans-ui text-xs uppercase tracking-widest text-muted-foreground">
                              {tier.name}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-display text-base text-primary">
                            {profile.totalPoints}
                          </td>
                          <td className="hidden px-4 py-3 text-right font-sans-ui text-xs text-muted-foreground sm:table-cell">
                            {profile.testsPassed}
                          </td>
                        </tr>
                      )}
                  </tbody>
                </table>
                {topFailed && (
                  <p className="border-t border-border bg-secondary/30 px-4 py-3 font-serif text-xs text-muted-foreground">
                    Не удалось обновить список — показаны последние загруженные
                    данные{board?.at ? ` (${formatWhen(board.at)})` : ""}.
                  </p>
                )}
              </div>
            )}

            {isGuest && (
              <p className="mt-4 font-serif text-sm text-muted-foreground">
                Чтобы попасть в этот список,{" "}
                <button
                  onClick={() => openAuthModal("signin")}
                  className="font-sans-ui text-xs font-bold uppercase tracking-widest text-primary underline underline-offset-2"
                >
                  войдите или зарегистрируйтесь
                </button>
                .
              </p>
            )}
          </div>
        </section>
      )}

      {/* ================= Лестница уровней ================= */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
          <span className="tag-stamp">Уровни</span>
          <h2 className="mt-3 font-display text-3xl text-foreground md:text-4xl">
            Лестница чтения
          </h2>
          <p className="mt-2 max-w-2xl font-serif text-sm text-muted-foreground">
            Каждый правильный ответ в микро-тесте — один балл. Всего в{" "}
            {QUIZ_COUNT} тестах можно набрать {MAX_QUIZ_POINTS} баллов. Чем
            больше материалов освоено, тем выше уровень — высший открывается
            с 70% всех баллов.
          </p>

          <div className="mt-6 grid gap-2">
            {TIERS.map((t, idx) => {
              const isCurrent = t.name === tier.name;
              const isReached = profile.totalPoints >= t.min;
              return (
                <div
                  key={t.name}
                  className={
                    isCurrent
                      ? "flex items-start gap-3 border-2 border-primary bg-primary/5 p-4"
                      : "flex items-start gap-3 border border-border bg-card p-4"
                  }
                >
                  <span
                    className={
                      isReached
                        ? "flex h-7 w-7 shrink-0 items-center justify-center bg-primary text-primary-foreground"
                        : "flex h-7 w-7 shrink-0 items-center justify-center border border-border text-muted-foreground"
                    }
                  >
                    {isReached ? <IconCheck size={14} /> : idx + 1}
                  </span>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-xl text-foreground">
                        {t.name}
                      </span>
                      <span className="font-sans-ui text-[10px] uppercase tracking-widest text-muted-foreground">
                        от {pluralPoints(t.min)}
                        {t.min > 0 &&
                          ` · ${Math.round((t.min / MAX_QUIZ_POINTS) * 100)}% всех баллов`}
                      </span>
                      {isCurrent && (
                        <span className="tag-stamp tag-stamp-filled !text-[10px]">
                          вы здесь
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-serif text-sm text-muted-foreground">
                      {t.note}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= Имя (авторизованному) ================= */}
      {isAuthed && (
        <section className="border-b border-border">
          <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
            <span className="tag-stamp">Настройка</span>
            <h2 className="mt-3 font-display text-3xl text-foreground md:text-4xl">
              Отображаемое имя
            </h2>
            <p className="mt-2 max-w-2xl font-serif text-sm text-muted-foreground">
              Как вас видят другие читатели в общем рейтинге. Хранится в базе —
              меняется с любого устройства.
            </p>
            {profile.login && (
              <p className="mt-1 font-sans-ui text-xs uppercase tracking-widest text-muted-foreground">
                Логин для входа: {profile.login}
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Input
                key={profile.name}
                ref={nameInputRef}
                defaultValue={profile.name}
                className="max-w-xs border-border font-serif"
                placeholder="Как вас зовут"
                maxLength={40}
              />
              <Button
                onClick={saveName}
                disabled={nameBusy}
                className="bg-primary font-sans-ui font-bold uppercase tracking-widest text-primary-foreground"
              >
                {nameBusy ? "Сохраняем…" : "Сохранить"}
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* ================= История тестов (авторизованному) ================= */}
      {isAuthed && (
        <section className="border-b border-border bg-secondary/30">
          <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
            <div className="mb-6 flex items-end justify-between">
              <div>
                <span className="tag-stamp">История</span>
                <h2 className="mt-3 font-display text-3xl text-foreground md:text-4xl">
                  Пройденные тесты
                </h2>
              </div>
              <span className="font-sans-ui text-xs uppercase tracking-widest text-muted-foreground">
                {sortedResults.length} записей
              </span>
            </div>

            {sortedResults.length === 0 ? (
              <div className="border border-dashed border-border bg-card p-8 text-center">
                <p className="font-serif text-base text-muted-foreground">
                  Вы ещё не проходили микро-тесты. Откройте любой материал — в
                  конце будет тест на 3 вопроса.
                </p>
                <Link
                  href="/feed"
                  className="mt-4 inline-flex items-center gap-1.5 bg-primary px-4 py-2 font-sans-ui text-xs font-bold uppercase tracking-widest text-primary-foreground"
                >
                  Открыть ленту
                  <IconArrowRight size={14} />
                </Link>
              </div>
            ) : (
              <div className="overflow-hidden border border-border bg-card">
                <table className="w-full text-left">
                  <thead className="border-b border-border bg-secondary/60">
                    <tr>
                      <th className="px-4 py-3 font-sans-ui text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Материал
                      </th>
                      <th className="hidden px-4 py-3 font-sans-ui text-[10px] font-bold uppercase tracking-widest text-muted-foreground sm:table-cell">
                        Тип
                      </th>
                      <th className="px-4 py-3 text-right font-sans-ui text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Результат
                      </th>
                      <th className="hidden px-4 py-3 text-right font-sans-ui text-[10px] font-bold uppercase tracking-widest text-muted-foreground sm:table-cell">
                        Дата
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedResults.map((result) => {
                      const config =
                        contentTypeConfig[result.contentType] ?? contentTypeConfig.post;
                      const Icon = config.Icon;
                      const percent = Math.round(
                        (result.score / result.totalQuestions) * 100,
                      );
                      return (
                        <tr
                          key={result.id}
                          className="border-b border-border last:border-b-0"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <Icon
                                size={14}
                                className="shrink-0 text-primary"
                              />
                              <span className="font-serif text-sm text-foreground">
                                {result.contentTitle}
                              </span>
                            </div>
                          </td>
                          <td className="hidden px-4 py-3 sm:table-cell">
                            <span className="font-sans-ui text-xs uppercase tracking-widest text-muted-foreground">
                              {config.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="font-display text-base text-primary">
                              {result.score}
                              <span className="text-muted-foreground">
                                /{result.totalQuestions}
                              </span>
                            </span>
                            <span className="ml-2 font-sans-ui text-[10px] uppercase tracking-widest text-muted-foreground">
                              {percent}%
                            </span>
                          </td>
                          <td className="hidden px-4 py-3 text-right font-sans-ui text-xs text-muted-foreground sm:table-cell">
                            {new Date(result.completedAt).toLocaleDateString(
                              "ru-RU",
                              { day: "numeric", month: "short", year: "numeric" },
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Гостю напоминаем про тесты */}
      {isGuest && (
        <section className="border-b border-border">
          <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
            <div className="flex flex-wrap items-center justify-between gap-4 border-2 border-primary bg-primary/5 p-6">
              <div>
                <h2 className="flex items-center gap-2 font-display text-2xl text-foreground">
                  <IconStar size={18} className="text-primary" />
                  Тесты — после входа
                </h2>
                <p className="mt-1 font-serif text-sm text-muted-foreground">
                  Материалы доступны всем, а микро-тесты и баллы — только
                  зарегистрированным читателям.
                </p>
              </div>
              <Link
                href="/feed"
                className="inline-flex items-center gap-1.5 border border-primary px-4 py-2 font-sans-ui text-xs font-bold uppercase tracking-widest text-primary"
              >
                Посмотреть ленту
                <IconArrowRight size={14} />
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

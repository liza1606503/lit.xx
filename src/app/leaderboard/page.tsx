"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useDeviceProgress } from "@/lib/use-device-progress";
import { setDisplayName, resetProgress } from "@/lib/progress-store";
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
} from "@/components/site/sharp-icons";
import { toast } from "sonner";

// Лестница уровней по баллам. Пороги калиброваны под объём контента
// (3 демо-материала × 3 вопроса = до 9 баллов; с появлением новых материалов
// планка растёт). Уровни тематически привязаны к эпохе 1940–1970-х.
const TIERS = [
  { min: 0, name: "Новичок", note: "Сделайте первый шаг — пройдите микро-тест после любого материала." },
  { min: 3, name: "Чтец", note: "Вы начали разбираться в контексте эпохи." },
  { min: 6, name: "Эстрадный голос", note: "Уверенно ориентируетесь в оттепели." },
  { min: 9, name: "Тихий лирик", note: "Глубокое знание материала." },
  { min: 12, name: "Самиздатчик", note: "Знаете и неофициальную литературу." },
  { min: 18, name: "Литературовед", note: "Высший пилотаж — эпоха ваша." },
];

function tierFor(points: number) {
  let current = TIERS[0];
  for (const t of TIERS) if (points >= t.min) current = t;
  return current;
}
function nextTier(points: number) {
  return TIERS.find((t) => t.min > points) ?? null;
}

const contentTypeConfig = {
  post: { label: "Пост-факт", Icon: IconContext },
  podcast: { label: "Подкаст", Icon: IconText },
  article: { label: "Статья", Icon: IconTelegraph },
};

export default function LeaderboardPage() {
  const { profile, results } = useDeviceProgress();
  const [nameInput, setNameInput] = useState(profile.name);

  // Синхронизируем поле ввода, когда имя загрузится из localStorage.
  useEffect(() => {
    setNameInput(profile.name);
  }, [profile.name]);

  const tier = tierFor(profile.totalPoints);
  const next = nextTier(profile.totalPoints);
  const sortedResults = [...results].sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt),
  );

  const saveName = () => {
    setDisplayName(nameInput);
    toast.success("Имя сохранено на этом устройстве");
  };

  const onReset = () => {
    if (
      typeof window !== "undefined" &&
      window.confirm(
        "Сбросить весь прогресс на этом устройстве? Баллы и история тестов будут удалены безвозвратно.",
      )
    ) {
      resetProgress();
      toast.info("Прогресс сброшен");
    }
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
      {/* Заголовок */}
      <section className="border-b-2 border-primary bg-secondary/30">
        <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
          <div className="flex items-center gap-2">
            <IconTrophy size={20} className="text-primary" />
            <span className="font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
              Мой рейтинг
            </span>
          </div>
          <h1 className="mt-3 font-display text-5xl text-foreground md:text-6xl">
            {profile.name}
          </h1>
          <p className="mt-2 font-serif text-base text-muted-foreground">
            Прогресс хранится в этом браузере — баллы за микро-тесты привязаны к
            устройству, без регистрации.
          </p>
        </div>
      </section>

      {/* Статистика */}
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
                  до уровня «{next.name}» — {next.min - profile.totalPoints} балл
                  {(next.min - profile.totalPoints) !== 1 ? "ов" : ""}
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
        </div>
      </section>

      {/* Лестница уровней */}
      <section className="border-b border-border bg-secondary/30">
        <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
          <span className="tag-stamp">Уровни</span>
          <h2 className="mt-3 font-display text-3xl text-foreground md:text-4xl">
            Лестница чтения
          </h2>
          <p className="mt-2 max-w-2xl font-serif text-sm text-muted-foreground">
            Каждый правильный ответ в микро-тесте — один балл. Чем больше
            материалов освоено, тем выше уровень.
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
                        от {t.min} баллов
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

      {/* Имя устройства + сброс */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
          <span className="tag-stamp">Настройка</span>
          <h2 className="mt-3 font-display text-3xl text-foreground md:text-4xl">
            Имя на этом устройстве
          </h2>
          <p className="mt-2 max-w-2xl font-serif text-sm text-muted-foreground">
            Имя отображается в шапке и на этой странице. Оно хранится только в
            этом браузере.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="max-w-xs border-border font-serif"
              placeholder="Как вас зовут"
              maxLength={40}
            />
            <Button
              onClick={saveName}
              className="bg-primary font-sans-ui font-bold uppercase tracking-widest text-primary-foreground"
            >
              Сохранить
            </Button>
            <Button
              onClick={onReset}
              variant="outline"
              className="border-destructive/60 font-sans-ui font-bold uppercase tracking-widest text-destructive"
            >
              Сбросить прогресс
            </Button>
          </div>
        </div>
      </section>

      {/* История тестов */}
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
    </div>
  );
}

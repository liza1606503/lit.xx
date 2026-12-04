"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-store";

// Страница-приёмник редиректов Supabase:
//  - подтверждение почты (ссылка из письма регистрации);
//  - вход через Google (после выбора аккаунта);
//  - восстановление пароля.
//
// Ключи Supabase не настроены / сессия не появилась — всё равно уводим на
// /leaderboard, где форма входа и подсказки. Сам обмен ?code= на сессию
// выполняет клиент Supabase (detectSessionInUrl), здесь только ждём событие
// и перенаправляем. useSearchParams не используем (статический экспорт
// требует Suspense) — читаем window.location через useSyncExternalStore:
// на пререндере null, после гидратации — реальный параметр ошибки.

function readUrlError(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const desc = params.get("error_description") ?? params.get("error");
  if (!desc) return null;
  return /expired/i.test(desc)
    ? "Ссылка устарела. Запросите новое письмо на странице рейтинга."
    : "Не удалось подтвердить вход: " + desc;
}

export default function AuthCallbackPage() {
  const router = useRouter();
  const auth = useAuth();

  const error = useSyncExternalStore(
    // URL не меняется во время жизни страницы — подписка не нужна
    () => () => {},
    readUrlError,
    () => null,
  );

  useEffect(() => {
    if (auth.status === "loading") return;
    // сессия либо уже есть (confirmed / OAuth / recovery), либо её не будет —
    // форма входа на странице рейтинга подскажет, что делать дальше.
    // После router.replace страница размонтируется и таймер снимется сам.
    const t = setTimeout(() => router.replace("/leaderboard"), 1200);
    return () => clearTimeout(t);
  }, [auth.status, router]);

  // мгновенный редирект, как только появилась сессия
  useEffect(() => {
    if (auth.status === "authenticated") {
      router.replace("/leaderboard");
    }
  }, [auth.status, router]);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="border-2 border-primary bg-card p-10 text-center">
        {error ? (
          <>
            <span className="tag-stamp">Вход</span>
            <p className="mt-4 font-serif text-base text-foreground">{error}</p>
          </>
        ) : auth.status === "authenticated" ? (
          <>
            <span className="tag-stamp tag-stamp-filled">Готово</span>
            <p className="mt-4 font-serif text-base text-foreground">
              Вход выполнен. Открываем рейтинг…
            </p>
          </>
        ) : (
          <>
            <span className="tag-stamp">Вход</span>
            <p className="mt-4 font-serif text-base text-foreground">
              Подтверждаем вход…
            </p>
            <p className="mt-2 font-serif text-sm text-muted-foreground">
              Если это не происходит — откройте страницу рейтинга и попробуйте
              войти ещё раз.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Раньше здесь был личный кабинет (серверный, за регистрацией).
// После перехода на локальный прогресс рейтинг живёт на /leaderboard —
// перенаправляем туда. Страница оставлена как клиентский редирект, чтобы
// старые ссылки и закладки не вели в никуда.
export default function ProfilePage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/leaderboard");
  }, [router]);
  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="border-2 border-primary bg-card p-12 text-center font-sans-ui text-xs uppercase tracking-widest text-muted-foreground">
        Перенаправляем в мой рейтинг…
      </div>
    </div>
  );
}

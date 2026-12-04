"use client";

import { openAuthModal } from "@/components/site/auth-modal";
import { IconLogin } from "@/components/site/sharp-icons";

/**
 * Плашка для гостя: «Для прохождения тестов необходимо ВОЙТИ».
 * Клик по всей плашке открывает модалку входа/регистрации.
 * Используется в микро-тестах и в разделе «Мой рейтинг».
 */
export function AuthGatePlate() {
  return (
    <button
      type="button"
      onClick={() => openAuthModal("signin")}
      aria-label="Для прохождения тестов необходимо войти"
      className="block w-full border-2 border-primary bg-primary/5 p-4 text-center transition-colors hover:bg-primary/10"
    >
      <span className="flex flex-wrap items-center justify-center gap-2 font-sans-ui text-sm font-bold uppercase tracking-widest text-foreground">
        <IconLogin size={14} className="shrink-0 text-primary" />
        <span>Для прохождения тестов необходимо ВОЙТИ</span>
      </span>
    </button>
  );
}

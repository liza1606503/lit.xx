"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useDeviceProgress } from "@/lib/use-device-progress";
import { toast } from "sonner";
import { useAuth, signOutUser, SUPABASE_CONFIGURED } from "@/lib/auth-store";
import { openAuthModal } from "@/components/site/auth-modal";
import {
  IconFeed,
  IconContext,
  IconText,
  IconTelegraph,
  IconNewspaper,
  IconUser,
  IconMenu,
  IconClose,
  IconTrophy,
  IconLogin,
  IconLogout,
} from "@/components/site/sharp-icons";

const navItems = [
  { href: "/feed", label: "Лента", Icon: IconFeed },
  { href: "/context", label: "В контексте", Icon: IconContext },
  { href: "/text", label: "В тексте", Icon: IconText },
  { href: "/telegraph", label: "В телеграфе", Icon: IconTelegraph },
  { href: "/exhibitions", label: "Новости", Icon: IconNewspaper },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { profile } = useDeviceProgress();
  const auth = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAuthed = SUPABASE_CONFIGURED && auth.status === "authenticated";

  const onSignOut = async () => {
    await signOutUser();
    toast.info("Вы вышли из аккаунта");
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b-2 border-primary bg-background">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 md:px-6">
        {/* Логотип */}
        <Link href="/" className="flex items-center gap-3" aria-label="На главную">
          <span className="flex h-9 w-9 items-center justify-center bg-primary font-display text-xl text-primary-foreground">
            С
          </span>
          <span className="hidden flex-col leading-none sm:flex">
            <span className="font-display text-lg leading-none text-foreground">
              Слово и эпоха
            </span>
            <span className="mt-0.5 font-sans-ui text-[10px] uppercase tracking-widest text-muted-foreground">
              1940 — 1970-е
            </span>
          </span>
        </Link>

        {/* Десктоп-навигация */}
        <nav
          className="hidden items-stretch md:flex"
          aria-label="Главное меню"
        >
          {navItems.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-1.5 border-r border-border px-3 py-2 font-sans-ui text-sm font-medium transition-colors first:border-l",
                isActive(href)
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground hover:bg-secondary",
              )}
            >
              <Icon size={14} className="shrink-0" />
              {label}
            </Link>
          ))}
        </nav>

        {/* Правая часть — рейтинг + аккаунт/вход */}
        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/leaderboard"
            className={cn(
              "flex items-center gap-1.5 font-sans-ui text-xs font-medium transition-colors hover:text-primary",
              isActive("/leaderboard") ? "text-primary" : "text-muted-foreground",
            )}
          >
            <IconTrophy size={14} />
            Рейтинг
          </Link>
          {isAuthed ? (
            <>
              <Link
                href="/leaderboard"
                className={cn(
                  "flex items-center gap-2 border border-border px-2.5 py-1.5 font-sans-ui text-xs font-medium transition-colors hover:border-primary",
                  isActive("/leaderboard") && "border-primary bg-secondary",
                )}
              >
                <IconUser size={14} />
                <span className="max-w-[120px] truncate">{profile.name}</span>
                <span className="tag-stamp tag-stamp-filled !px-1.5 !py-0 !text-[10px]">
                  {profile.totalPoints}
                </span>
              </Link>
              <button
                onClick={onSignOut}
                title="Выйти из аккаунта"
                aria-label="Выйти из аккаунта"
                className="flex items-center gap-1.5 border border-border px-2.5 py-1.5 font-sans-ui text-xs font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <IconLogout size={14} />
                Выйти
              </button>
            </>
          ) : (
            <button
              onClick={() => openAuthModal("signin")}
              className="flex items-center gap-2 bg-primary px-3 py-1.5 font-sans-ui text-xs font-bold uppercase tracking-widest text-primary-foreground transition-colors hover:opacity-90"
            >
              <IconLogin size={14} />
              Войти
            </button>
          )}
        </div>

        {/* Мобильное меню — кнопка */}
        <button
          className="flex h-9 w-9 items-center justify-center border border-primary bg-primary text-primary-foreground md:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? "Закрыть меню" : "Открыть меню"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <IconClose size={18} /> : <IconMenu size={18} />}
        </button>
      </div>

      {/* Мобильное меню */}
      {mobileOpen && (
        <nav
          className="border-t border-border bg-background md:hidden"
          aria-label="Мобильное меню"
        >
          <div className="mx-auto max-w-7xl px-4 py-3">
            <div className="grid grid-cols-1">
              {navItems.map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2 border border-b-0 border-border px-3 py-2.5 font-sans-ui text-sm font-medium first:border-t",
                    isActive(href)
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground",
                  )}
                >
                  <Icon size={16} />
                  {label}
                </Link>
              ))}
              <Link
                href="/leaderboard"
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2 border border-b-0 border-border px-3 py-2.5 font-sans-ui text-sm font-medium",
                  isActive("/leaderboard")
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground",
                )}
              >
                <IconTrophy size={16} />
                Рейтинг
              </Link>
              {isAuthed ? (
                <>
                  <Link
                    href="/leaderboard"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 border border-b-0 border-border px-3 py-2.5 font-sans-ui text-sm font-medium"
                  >
                    <IconUser size={16} />
                    <span className="truncate">{profile.name}</span>
                    <span className="ml-auto tag-stamp tag-stamp-filled !px-1.5 !py-0 !text-[10px]">
                      {profile.totalPoints} баллов
                    </span>
                  </Link>
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      void onSignOut();
                    }}
                    className="flex items-center gap-2 border border-border px-3 py-2.5 font-sans-ui text-sm font-medium text-muted-foreground"
                  >
                    <IconLogout size={16} />
                    Выйти из аккаунта
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    openAuthModal("signin");
                  }}
                  className="flex items-center gap-2 border border-border px-3 py-2.5 font-sans-ui text-sm font-bold uppercase tracking-widest"
                >
                  <IconLogin size={16} />
                  Войти или создать аккаунт
                </button>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

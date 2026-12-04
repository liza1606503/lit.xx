"use client";

import { useEffect, useState } from "react";
import { useSyncExternalStore } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  useAuth,
  signInWithLogin,
  signUpWithLogin,
  isValidLogin,
} from "@/lib/auth-store";
import { IconLogin } from "@/components/site/sharp-icons";
import { toast } from "sonner";

// ============ Глобальное состояние модалки ============
// Открыть можно из любого места сайта: кнопка «Войти» в шапке, плашки
// «Для прохождения тестов необходимо ВОЙТИ». Сама модалка монтируется
// один раз в layout.

export type AuthModalMode = "signin" | "signup";

interface AuthModalState {
  open: boolean;
  mode: AuthModalMode;
}

const SSR_MODAL_STATE: AuthModalState = { open: false, mode: "signin" };

let modalState: AuthModalState = SSR_MODAL_STATE;

type Listener = () => void;
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l();
}

function setModalState(next: AuthModalState) {
  modalState = next;
  emit();
}

export function subscribeAuthModal(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAuthModalSnapshot(): AuthModalState {
  return modalState;
}

export function getAuthModalServerSnapshot(): AuthModalState {
  return SSR_MODAL_STATE;
}

/** Открыть модалку входа/регистрации (mode — какая вкладка активна). */
export function openAuthModal(mode: AuthModalMode = "signin"): void {
  setModalState({ open: true, mode });
}

/** Закрыть модалку. */
export function closeAuthModal(): void {
  setModalState({ ...modalState, open: false });
}

function useAuthModal(): AuthModalState {
  return useSyncExternalStore(
    subscribeAuthModal,
    getAuthModalSnapshot,
    getAuthModalServerSnapshot,
  );
}

// ============ Компонент ============

/**
 * Модальное окно входа и регистрации. Переключение между вкладками —
 * без перезагрузки; успешный вход/регистрация закрывает окно.
 */
export function AuthModal() {
  const { open, mode } = useAuthModal();
  const auth = useAuth();

  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isSignup = mode === "signup";

  // после входа/регистрации окно больше не нужно
  useEffect(() => {
    if (open && auth.status === "authenticated") {
      closeAuthModal();
      resetFields();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.status, open]);

  // смена вкладки сбрасывает сообщения и пароль
  const switchMode = (m: AuthModalMode) => {
    setModalState({ ...modalState, mode: m });
    setFormError(null);
    setPassword("");
  };

  function resetFields() {
    setLogin("");
    setPassword("");
    setDisplayName("");
    setFormError(null);
  }

  const closeAndReset = () => {
    closeAuthModal();
    resetFields();
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!isSignup) {
      if (!login.trim()) return setFormError("Введите логин.");
      if (!password) return setFormError("Введите пароль.");
      setBusy(true);
      const res = await signInWithLogin(login, password);
      setBusy(false);
      if (!res.ok) return setFormError(res.error ?? "Не удалось войти.");
      toast.success("Вы вошли в аккаунт");
      closeAndReset();
      return;
    }

    if (!isValidLogin(login)) {
      return setFormError("Логин: 3–20 символов — буквы, цифры, точка, дефис или подчёркивание.");
    }
    if (password.length < 6) return setFormError("Пароль должен быть не короче 6 символов.");
    if (displayName.trim().length > 40) return setFormError("Имя длиннее 40 символов.");

    setBusy(true);
    const res = await signUpWithLogin(login, password, displayName);
    setBusy(false);
    if (!res.ok) return setFormError(res.error ?? "Не удалось зарегистрироваться.");
    toast.success("Аккаунт создан — вы вошли");
    closeAndReset();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? openAuthModal(mode) : closeAuthModal())}>
      <DialogContent
        aria-describedby={undefined}
        className="border-2 border-primary bg-card p-6 md:p-8 sm:max-w-md"
      >
        <span className="tag-stamp">Аккаунт</span>
        <DialogTitle className="mt-3 font-display text-2xl text-foreground md:text-3xl">
          {isSignup ? "Регистрация" : "Вход"}
        </DialogTitle>
        <p className="mt-2 font-serif text-sm text-muted-foreground">
          {isSignup
            ? "Аккаунт хранит рейтинг на сервере: баллы будут доступны с любого устройства. Регистрация мгновенная — без почты и подтверждений."
            : "Войдите, чтобы проходить микро-тесты и копить баллы в общем рейтинге."}
        </p>

        {auth.status === "unconfigured" ? (
          <p className="mt-4 font-serif text-sm text-destructive">
            Сервис входа временно недоступен.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="grid gap-3">
            {/* Переключатель Вход / Регистрация */}
            <div className="mt-1 inline-flex border border-border">
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className={
                  "px-4 py-2 font-sans-ui text-xs font-bold uppercase tracking-widest transition-colors " +
                  (!isSignup
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-primary")
                }
              >
                Вход
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={
                  "px-4 py-2 font-sans-ui text-xs font-bold uppercase tracking-widest transition-colors " +
                  (isSignup
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-primary")
                }
              >
                Регистрация
              </button>
            </div>

            {formError && (
              <p className="font-serif text-sm text-destructive">{formError}</p>
            )}

            <Input
              type="text"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              placeholder="Логин"
              className="border-border font-serif"
              autoComplete="username"
              maxLength={20}
              disabled={busy}
              required
            />

            {isSignup && (
              <Input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Имя в рейтинге (необязательно)"
                className="border-border font-serif"
                autoComplete="nickname"
                maxLength={40}
                disabled={busy}
              />
            )}

            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isSignup ? "Пароль (минимум 6 символов)" : "Пароль"}
              className="border-border font-serif"
              autoComplete={isSignup ? "new-password" : "current-password"}
              disabled={busy}
              required
            />

            <Button
              type="submit"
              disabled={busy}
              className="mt-1 w-fit bg-primary font-sans-ui font-bold uppercase tracking-widest text-primary-foreground"
            >
              {busy ? "Секунду…" : isSignup ? "Создать аккаунт" : "Войти"}
              <IconLogin size={14} className="ml-2" />
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

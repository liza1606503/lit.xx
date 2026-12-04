"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  useAuth,
  signInWithPassword,
  signUpWithPassword,
  signInWithGoogle,
  requestPasswordReset,
  updatePassword,
  clearRecoveryMode,
} from "@/lib/auth-store";
import { IconLogin, IconCheck } from "@/components/site/sharp-icons";
import { toast } from "sonner";

type CardMode = "signin" | "signup" | "forgot";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

// Стандартный знак Google (четыре фирменных цвета)
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

/**
 * Карточка входа / регистрации / сброса пароля. Живёт на странице рейтинга
 * (отдельной страницы входа нет). После перехода по ссылке восстановления
 * пароля Supabase поднимает recoveryMode — вместо всего показываем форму
 * нового пароля.
 */
export function AuthCard() {
  const auth = useAuth();
  const [mode, setMode] = useState<CardMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPassword2, setNewPassword2] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // смена режима сбрасывает сообщения формы (без эффекта — чисто событийно)
  const switchMode = (m: CardMode) => {
    setMode(m);
    setFormError(null);
    setNotice(null);
  };

  const runAction = async (fn: () => Promise<{ ok: boolean; needsConfirm?: boolean; error?: string }>) => {
    setBusy(true);
    setFormError(null);
    setNotice(null);
    const res = await fn();
    setBusy(false);
    if (!res.ok && res.error) {
      setFormError(res.error);
      return;
    }
    return res;
  };

  const onSignIn = async () => {
    if (!EMAIL_RE.test(email)) return setFormError("Введите корректный адрес почты.");
    if (password.length < 1) return setFormError("Введите пароль.");
    const res = await runAction(() => signInWithPassword(email, password));
    if (res?.ok) {
      toast.success("Вы вошли в аккаунт");
      setPassword("");
    }
  };

  const onSignUp = async () => {
    if (name.trim().length > 40) return setFormError("Имя длиннее 40 символов.");
    if (!EMAIL_RE.test(email)) return setFormError("Введите корректный адрес почты.");
    if (password.length < 6) return setFormError("Пароль должен быть не короче 6 символов.");
    const res = await runAction(() => signUpWithPassword(email, password, name));
    if (res?.ok) {
      if (res.needsConfirm) {
        // страховка: если в Supabase всё же включено подтверждение почты
        setNotice(
          `Аккаунт создан. Мы отправили письмо на ${email.trim()} — перейдите по ссылке подтверждения, и вход выполнится автоматически.`,
        );
        setPassword("");
      } else {
        toast.success("Аккаунт создан — вы вошли");
        setPassword("");
        setName("");
      }
    }
  };

  const onForgot = async () => {
    if (!EMAIL_RE.test(email)) return setFormError("Введите корректный адрес почты.");
    const res = await runAction(() => requestPasswordReset(email));
    if (res?.ok) {
      setNotice(
        "Если такой аккаунт существует, письмо со ссылкой для смены пароля отправлено. В бесплатном тарифе Supabase — до 2 писем в час.",
      );
      setPassword("");
    }
  };

  const onSetNewPassword = async () => {
    if (newPassword.length < 6) return setFormError("Пароль должен быть не короче 6 символов.");
    if (newPassword !== newPassword2) return setFormError("Пароли не совпадают.");
    const res = await runAction(() => updatePassword(newPassword));
    if (res?.ok) {
      setNewPassword("");
      setNewPassword2("");
      toast.success("Пароль обновлён");
    }
  };

  // --- форма нового пароля после ссылки из письма ---
  if (auth.status === "authenticated" && auth.recoveryMode) {
    return (
      <div className="border-2 border-primary bg-card p-6 md:p-8">
        <span className="tag-stamp">Восстановление</span>
        <h2 className="mt-3 font-display text-2xl text-foreground md:text-3xl">
          Новый пароль
        </h2>
        <p className="mt-2 font-serif text-sm text-muted-foreground">
          Придумайте новый пароль — он заменит старый для адреса {auth.email}.
        </p>

        <div className="mt-5 grid max-w-sm gap-3">
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Новый пароль"
            className="border-border font-serif"
            autoComplete="new-password"
          />
          <Input
            type="password"
            value={newPassword2}
            onChange={(e) => setNewPassword2(e.target.value)}
            placeholder="Повторите пароль"
            className="border-border font-serif"
            autoComplete="new-password"
          />
          {formError && (
            <p className="font-serif text-sm text-destructive">{formError}</p>
          )}
          <Button
            onClick={onSetNewPassword}
            disabled={busy}
            className="w-fit bg-primary font-sans-ui font-bold uppercase tracking-widest text-primary-foreground"
          >
            {busy ? "Сохраняем…" : "Сохранить пароль"}
          </Button>
          <button
            onClick={clearRecoveryMode}
            className="w-fit font-sans-ui text-xs uppercase tracking-widest text-muted-foreground underline underline-offset-2"
          >
            Не сейчас
          </button>
        </div>
      </div>
    );
  }

  // --- вход / регистрация / сброс ---
  const isSignup = mode === "signup";
  const isForgot = mode === "forgot";

  return (
    <div className="border-2 border-primary bg-card p-6 md:p-8" id="auth">
      <span className="tag-stamp">Аккаунт</span>
      <h2 className="mt-3 font-display text-2xl text-foreground md:text-3xl">
        {isSignup ? "Регистрация" : isForgot ? "Сброс пароля" : "Вход"}
      </h2>
      <p className="mt-2 font-serif text-sm text-muted-foreground">
        {isSignup
          ? "Аккаунт хранит рейтинг на сервере: баллы будут доступны с любого устройства. Вход сразу после регистрации — без писем и подтверждений."
          : isForgot
            ? "Введите почту — пришлём ссылку для смены пароля."
            : "Войдите, чтобы проходить микро-тесты и копить баллы в общем рейтинге."}
      </p>

      {/* Переключатель Вход / Регистрация */}
      {!isForgot && (
        <div className="mt-5 inline-flex border border-border">
          <button
            onClick={() => switchMode("signin")}
            className={
              "px-4 py-2 font-sans-ui text-xs font-bold uppercase tracking-widest transition-colors " +
              (!isSignup ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary")
            }
          >
            Вход
          </button>
          <button
            onClick={() => switchMode("signup")}
            className={
              "px-4 py-2 font-sans-ui text-xs font-bold uppercase tracking-widest transition-colors " +
              (isSignup ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary")
            }
          >
            Регистрация
          </button>
        </div>
      )}

      {/* Сообщения */}
      {notice && (
        <div className="mt-4 flex items-start gap-2 border border-primary/40 bg-primary/5 p-3 font-serif text-sm text-foreground">
          <IconCheck size={14} className="mt-1 shrink-0 text-primary" />
          <span>{notice}</span>
        </div>
      )}
      {formError && (
        <p className="mt-4 font-serif text-sm text-destructive">{formError}</p>
      )}

      {/* Поля */}
      <div className="mt-5 grid max-w-sm gap-3">
        {isSignup && (
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Имя в рейтинге (ник)"
            className="border-border font-serif"
            autoComplete="nickname"
            maxLength={40}
            disabled={busy}
          />
        )}
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Почта"
          className="border-border font-serif"
          autoComplete="email"
          disabled={busy}
        />
        {!isForgot && (
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isSignup ? "Пароль (минимум 6 символов)" : "Пароль"}
            className="border-border font-serif"
            autoComplete={isSignup ? "new-password" : "current-password"}
            disabled={busy}
          />
        )}

        <div className="mt-1 flex flex-wrap items-center gap-3">
          <Button
            onClick={isForgot ? onForgot : isSignup ? onSignUp : onSignIn}
            disabled={busy}
            className="bg-primary font-sans-ui font-bold uppercase tracking-widest text-primary-foreground"
          >
            {busy ? "Секунду…" : isForgot ? "Отправить письмо" : isSignup ? "Создать аккаунт" : "Войти"}
            <IconLogin size={14} className="ml-2" />
          </Button>

          {isForgot ? (
            <button
              onClick={() => switchMode("signin")}
              className="font-sans-ui text-xs uppercase tracking-widest text-muted-foreground underline underline-offset-2"
            >
              Вернуться ко входу
            </button>
          ) : (
            <button
              onClick={() => switchMode("forgot")}
              className="font-sans-ui text-xs uppercase tracking-widest text-muted-foreground underline underline-offset-2"
            >
              Забыли пароль?
            </button>
          )}
        </div>

        {/* Google */}
        {!isForgot && (
          <>
            <div className="mt-2 flex items-center gap-3 font-sans-ui text-[10px] uppercase tracking-widest text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              или
              <span className="h-px flex-1 bg-border" />
            </div>
            <Button
              onClick={() => runAction(signInWithGoogle)}
              variant="outline"
              disabled={busy}
              className="w-fit border-border font-sans-ui font-bold uppercase tracking-widest text-foreground"
            >
              <GoogleIcon />
              <span className="ml-2">Войти через Google</span>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

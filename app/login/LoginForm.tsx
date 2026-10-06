"use client";

import { useActionState, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowRight, CircleAlert, Eye, EyeOff, LoaderCircle, Lock, Mail } from "lucide-react";
import { ROLE_ICONS } from "@/components/shell/role-icons";
import type { Role } from "@/lib/roles";
import { login, type LoginState } from "@/lib/server/actions/auth";
import { cn } from "@/lib/utils";

type DemoAccount = { role: Role; label: string; name: string; email: string };

type LoginFormProps = {
  next?: string;
  demoAccounts: DemoAccount[];
  demoPassword: string;
};

const inputClasses =
  "h-12 w-full rounded-xl border border-white/10 bg-white/[0.04] pl-11 text-[15px] text-white placeholder:text-zinc-500 transition-[border-color,background-color,box-shadow] duration-200 hover:border-white/20 focus:border-brand/70 focus:bg-white/[0.06] focus:outline-none focus:ring-4 focus:ring-brand/15 aria-[invalid=true]:border-red-400/60";

export function LoginForm({ next, demoAccounts, demoPassword }: LoginFormProps) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const hasError = Boolean(state?.error);

  const signInAs = (account: DemoAccount) => {
    flushSync(() => {
      setEmail(account.email);
      setPassword(demoPassword);
    });
    formRef.current?.requestSubmit();
  };

  return (
    <>
      <form ref={formRef} action={formAction} className="mt-8 space-y-5" noValidate>
        {next && <input type="hidden" name="next" value={next} />}

        {hasError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-red-300" />
            {state?.error}
          </div>
        )}

        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-semibold text-zinc-200">
            Adresse e-mail
          </label>
          <div className="relative">
            <Mail aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-zinc-500" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              required
              placeholder="vous@exemple.tn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={hasError || undefined}
              className={cn(inputClasses, "pr-4")}
            />
          </div>
        </div>

        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-semibold text-zinc-200">
            Mot de passe
          </label>
          <div className="relative">
            <Lock aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-zinc-500" />
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={hasError || undefined}
              className={cn(inputClasses, "pr-12")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              aria-pressed={showPassword}
              className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {showPassword ? <EyeOff aria-hidden="true" className="size-[18px]" /> : <Eye aria-hidden="true" className="size-[18px]" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="group/btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-[15px] font-bold text-white shadow-[0_10px_24px_-10px_rgb(255_91_0/0.7)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-[0_14px_30px_-10px_rgb(255_91_0/0.85)] active:translate-y-0 active:scale-[0.98] active:bg-brand-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-70"
        >
          {pending ? (
            <>
              <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
              Connexion…
            </>
          ) : (
            <>
              Se connecter
              <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover/btn:translate-x-0.5" strokeWidth={2.5} />
            </>
          )}
        </button>
      </form>

      {demoAccounts.length > 0 && (
        <section aria-labelledby="demo-accounts" className="mt-10 border-t border-white/[0.06] pt-8">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="demo-accounts" className="text-sm font-bold text-white">
              Comptes de démonstration
            </h2>
            <p className="text-xs text-zinc-400">
              Mot de passe : <code className="font-semibold text-zinc-200">{demoPassword}</code>
            </p>
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-2.5">
            {demoAccounts.map((account) => {
              const Icon = ROLE_ICONS[account.role];
              return (
                <li key={account.email}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => signInAs(account)}
                    className="group flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-surface/80 p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:bg-brand/[0.06] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand/12 text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                      <Icon aria-hidden="true" className="size-[18px]" strokeWidth={2} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-white">{account.label}</span>
                      <span className="block truncate text-xs text-zinc-400">{account.name}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">Affiché uniquement en développement.</p>
        </section>
      )}
    </>
  );
}

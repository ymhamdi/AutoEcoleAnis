"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowRight, CircleAlert, Eye, EyeOff, LoaderCircle, Lock, Mail, Sparkles } from "lucide-react";
import type { EspaceSlug } from "@/lib/espaces";
import { login, type LoginState } from "@/lib/server/actions/auth";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";

type LoginFormProps = {
  espace: { slug: EspaceSlug; title: string; emailPlaceholder: string };
  next?: string;
  /** Development only: one-click sign-in with the seeded account of this espace. */
  demo?: { name: string; email: string; password: string };
};

const inputClasses =
  "h-12 w-full rounded-xl border border-white/10 bg-white/[0.04] pl-11 text-[15px] text-white placeholder:text-zinc-500 transition-[border-color,background-color,box-shadow] duration-200 hover:border-white/20 focus:border-brand/70 focus:bg-white/[0.06] focus:outline-none focus:ring-4 focus:ring-brand/15 aria-[invalid=true]:border-red-400/60";

export function LoginForm({ espace, next, demo }: LoginFormProps) {
  const [state, onSubmit, pending] = useFormAction<LoginState>(login, undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const hasError = Boolean(state?.error);

  const signInWithDemo = () => {
    if (!demo) return;
    flushSync(() => {
      setEmail(demo.email);
      setPassword(demo.password);
    });
    formRef.current?.requestSubmit();
  };

  return (
    <>
      <form ref={formRef} method="post" onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
        <input type="hidden" name="espace" value={espace.slug} />
        {next && <input type="hidden" name="next" value={next} />}

        {state?.error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-red-300" />
            <div>
              <p>{state.error}</p>
              {state.otherEspace && (
                <Link
                  href={`/login/${state.otherEspace.slug}${next ? `?next=${encodeURIComponent(next)}` : ""}`}
                  className="mt-1.5 inline-flex items-center gap-1 font-semibold text-white underline decoration-brand underline-offset-4 hover:text-brand"
                >
                  Aller à l&apos;{state.otherEspace.label.toLowerCase()}
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              )}
            </div>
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
              placeholder={espace.emailPlaceholder}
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

        <p className="text-center text-sm text-zinc-400">
          Mot de passe oublié ? Contactez le secrétariat de l&apos;auto-école.
        </p>
      </form>

      {demo && (
        <section aria-labelledby="demo-account" className="mt-9 rounded-2xl border border-dashed border-white/10 p-4">
          <div className="flex items-center gap-2">
            <Sparkles aria-hidden="true" className="size-4 text-brand" />
            <h2 id="demo-account" className="text-sm font-bold text-white">
              Compte de démonstration
            </h2>
            <span className="ml-auto rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
              Dév.
            </span>
          </div>
          <p className="mt-2 text-sm text-zinc-400">
            {demo.name} · <span className="text-zinc-200">{demo.email}</span> · mot de passe{" "}
            <code className="font-semibold text-zinc-200">{demo.password}</code>
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={signInWithDemo}
            className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] text-sm font-semibold text-zinc-100 transition-all hover:border-brand/40 hover:bg-brand/[0.08] hover:text-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
          >
            Se connecter en tant que {demo.name}
          </button>
        </section>
      )}
    </>
  );
}

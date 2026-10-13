import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { SteeringWheelIcon } from "@/components/dashboard/icons";
import { ROLE_ICONS } from "@/components/shell/role-icons";
import { ESPACES, getEspace, loginHref, type Espace } from "@/lib/espaces";
import { ROLE_HOME } from "@/lib/roles";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/server/seed";
import { getCurrentUser } from "@/lib/server/session";
import { cn } from "@/lib/utils";
import { LoginForm } from "../_components/LoginForm";
import { LoginShell } from "../_components/LoginShell";

type LoginPageProps = {
  params: Promise<{ espace?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function resolveEspace(params: LoginPageProps["params"]) {
  const { espace: segments } = await params;
  if (!segments) return null;
  const espace = segments.length === 1 ? getEspace(segments[0]) : undefined;
  if (!espace) notFound();
  return espace;
}

export async function generateMetadata({ params }: LoginPageProps): Promise<Metadata> {
  const espace = await resolveEspace(params);
  return { title: `${espace ? `Connexion — ${espace.title}` : "Connexion"} · Auto École Anis` };
}

export default async function LoginPage({ params, searchParams }: LoginPageProps) {
  const espace = await resolveEspace(params);

  const user = await getCurrentUser();
  if (user) redirect(ROLE_HOME[user.role]);

  const { next: rawNext } = await searchParams;
  const next = typeof rawNext === "string" && rawNext.startsWith("/") ? rawNext : undefined;

  return espace ? <EspaceLogin espace={espace} next={next} /> : <EspaceChooser next={next} />;
}

// --- /login : choose a space ---------------------------------------------------

function EspaceChooser({ next }: { next?: string }) {
  return (
    <LoginShell
      eyebrow="Espace de gestion"
      headline={["Toute votre auto-école,", "un seul espace."]}
      description="Chaque profil se connecte à son propre espace et n'accède qu'à ce qui le concerne."
      features={["Agenda partagé en temps réel", "Un accès séparé pour chaque profil", "Progression des étudiants suivie leçon après leçon"]}
      watermark={<SteeringWheelIcon strokeWidth={1} />}
    >
      <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Bienvenue</h1>
      <p className="mt-2 text-zinc-400">Choisissez votre espace pour vous connecter.</p>

      <ul className="mt-8 space-y-3">
        {ESPACES.map((espace, i) => {
          const Icon = ROLE_ICONS[espace.role];
          return (
            <li key={espace.slug} style={{ animationDelay: `${150 + i * 70}ms` }} className="animate-fade-up motion-reduce:animate-none">
              <Link
                href={loginHref(espace, next)}
                className="group flex items-center gap-4 rounded-2xl border border-white/[0.06] bg-surface/80 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:bg-brand/[0.05] hover:shadow-[0_16px_32px_-20px_rgb(255_91_0/0.6)] active:translate-y-0 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:p-5"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand/12 text-brand ring-1 ring-inset ring-brand/20 transition-colors duration-200 group-hover:bg-brand group-hover:text-white">
                  <Icon aria-hidden="true" className="size-6" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold text-white">{espace.title}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-zinc-400">{espace.summary}</span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-5 shrink-0 text-zinc-500 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-brand"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </LoginShell>
  );
}

// --- /login/<espace> : the form ------------------------------------------------

function EspaceLogin({ espace, next }: { espace: Espace; next?: string }) {
  const Icon = ROLE_ICONS[espace.role];
  const demoAccount =
    process.env.NODE_ENV !== "production" ? DEMO_ACCOUNTS.find((a) => a.role === espace.role) : undefined;

  return (
    <LoginShell
      eyebrow={espace.title}
      headline={espace.headline}
      description={espace.description}
      features={espace.features}
      watermark={espace.role === "instructeur" ? <SteeringWheelIcon strokeWidth={1} /> : <Icon strokeWidth={1} />}
    >
      <nav aria-label="Changer d'espace" className="mb-9">
        <ul className="grid grid-cols-4 gap-1 rounded-2xl border border-white/[0.06] bg-surface/80 p-1">
          {ESPACES.map((e) => {
            const EIcon = ROLE_ICONS[e.role];
            const current = e.slug === espace.slug;
            return (
              <li key={e.slug}>
                <Link
                  href={loginHref(e, next)}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                    current
                      ? "bg-brand text-white shadow-[0_8px_20px_-10px_rgb(255_91_0/0.9)]"
                      : "text-zinc-400 hover:bg-white/[0.05] hover:text-white",
                  )}
                >
                  <EIcon aria-hidden="true" className="size-5" strokeWidth={current ? 2.25 : 1.75} />
                  <span className="max-w-full truncate text-[11px] font-semibold sm:text-xs">{e.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-brand/12 text-brand ring-1 ring-inset ring-brand/20">
          <Icon aria-hidden="true" className="size-[22px]" strokeWidth={1.75} />
        </span>
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Connexion</h1>
          <p className="text-sm font-semibold text-brand">{espace.title}</p>
        </div>
      </div>

      <LoginForm
        espace={{ slug: espace.slug, title: espace.title, emailPlaceholder: espace.emailPlaceholder }}
        next={next}
        demo={demoAccount ? { name: demoAccount.name, email: demoAccount.email, password: DEMO_PASSWORD } : undefined}
      />
    </LoginShell>
  );
}

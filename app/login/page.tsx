import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Phone } from "lucide-react";
import { BrandMark, SteeringWheelIcon } from "@/components/dashboard/icons";
import { ROLE_ICONS } from "@/components/shell/role-icons";
import { SCHOOL } from "@/lib/appointments";
import { ROLE_HOME, type Role } from "@/lib/roles";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/server/seed";
import { getCurrentUser } from "@/lib/server/session";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Connexion — Auto École Anis",
};

const ROLE_PITCH: { role: Role; title: string; text: string }[] = [
  { role: "direction", title: "Direction", text: "Activité, chiffre d'affaires, charge des instructeurs." },
  { role: "secretariat", title: "Secrétariat", text: "Planification et gestion de tous les rendez-vous." },
  { role: "instructeur", title: "Instructeurs", text: "Planning du jour et validation des leçons." },
  { role: "eleve", title: "Élèves", text: "Progression, rendez-vous et paiements." },
];

type LoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const user = await getCurrentUser();
  if (user) redirect(ROLE_HOME[user.role]);

  const { next } = await searchParams;
  const showDemo = process.env.NODE_ENV !== "production";

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden border-r border-white/[0.06] bg-panel/70 lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_28rem_at_0%_0%,rgb(255_91_0/0.16),transparent_65%)]"
        />
        <SteeringWheelIcon
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 size-[28rem] text-white/[0.035]"
          strokeWidth={1}
        />

        <div className="relative flex items-center gap-3">
          <BrandMark className="size-12 text-brand" />
          <span className="text-lg font-extrabold leading-tight text-brand">
            Auto École
            <br />
            Anis
          </span>
        </div>

        <div className="relative max-w-xl animate-fade-up motion-reduce:animate-none">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Espace de gestion</p>
          <h2 className="mt-4 text-4xl font-extrabold leading-[1.1] tracking-tight text-white xl:text-5xl">
            Toute votre auto-école,
            <br />
            <span className="text-brand">un seul espace.</span>
          </h2>
          <p className="mt-5 max-w-md text-base leading-relaxed text-zinc-400">
            Chacun se connecte avec son propre compte et accède uniquement à ce qui le concerne.
          </p>

          <ul className="mt-10 grid grid-cols-2 gap-3">
            {ROLE_PITCH.map(({ role, title, text }) => {
              const Icon = ROLE_ICONS[role];
              return (
                <li
                  key={role}
                  className="rounded-2xl border border-white/[0.06] bg-surface/70 p-4 transition-colors hover:border-brand/30"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-brand/12 text-brand">
                    <Icon aria-hidden="true" className="size-5" strokeWidth={2} />
                  </span>
                  <p className="mt-3 font-bold text-white">{title}</p>
                  <p className="mt-1 text-sm leading-snug text-zinc-400">{text}</p>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-sm text-zinc-400">
          <Phone aria-hidden="true" className="size-4 text-brand" />
          Besoin d&apos;aide ? Appelez l&apos;agence au{" "}
          <a href={SCHOOL.phoneHref} className="font-semibold text-white hover:text-brand">
            {SCHOOL.phone}
          </a>
        </p>
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fade-up [animation-delay:100ms] motion-reduce:animate-none">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <BrandMark className="size-10 text-brand" />
            <span className="text-base font-extrabold leading-tight text-brand">
              Auto École
              <br />
              Anis
            </span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Connexion</h1>
          <p className="mt-2 text-zinc-400">Accédez à votre espace personnel.</p>

          <LoginForm
            next={typeof next === "string" ? next : undefined}
            demoAccounts={showDemo ? DEMO_ACCOUNTS : []}
            demoPassword={showDemo ? DEMO_PASSWORD : ""}
          />
        </div>
      </main>
    </div>
  );
}

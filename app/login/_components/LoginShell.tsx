import type { ReactNode } from "react";
import { Check, Phone } from "lucide-react";
import { BrandMark } from "@/components/dashboard/icons";
import { SCHOOL } from "@/lib/appointments";

type LoginShellProps = {
  eyebrow: string;
  headline: [string, string];
  description: string;
  features: readonly string[];
  /** Large faded icon in the corner of the brand panel. */
  watermark: ReactNode;
  children: ReactNode;
};

function Logo({ size = "lg" }: { size?: "md" | "lg" }) {
  return (
    <div className="flex items-center gap-3">
      <BrandMark className={size === "lg" ? "size-12 text-brand" : "size-10 text-brand"} />
      <span className={`font-extrabold leading-tight text-brand ${size === "lg" ? "text-lg" : "text-base"}`}>
        Auto École
        <br />
        Anis
      </span>
    </div>
  );
}

/** Two-column login layout: brand panel (desktop) + content column. */
export function LoginShell({ eyebrow, headline, description, features, watermark, children }: LoginShellProps) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden border-r border-white/[0.06] bg-panel/70 lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_28rem_at_0%_0%,rgb(255_91_0/0.16),transparent_65%)]"
        />
        {/* Road markings: the school's visual motif */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-16 w-1.5 bg-[repeating-linear-gradient(to_bottom,rgb(255_255_255/0.05)_0_44px,transparent_44px_88px)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -right-20 text-white/[0.04] [&>svg]:size-[26rem]"
        >
          {watermark}
        </div>

        <div className="relative">
          <Logo />
        </div>

        <div className="relative max-w-xl animate-fade-up motion-reduce:animate-none">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">{eyebrow}</p>
          <h2 className="mt-4 text-4xl font-extrabold leading-[1.1] tracking-tight text-white xl:text-5xl">
            {headline[0]}
            <br />
            <span className="text-brand">{headline[1]}</span>
          </h2>
          <p className="mt-5 max-w-md text-base leading-relaxed text-zinc-400">{description}</p>

          <ul className="mt-9 space-y-3.5">
            {features.map((feature) => (
              <li key={feature} className="flex items-center gap-3 text-[15px] font-medium text-zinc-200">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand/12 text-brand ring-1 ring-inset ring-brand/25">
                  <Check aria-hidden="true" className="size-4" strokeWidth={2.75} />
                </span>
                {feature}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-sm text-zinc-400">
          <Phone aria-hidden="true" className="size-4 text-brand" />
          Besoin d&apos;aide ? Appelez l&apos;agence au{" "}
          <a href={SCHOOL.phoneHref} className="font-semibold text-white transition-colors hover:text-brand">
            {SCHOOL.phone}
          </a>
        </p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fade-up [animation-delay:100ms] motion-reduce:animate-none">
          <div className="mb-10 lg:hidden">
            <Logo size="md" />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

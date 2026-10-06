import { ProgressRing } from "@/components/ui/ProgressRing";
import type { FormationBreakdownItem } from "@/lib/dashboard-data";
import { clampPercent, cn } from "@/lib/utils";

type FormationGlobaleProps = {
  overall: number;
  breakdown: FormationBreakdownItem[];
  title?: string;
};

export function FormationGlobale({ overall, breakdown, title = "Formation Globale" }: FormationGlobaleProps) {
  return (
    <section
      aria-labelledby="formation-globale"
      className={cn(
        "flex animate-fade-up items-center gap-5 rounded-2xl border border-white/[0.06] bg-surface/80 p-5 [animation-delay:80ms] motion-reduce:animate-none sm:gap-7",
        // On wider screens the widget sits directly on the canvas, as in the mockup.
        "md:border-transparent md:bg-transparent md:p-0",
      )}
    >
      <ProgressRing
        value={overall}
        label={`${title} : ${clampPercent(overall)} %`}
        strokeWidth={9}
        className="size-28 sm:size-36 xl:size-40"
      >
        <span className="text-3xl font-extrabold tracking-tight text-brand tabular-nums sm:text-[2.5rem]">
          {clampPercent(overall)}%
        </span>
      </ProgressRing>

      <div className="min-w-0">
        <h2 id="formation-globale" className="text-lg font-bold text-white sm:text-xl xl:text-2xl">
          {title}
        </h2>

        <dl className="mt-3 flex flex-wrap gap-x-7 gap-y-3 sm:mt-4">
          {breakdown.map((item) => (
            <div key={item.label} className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className={cn(
                  "mt-2 size-2.5 shrink-0 rounded-full",
                  item.tone === "brand" ? "bg-brand shadow-[0_0_10px_rgb(255_91_0/0.7)]" : "bg-zinc-500",
                )}
              />
              <div className="flex flex-col-reverse">
                <dt className="text-sm text-zinc-400">{item.label}</dt>
                <dd
                  className={cn(
                    "text-xl font-bold tabular-nums sm:text-2xl",
                    item.tone === "brand" ? "text-white" : "text-zinc-300",
                  )}
                >
                  {clampPercent(item.value)}%
                </dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

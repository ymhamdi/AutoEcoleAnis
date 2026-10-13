import { formatHours } from "@/lib/dates";

export type WorkloadRow = {
  id: number;
  name: string;
  doneMinutes: number;
  plannedMinutes: number;
  lessons: number;
};

const SERIES = [
  { key: "doneMinutes", label: "Effectuées", swatch: "bg-brand" },
  { key: "plannedMinutes", label: "Planifiées", swatch: "bg-brand-deep" },
] as const;

/**
 * Horizontal stacked bars, one per instructor, on a shared hour scale.
 * Same-hue two-step ramp (validated on the card surface), 2px surface gap
 * between segments, values in text tokens beside the bar.
 */
export function WorkloadChart({ rows }: { rows: WorkloadRow[] }) {
  const max = Math.max(60, ...rows.map((r) => r.doneMinutes + r.plannedMinutes));

  return (
    <figure className="space-y-5">
      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-zinc-400">
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-2">
            <span aria-hidden="true" className={`size-2.5 rounded-sm ${s.swatch}`} />
            {s.label}
          </span>
        ))}
        <span className="ml-auto">Heures, semaine en cours</span>
      </figcaption>

      <ul className="space-y-4">
        {rows.map((r) => {
          const total = r.doneMinutes + r.plannedMinutes;
          const done = (r.doneMinutes / max) * 100;
          const planned = (r.plannedMinutes / max) * 100;
          return (
            <li key={r.id}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold text-white">{r.name}</span>
                <span className="text-zinc-300 tabular-nums">
                  <span className="font-bold text-white">{formatHours(total)} h</span>
                  <span className="text-zinc-500"> · {r.lessons} leçon{r.lessons > 1 ? "s" : ""}</span>
                </span>
              </div>
              <div className="flex h-3 w-full items-stretch gap-[2px] rounded-r-[4px] bg-white/[0.05]">
                {r.doneMinutes > 0 && (
                  <span
                    title={`Effectuées : ${formatHours(r.doneMinutes)} h`}
                    className={`bg-brand ${r.plannedMinutes > 0 ? "" : "rounded-r-[4px]"}`}
                    style={{ width: `${done}%` }}
                  />
                )}
                {r.plannedMinutes > 0 && (
                  <span
                    title={`Planifiées : ${formatHours(r.plannedMinutes)} h`}
                    className="rounded-r-[4px] bg-brand-deep"
                    style={{ width: `${planned}%` }}
                  />
                )}
              </div>
              <p className="mt-1.5 text-xs text-zinc-400 tabular-nums">
                {formatHours(r.doneMinutes)} h effectuées · {formatHours(r.plannedMinutes)} h planifiées
              </p>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

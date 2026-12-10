import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { ExamPhaseBadge } from "@/components/ui/Badge";
import { PHASE_LABELS, PHASES, type Phase } from "@/lib/appointments";
import { formatHours, formatLongDate, formatTime } from "@/lib/dates";
import { EXAM_PHASE_STATUS_LABELS, type ExamPhaseState, type ExamProgress } from "@/lib/exams";
import { cn } from "@/lib/utils";

function describe(state: ExamPhaseState) {
  if (!state.date) return "Aucun examen programmé";
  const day = formatLongDate(state.date);
  switch (state.status) {
    case "programme":
      return `Le ${day} à ${formatTime(state.date)}`;
    case "reussi":
      return `Réussi le ${day}`;
    case "a_saisir":
      return `Passé le ${day}`;
    default:
      return `Dernier passage le ${day}`;
  }
}

const canSchedule = (state: ExamPhaseState) =>
  state.status === "en_attente" || state.status === "echoue" || state.status === "absent";

type ExamPhaseTilesProps = {
  exams: ExamProgress;
  /** Completed training per phase, shown under each tile. */
  minutesByPhase?: Record<Phase, number>;
  /** Link to book the phase's exam (staff only). */
  scheduleHref?: (phase: Phase) => string;
};

/** Code → Parc → Conduite, each with its official exam status. */
export function ExamPhaseTiles({ exams, minutesByPhase, scheduleHref }: ExamPhaseTilesProps) {
  return (
    <ol className="grid gap-3 sm:grid-cols-3">
      {PHASES.map((phase, i) => {
        const state = exams[phase];
        return (
          <li
            key={phase}
            className={cn(
              "flex flex-col gap-3 rounded-xl border bg-white/[0.03] p-4",
              state.status === "reussi" ? "border-emerald-400/20" : "border-white/[0.06]",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-bold text-white">
                <span className="mr-1.5 text-zinc-500 tabular-nums">{i + 1}.</span>
                {PHASE_LABELS[phase]}
              </p>
              <ExamPhaseBadge status={state.status} />
            </div>
            <div className="space-y-1 text-sm">
              <p className="text-zinc-300">{describe(state)}</p>
              <p className="text-xs text-zinc-500">
                {state.attempts > 0 ? `${state.attempts} passage${state.attempts > 1 ? "s" : ""}` : "Jamais présenté"}
                {minutesByPhase && <> · {formatHours(minutesByPhase[phase])} h de formation</>}
              </p>
            </div>
            {scheduleHref && canSchedule(state) && (
              <Link
                href={scheduleHref(phase)}
                className="mt-auto inline-flex items-center gap-1.5 self-start text-sm font-semibold text-brand hover:text-brand-hover"
              >
                <CalendarPlus aria-hidden="true" className="size-4" />
                Programmer l&apos;examen
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Compact Code / Parc / Conduite status row for tables. */
export function ExamPills({ exams }: { exams: ExamProgress }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Examens">
      {PHASES.map((phase) => (
        <li key={phase} title={`${PHASE_LABELS[phase]} : ${EXAM_PHASE_STATUS_LABELS[exams[phase].status]}`}>
          <ExamPhaseBadge status={exams[phase].status} phase={PHASE_LABELS[phase]} compact />
        </li>
      ))}
    </ul>
  );
}

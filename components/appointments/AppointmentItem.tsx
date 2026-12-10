import type { ReactNode } from "react";
import { Car, Clock, MapPin, StickyNote, UserRound } from "lucide-react";
import { ExamResultBadge, KindBadge, StatusBadge } from "@/components/ui/Badge";
import { KIND_LABELS } from "@/lib/appointments";
import { formatMonthShort, formatTime, formatTimeRange, formatWeekdayShort, toDateKey } from "@/lib/dates";
import type { AppointmentDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Who is looking: the student, the instructor, staff browsing the agenda, or
 * staff reading one student's dossier (headline = kind, notes visible).
 */
type Perspective = "student" | "instructor" | "staff" | "dossier";

type AppointmentItemProps = {
  appointment: AppointmentDTO;
  /** Who is looking: decides the headline and which details are shown. */
  perspective: Perspective;
  /** Show a calendar date block instead of a time block. */
  showDate?: boolean;
  actions?: ReactNode;
  /** Extra content below the details (e.g. a validation form). */
  children?: ReactNode;
  highlight?: boolean;
};

export function AppointmentItem({ appointment: a, perspective, showDate, actions, children, highlight }: AppointmentItemProps) {
  const cancelled = a.status === "annule";
  const kindHeadline = perspective === "student" || perspective === "dossier";
  const headline = kindHeadline ? KIND_LABELS[a.kind] : a.student.name;
  const nowIso = new Date().toISOString();
  // A past lesson nobody has validated yet, or one happening right now.
  const awaiting = a.status === "planifie" && a.endsAt <= nowIso;
  const ongoing = a.status === "planifie" && a.startsAt <= nowIso && nowIso < a.endsAt;
  const showStatus = a.status !== "planifie" || awaiting || ongoing;
  const showKind = !kindHeadline;

  return (
    <li
      className={cn(
        "group/item flex gap-4 rounded-xl border p-4 transition-colors duration-200",
        highlight ? "border-brand/30 bg-brand/[0.05]" : "border-white/[0.06] bg-white/[0.03] hover:border-white/[0.12]",
        cancelled && "opacity-60",
      )}
    >
      {showDate ? <DateBlock iso={a.startsAt} /> : <TimeBlock start={a.startsAt} end={a.endsAt} />}

      <div className="min-w-0 flex-1">
        {(showKind || showStatus || a.examResult) && (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {showKind && <KindBadge kind={a.kind} short />}
            {a.examResult ? (
              <ExamResultBadge result={a.examResult} />
            ) : (
              showStatus && <StatusBadge status={a.status} label={awaiting ? "À valider" : ongoing ? "En cours" : undefined} />
            )}
          </div>
        )}

        <p className={cn("font-semibold text-white", cancelled && "line-through decoration-zinc-500")}>{headline}</p>

        <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-400">
          {showDate && (
            <Meta icon={Clock}>
              <span className="tabular-nums">{formatTimeRange(a.startsAt, a.endsAt)}</span>
            </Meta>
          )}
          {perspective !== "instructor" && a.instructor && <Meta icon={UserRound}>{a.instructor.name}</Meta>}
          {a.vehicle && <Meta icon={Car}>{a.vehicle.name}</Meta>}
          {a.location && <Meta icon={MapPin}>{a.location}</Meta>}
        </ul>

        {a.notes && perspective !== "student" && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-zinc-400">
            <StickyNote aria-hidden="true" className="mt-px size-3.5 shrink-0" />
            {a.notes}
          </p>
        )}

        {a.feedback && (
          <blockquote className="mt-3 border-l-2 border-brand/60 pl-3 text-sm text-zinc-300">
            <span className="sr-only">Bilan du moniteur : </span>« {a.feedback} »
          </blockquote>
        )}

        {children}
      </div>

      {actions && <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-start">{actions}</div>}
    </li>
  );
}

function Meta({ icon: Icon, children }: { icon: typeof Clock; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-1.5">
      <Icon aria-hidden="true" className="size-4 shrink-0 text-zinc-500" strokeWidth={1.75} />
      <span className="truncate">{children}</span>
    </li>
  );
}

function TimeBlock({ start, end }: { start: string; end: string }) {
  return (
    <div className="flex w-14 shrink-0 flex-col items-center pt-0.5 text-center tabular-nums">
      <time dateTime={start} className="text-base font-bold text-white">
        {formatTime(start)}
      </time>
      <span aria-hidden="true" className="my-1 h-3 w-px bg-white/15" />
      <time dateTime={end} className="text-xs text-zinc-400">
        {formatTime(end)}
      </time>
    </div>
  );
}

function DateBlock({ iso }: { iso: string }) {
  const key = toDateKey(new Date(iso));
  return (
    <time
      dateTime={iso}
      className="flex w-14 shrink-0 flex-col items-center justify-center self-start rounded-xl bg-brand/10 py-2 text-center ring-1 ring-inset ring-brand/20"
    >
      <span className="text-[11px] font-semibold uppercase tracking-wide text-orange-300">{formatWeekdayShort(key)}</span>
      <span className="text-2xl font-extrabold leading-tight text-white tabular-nums">{Number(key.slice(8, 10))}</span>
      <span className="text-[11px] uppercase text-zinc-400">{formatMonthShort(key)}</span>
    </time>
  );
}

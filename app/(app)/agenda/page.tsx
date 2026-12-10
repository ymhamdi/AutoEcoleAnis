import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, CalendarX2, ChevronLeft, ChevronRight, CircleCheck, X } from "lucide-react";
import { AppointmentActions } from "@/components/appointments/AppointmentActions";
import { AppointmentItem } from "@/components/appointments/AppointmentItem";
import { CompleteLessonForm } from "@/components/appointments/CompleteLessonForm";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { isExamKind } from "@/lib/appointments";
import {
  addDays,
  formatDayHeading,
  formatDayMonth,
  formatWeekdayShort,
  isDateKey,
  startOfWeek,
  toDateKey,
  utcRange,
} from "@/lib/dates";
import { countByDay, listAppointments, listInstructorOptions } from "@/lib/server/queries/appointments";
import { requireRole } from "@/lib/server/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Agenda — Auto École Anis" };

const OK_MESSAGES: Record<string, string> = {
  cree: "Rendez-vous créé.",
  modifie: "Rendez-vous modifié.",
};

type AgendaPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AgendaPage({ searchParams }: AgendaPageProps) {
  await requireRole("secretariat", "direction");
  const params = await searchParams;

  const today = toDateKey();
  const date = isDateKey(params.date) ? params.date : today;
  const instructors = listInstructorOptions();
  const moniteurId = Number(params.moniteur);
  const moniteur = instructors.find((i) => i.id === moniteurId);
  const okMessage = typeof params.ok === "string" ? OK_MESSAGES[params.ok] : undefined;

  const href = (overrides: { date?: string; moniteur?: number | null }) => {
    const q = new URLSearchParams();
    const d = overrides.date ?? date;
    if (d !== today) q.set("date", d);
    const m = overrides.moniteur === undefined ? moniteur?.id : overrides.moniteur;
    if (m) q.set("moniteur", String(m));
    const qs = q.toString();
    return qs ? `/agenda?${qs}` : "/agenda";
  };

  const weekStart = startOfWeek(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekRange = utcRange(weekStart, addDays(weekStart, 7));
  const counts = countByDay(weekRange.start, weekRange.end, (iso) => toDateKey(new Date(iso)), moniteur?.id);

  const dayRange = utcRange(date, addDays(date, 1));
  const appointments = listAppointments({ from: dayRange.start, to: dayRange.end, instructorId: moniteur?.id });
  const active = appointments.filter((a) => a.status !== "annule");
  const nowIso = new Date().toISOString();
  // Finished but never closed: code sessions and code exams have no instructor to do it.
  const toValidate = listAppointments({ to: nowIso, statuses: ["planifie"], instructorId: moniteur?.id }).filter(
    (a) => a.endsAt <= nowIso,
  );

  return (
    <>
      <PageHeader
        eyebrow="Agenda"
        title={formatDayHeading(date)}
        description={
          active.length === 0
            ? "Aucun rendez-vous ce jour."
            : `${active.length} rendez-vous${moniteur ? ` avec ${moniteur.name}` : ""}.`
        }
        actions={
          <Button href={`/agenda/nouveau?date=${date}`}>
            <CalendarPlus aria-hidden="true" className="size-4" />
            Nouveau rendez-vous
          </Button>
        }
      />

      {okMessage && (
        <div
          role="status"
          className="flex animate-fade-up items-center gap-3 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200 motion-reduce:animate-none"
        >
          <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
          {okMessage}
          <Link href={href({})} aria-label="Fermer le message" className="ml-auto rounded-md p-1 hover:bg-white/10">
            <X aria-hidden="true" className="size-4" />
          </Link>
        </div>
      )}

      {/* Week strip */}
      <nav aria-label="Semaine" className="animate-fade-up rounded-2xl border border-white/[0.06] bg-surface/80 p-2 [animation-delay:80ms] motion-reduce:animate-none">
        <div className="flex items-center gap-1">
          <WeekArrow href={href({ date: addDays(weekStart, -7) })} label="Semaine précédente" icon={ChevronLeft} />
          <ol className="grid flex-1 grid-cols-7 gap-1">
            {days.map((d) => {
              const selected = d === date;
              const count = counts[d] ?? 0;
              return (
                <li key={d}>
                  <Link
                    href={href({ date: d })}
                    aria-current={selected ? "date" : undefined}
                    aria-label={`${formatDayHeading(d)} : ${count} rendez-vous`}
                    className={cn(
                      "flex flex-col items-center gap-0.5 rounded-xl py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                      selected ? "bg-brand text-white" : "text-zinc-300 hover:bg-white/[0.06]",
                      !selected && d === today && "ring-1 ring-inset ring-brand/50",
                    )}
                  >
                    <span className={cn("text-[11px] font-semibold uppercase", selected ? "text-white/85" : "text-zinc-500")}>
                      {formatWeekdayShort(d).replace(".", "")}
                    </span>
                    <span className="text-lg font-extrabold leading-none tabular-nums">{Number(d.slice(8))}</span>
                    <span
                      className={cn(
                        "mt-1 min-w-5 rounded-full px-1.5 text-[11px] font-bold leading-5 tabular-nums",
                        selected ? "bg-white/20" : count ? "bg-brand/15 text-orange-300" : "text-zinc-600",
                      )}
                    >
                      {count}
                    </span>
                    {d === today && (
                      <span className="sr-only">(aujourd&apos;hui)</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
          <WeekArrow href={href({ date: addDays(weekStart, 7) })} label="Semaine suivante" icon={ChevronRight} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-2 text-xs text-zinc-400">
          <span>
            Semaine du {formatDayMonth(weekStart)} au {formatDayMonth(addDays(weekStart, 6))}
          </span>
          {date !== today && (
            <Link href={href({ date: today })} className="font-semibold text-brand hover:text-brand-hover">
              Revenir à aujourd&apos;hui
            </Link>
          )}
        </div>
      </nav>

      {/* Instructor filter */}
      <div role="group" aria-label="Filtrer par moniteur" className="-mt-2 flex flex-wrap gap-2">
        <FilterChip href={href({ moniteur: null })} active={!moniteur}>
          Tous les moniteurs
        </FilterChip>
        {instructors.map((i) => (
          <FilterChip key={i.id} href={href({ moniteur: i.id })} active={moniteur?.id === i.id}>
            {i.name}
          </FilterChip>
        ))}
      </div>

      {toValidate.length > 0 && (
        <Card title={`À valider (${toValidate.length})`} index={1}>
          <p className="-mt-2 mb-4 text-sm text-zinc-400">
            Rendez-vous terminés sans résultat. Pour un examen, saisissez le résultat officiel.
          </p>
          <ul className="space-y-3">
            {toValidate.map((a) => (
              <AppointmentItem key={a.id} appointment={a} perspective="staff" showDate highlight>
                <CompleteLessonForm appointmentId={a.id} exam={isExamKind(a.kind)} />
              </AppointmentItem>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Rendez-vous du jour" index={2}>
        {appointments.length > 0 ? (
          <ul className="space-y-3">
            {appointments.map((a) => (
              <AppointmentItem
                key={a.id}
                appointment={a}
                perspective="staff"
                actions={a.status === "planifie" && a.startsAt > nowIso ? <AppointmentActions id={a.id} /> : undefined}
              />
            ))}
          </ul>
        ) : (
          <EmptyState icon={CalendarX2} title="Aucun rendez-vous">
            <Link href={`/agenda/nouveau?date=${date}`} className="font-semibold text-brand hover:text-brand-hover">
              Planifier un rendez-vous ce jour
            </Link>
          </EmptyState>
        )}
      </Card>
    </>
  );
}

function WeekArrow({ href, label, icon: Icon }: { href: string; label: string; icon: typeof ChevronLeft }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="grid size-9 shrink-0 place-items-center rounded-xl text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:size-10"
    >
      <Icon aria-hidden="true" className="size-5" />
    </Link>
  );
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
        active
          ? "border-brand/60 bg-brand/15 text-white"
          : "border-white/10 text-zinc-400 hover:border-white/20 hover:text-white",
      )}
    >
      {children}
    </Link>
  );
}

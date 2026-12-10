import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, ChevronLeft, ChevronRight, ClipboardCheck, Clock, Coffee, Users } from "lucide-react";
import { AppointmentItem } from "@/components/appointments/AppointmentItem";
import { CompleteLessonForm } from "@/components/appointments/CompleteLessonForm";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatTile } from "@/components/ui/StatTile";
import { isExamKind, KIND_LABELS } from "@/lib/appointments";
import {
  addDays,
  formatDayHeading,
  formatDayMonth,
  formatHours,
  formatTimeRange,
  formatWeekdayShort,
  isDateKey,
  startOfWeek,
  toDateKey,
} from "@/lib/dates";
import { getInstructorPlanning } from "@/lib/server/queries/staff";
import { requireRole } from "@/lib/server/session";
import type { AppointmentDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mon planning — Auto École Anis" };

type PlanningPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PlanningPage({ searchParams }: PlanningPageProps) {
  const user = await requireRole("instructeur");
  const { semaine } = await searchParams;

  const today = toDateKey();
  const plan = getInstructorPlanning(user.id, isDateKey(semaine) ? semaine : today);
  const todayCount = plan.todayAppointments.length;
  const isCurrentWeek = plan.weekStart === startOfWeek(today);
  const currentWeek = startOfWeek(today);
  const weekHref = (weekKey: string) => (weekKey === currentWeek ? "/planning" : `/planning?semaine=${weekKey}`);

  return (
    <>
      <PageHeader
        eyebrow="Espace moniteur"
        title={`Bonjour, ${user.firstName}`}
        description={`${formatDayHeading(today)} · ${
          todayCount === 0 ? "aucune leçon aujourd'hui" : `${todayCount} leçon${todayCount > 1 ? "s" : ""} aujourd'hui`
        }`}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatTile
          label="Heures cette semaine"
          value={`${formatHours(plan.stats.weekMinutes)} h`}
          hint={`${formatHours(plan.stats.weekDoneMinutes)} h déjà effectuées`}
          icon={Clock}
          index={0}
        />
        <StatTile label="Leçons cette semaine" value={plan.stats.weekLessons} icon={CalendarClock} index={1} />
        <StatTile label="Étudiants cette semaine" value={plan.stats.students} icon={Users} index={2} />
        <StatTile
          label="À valider"
          value={plan.toValidate.length}
          hint={plan.toValidate.length ? "Leçons passées sans bilan" : "Tout est à jour"}
          icon={ClipboardCheck}
          highlight={plan.toValidate.length > 0}
          index={3}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        <Card title={`À valider (${plan.toValidate.length})`} index={0}>
          {plan.toValidate.length > 0 ? (
            <ul className="space-y-3">
              {plan.toValidate.map((a) => (
                <AppointmentItem key={a.id} appointment={a} perspective="instructor" showDate highlight>
                  <CompleteLessonForm appointmentId={a.id} exam={isExamKind(a.kind)} />
                </AppointmentItem>
              ))}
            </ul>
          ) : (
            <EmptyState icon={ClipboardCheck} title="Aucune leçon à valider">
              Les leçons terminées apparaîtront ici pour saisir leur bilan.
            </EmptyState>
          )}
        </Card>

        <Card title="Aujourd'hui" index={1}>
          {todayCount > 0 ? (
            <ul className="space-y-3">
              {plan.todayAppointments.map((a) => (
                <AppointmentItem key={a.id} appointment={a} perspective="instructor" />
              ))}
            </ul>
          ) : (
            <EmptyState icon={Coffee} title="Pas de leçon aujourd'hui" />
          )}
        </Card>
      </div>

      <section aria-labelledby="semaine" className="animate-fade-up space-y-4 [animation-delay:280ms] motion-reduce:animate-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="semaine" className="text-[15px] font-extrabold uppercase tracking-wide text-white sm:text-base">
            Semaine du {formatDayMonth(plan.weekStart)} au {formatDayMonth(addDays(plan.weekStart, 6))}
          </h2>
          <div className="flex items-center gap-1">
            {!isCurrentWeek && (
              <Link href="/planning" className="mr-2 text-sm font-semibold text-brand hover:text-brand-hover">
                Cette semaine
              </Link>
            )}
            <WeekLink href={weekHref(addDays(plan.weekStart, -7))} label="Semaine précédente" icon={ChevronLeft} />
            <WeekLink href={weekHref(addDays(plan.weekStart, 7))} label="Semaine suivante" icon={ChevronRight} />
          </div>
        </div>

        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
          {plan.days.map((day) => (
            <DayColumn key={day} day={day} isToday={day === today} appointments={plan.byDay[day] ?? []} />
          ))}
        </ol>
      </section>
    </>
  );
}

function DayColumn({ day, isToday, appointments }: { day: string; isToday: boolean; appointments: AppointmentDTO[] }) {
  return (
    <li
      className={cn(
        "flex min-h-28 flex-col rounded-2xl border bg-surface/80 p-3",
        isToday ? "border-brand/40" : "border-white/[0.06]",
      )}
    >
      <p className="mb-2 flex items-baseline justify-between gap-2 px-1">
        <span className={cn("text-sm font-bold capitalize", isToday ? "text-brand" : "text-white")}>
          {formatWeekdayShort(day)} {Number(day.slice(8))}
        </span>
        {isToday && <span className="text-[11px] font-semibold uppercase tracking-wide text-brand">Aujourd&apos;hui</span>}
      </p>
      {appointments.length > 0 ? (
        <ul className="space-y-1.5">
          {appointments.map((a) => (
            <li
              key={a.id}
              className={cn(
                "rounded-lg border-l-2 bg-white/[0.04] px-2.5 py-1.5",
                a.status === "effectue" ? "border-emerald-400/70" : a.status === "absent" ? "border-amber-400/70" : "border-brand",
              )}
            >
              <p className="text-xs font-semibold text-zinc-300 tabular-nums">{formatTimeRange(a.startsAt, a.endsAt)}</p>
              <p className="truncate text-sm font-semibold text-white">{a.student.name}</p>
              <p className="truncate text-xs text-zinc-400">
                {KIND_LABELS[a.kind]}
                {a.status !== "planifie" && <> · {a.status === "effectue" ? "Effectuée" : "Absent"}</>}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-1 text-sm text-zinc-600">Libre</p>
      )}
    </li>
  );
}

function WeekLink({ href, label, icon: Icon }: { href: string; label: string; icon: typeof ChevronLeft }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="grid size-9 place-items-center rounded-xl border border-white/10 text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <Icon aria-hidden="true" className="size-4" />
    </Link>
  );
}

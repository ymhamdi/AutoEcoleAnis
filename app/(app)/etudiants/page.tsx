import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, IdCard, Phone, Search, UserPlus, UserRoundSearch } from "lucide-react";
import { ExamPills } from "@/components/students/ExamPhases";
import { Avatar } from "@/components/ui/Avatar";
import { CategoryBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { controlClasses } from "@/components/ui/form";
import { Meter } from "@/components/ui/Meter";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatHours, formatShortDate, formatTime } from "@/lib/dates";
import { listStudentsDirectory, type StudentRow } from "@/lib/server/queries/staff";
import { requireRole } from "@/lib/server/session";
import { cn, formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Étudiants — Auto École Anis" };

type StudentsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function StudentsPage({ searchParams }: StudentsPageProps) {
  const user = await requireRole("secretariat", "direction", "instructeur");
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.slice(0, 80) : "";

  const isInstructor = user.role === "instructeur";
  const canPlan = !isInstructor;
  const students = listStudentsDirectory({
    query,
    instructorId: isInstructor ? user.id : undefined,
    includeFinance: !isInstructor,
  });

  return (
    <>
      <PageHeader
        eyebrow={isInstructor ? "Espace moniteur" : "Dossiers"}
        title={isInstructor ? "Mes étudiants" : "Étudiants"}
        description={
          isInstructor
            ? "Les étudiants avec qui vous avez ou aurez une leçon."
            : "Examens, progression, prochain rendez-vous et solde de chaque étudiant. Ouvrez un nom pour voir son dossier."
        }
        actions={
          canPlan && (
            <Button href="/etudiants/nouveau">
              <UserPlus aria-hidden="true" className="size-4" />
              Nouvel étudiant
            </Button>
          )
        }
      />

      <form role="search" method="get" className="relative max-w-md animate-fade-up [animation-delay:60ms] motion-reduce:animate-none">
        <label htmlFor="q" className="sr-only">
          Rechercher un étudiant
        </label>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-zinc-500" />
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={query}
          placeholder="Nom, CIN, téléphone ou catégorie…"
          className={cn(controlClasses, "pl-10")}
        />
      </form>

      <Card title={`${students.length} étudiant${students.length > 1 ? "s" : ""}`} index={0}>
        {students.length === 0 ? (
          <EmptyState icon={UserRoundSearch} title="Aucun étudiant trouvé">
            {query ? "Essayez une autre recherche." : undefined}
          </EmptyState>
        ) : (
          <>
            {/* Desktop table */}
            <div className="-mx-2 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[960px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06] text-xs uppercase tracking-wide text-zinc-500">
                    <th scope="col" className="px-2 pb-3 font-semibold">Étudiant</th>
                    <th scope="col" className="px-2 pb-3 font-semibold">Examens</th>
                    <th scope="col" className="px-2 pb-3 font-semibold">Code</th>
                    <th scope="col" className="px-2 pb-3 font-semibold">Pratique</th>
                    <th scope="col" className="px-2 pb-3 font-semibold">Prochain rendez-vous</th>
                    {!isInstructor && <th scope="col" className="px-2 pb-3 text-right font-semibold">Solde</th>}
                    {canPlan && <th scope="col" className="px-2 pb-3"><span className="sr-only">Actions</span></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {students.map((s) => (
                    <tr key={s.id} className="transition-colors hover:bg-white/[0.025]">
                      <td className="px-2 py-3.5">
                        <Identity student={s} />
                      </td>
                      <td className="px-2 py-3.5">
                        <ExamPills exams={s.exams} />
                      </td>
                      <td className="w-36 px-2 py-3.5">
                        <CodeProgress student={s} />
                      </td>
                      <td className="w-40 px-2 py-3.5">
                        <DrivingProgress student={s} />
                      </td>
                      <td className="px-2 py-3.5 text-zinc-300">
                        <NextAppointment iso={s.nextAppointment} />
                      </td>
                      {!isInstructor && (
                        <td className="px-2 py-3.5 text-right">
                          <Balance value={s.balance} />
                        </td>
                      )}
                      {canPlan && (
                        <td className="px-2 py-3.5 text-right">
                          <PlanLink studentId={s.id} name={s.name} />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="space-y-3 md:hidden">
              {students.map((s) => (
                <li key={s.id} className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <Identity student={s} />
                    {canPlan && <PlanLink studentId={s.id} name={s.name} />}
                  </div>
                  <div className="mt-3">
                    <ExamPills exams={s.exams} />
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-4">
                    <CodeProgress student={s} />
                    <DrivingProgress student={s} />
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3 text-sm">
                    <span className="text-zinc-300">
                      <span className="text-zinc-500">Prochain : </span>
                      <NextAppointment iso={s.nextAppointment} />
                    </span>
                    {!isInstructor && <Balance value={s.balance} />}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </>
  );
}

function Identity({ student: s }: { student: StudentRow }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={s.name} size="sm" />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link href={`/etudiants/${s.id}`} className="truncate font-semibold text-white hover:text-brand">
            {s.name}
          </Link>
          <CategoryBadge category={s.category} short />
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-zinc-400">
          {s.phone && (
            <a href={`tel:+216${s.phone.replace(/\s/g, "")}`} className="flex items-center gap-1 hover:text-brand">
              <Phone aria-hidden="true" className="size-3" />
              <span className="tabular-nums">{s.phone}</span>
            </a>
          )}
          {s.cin && (
            <span className="flex items-center gap-1">
              <IdCard aria-hidden="true" className="size-3" />
              <span className="sr-only">CIN </span>
              <span className="tabular-nums">{s.cin}</span>
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

function CodeProgress({ student: s }: { student: StudentRow }) {
  return (
    <div>
      <p className="mb-1.5 flex justify-between gap-2 text-xs">
        <span className="text-zinc-500 md:sr-only">Code</span>
        <span className="font-semibold text-zinc-200 tabular-nums">{s.codeProgress} %</span>
        {s.lastScore != null && <span className="text-zinc-500 tabular-nums">test {s.lastScore} %</span>}
      </p>
      <Meter value={s.codeProgress} label={`Progression au code de ${s.name}`} />
    </div>
  );
}

function DrivingProgress({ student: s }: { student: StudentRow }) {
  const percent = (s.minutesDone / (s.hoursRequired * 60)) * 100;
  return (
    <div>
      <p className="mb-1.5 flex justify-between gap-2 text-xs">
        <span className="text-zinc-500 md:sr-only">Pratique</span>
        <span className="font-semibold text-zinc-200 tabular-nums">
          {formatHours(s.minutesDone)} h <span className="font-normal text-zinc-500">/ {s.hoursRequired} h</span>
        </span>
      </p>
      <Meter value={percent} label={`Heures pratiques (parc + conduite) de ${s.name}`} />
    </div>
  );
}

function NextAppointment({ iso }: { iso: string | null }) {
  if (!iso) return <span className="text-zinc-500">Aucun</span>;
  return (
    <time dateTime={iso} className="tabular-nums">
      {formatShortDate(iso)} · {formatTime(iso)}
    </time>
  );
}

function Balance({ value }: { value: number | null }) {
  if (value == null) return null;
  return (
    <span className={cn("font-bold tabular-nums", value < 0 ? "text-brand" : "text-zinc-300")}>
      {value < 0 && <span className="sr-only">Reste à payer : </span>}
      {formatMoney(value)}
    </span>
  );
}

function PlanLink({ studentId, name }: { studentId: number; name: string }) {
  return (
    <Link
      href={`/agenda/nouveau?etudiant=${studentId}`}
      aria-label={`Planifier un rendez-vous pour ${name}`}
      title="Planifier un rendez-vous"
      className="inline-grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 text-zinc-300 transition-colors hover:border-brand/40 hover:bg-brand/10 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <CalendarPlus aria-hidden="true" className="size-4" />
    </Link>
  );
}

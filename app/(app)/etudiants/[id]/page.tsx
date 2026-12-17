import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, CalendarX2, CircleCheck, IdCard, KeyRound, Pencil, Phone } from "lucide-react";
import { AppointmentItem } from "@/components/appointments/AppointmentItem";
import { ForfaitButton, PaymentActions, PaymentModals, QuickPaymentButton } from "@/components/payments/PaymentModals";
import { ExamPhaseTiles } from "@/components/students/ExamPhases";
import { DocumentsCard, ProgressCard } from "@/components/students/Progress";
import { ProgressModals } from "@/components/students/ProgressModals";
import { CancelledBadge, CategoryBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Meter } from "@/components/ui/Meter";
import { PageHeader } from "@/components/ui/PageHeader";
import { EXAM_KIND_BY_PHASE, PHASE_LABELS, phaseOf, PHASES, type Phase } from "@/lib/appointments";
import { formatLongDate, formatShortDate, toDateKey } from "@/lib/dates";
import { getStudentDossier, type StudentFinances } from "@/lib/server/queries/dossier";
import { instructorTeachesStudent } from "@/lib/server/queries/staff";
import { requireRole } from "@/lib/server/session";
import { cn, formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Dossier étudiant — Auto École Anis" };

type DossierPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const isPhase = (value: unknown): value is Phase => typeof value === "string" && (PHASES as readonly string[]).includes(value);

export default async function StudentDossierPage({ params, searchParams }: DossierPageProps) {
  const user = await requireRole("secretariat", "direction", "instructeur");
  const { id } = await params;
  const query = await searchParams;

  const studentId = /^\d+$/.test(id) ? Number(id) : null;
  const isInstructor = user.role === "instructeur";
  // Instructors only see the students they teach; finances and paperwork stay with the office.
  if (!studentId || (isInstructor && !instructorTeachesStudent(user.id, studentId))) notFound();
  const dossier = getStudentDossier(studentId, { includeFinance: !isInstructor, includeDocuments: !isInstructor });
  if (!dossier) notFound();

  const { student: s, finances, documents } = dossier;
  const canEdit = !isInstructor;
  const base = `/etudiants/${s.id}`;
  const phase = isPhase(query.phase) ? query.phase : null;
  const sessions = phase ? dossier.appointments.filter((a) => phaseOf(a.kind) === phase) : dossier.appointments;
  const countFor = (p: Phase) => dossier.appointments.filter((a) => phaseOf(a.kind) === p).length;

  return (
    <>
      <PageHeader
        eyebrow={isInstructor ? "Espace moniteur · dossier" : "Dossier étudiant"}
        title={s.name}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <CategoryBadge category={s.category} />
            <span className="flex items-center gap-1.5">
              <IdCard aria-hidden="true" className="size-4 text-zinc-500" />
              <span className="sr-only">CIN : </span>
              <span className="tabular-nums">{s.cin ?? "CIN non renseignée"}</span>
            </span>
            {s.phone && (
              <a href={`tel:+216${s.phone.replace(/\s/g, "")}`} className="flex items-center gap-1.5 hover:text-brand">
                <Phone aria-hidden="true" className="size-4 text-zinc-500" />
                <span className="tabular-nums">{s.phone}</span>
              </a>
            )}
            {s.registeredAt && <span>Inscrit le {formatLongDate(s.registeredAt)}</span>}
            {canEdit && (
              <span className="flex min-w-0 items-center gap-1.5">
                <KeyRound aria-hidden="true" className="size-4 shrink-0 text-zinc-500" />
                <span className="sr-only">Accès à l&apos;espace étudiant : </span>
                <span className="break-all">{s.email ?? "Pas d'accès en ligne"}</span>
                <Link href={`${base}/acces`} className="shrink-0 font-semibold text-brand hover:text-brand-hover">
                  {s.email ? "Nouveau mot de passe" : "Créer un accès"}
                </Link>
              </span>
            )}
          </span>
        }
        actions={
          canEdit && (
            <>
              <Button href={`${base}/modifier`} variant="secondary">
                <Pencil aria-hidden="true" className="size-4" />
                Modifier
              </Button>
              <Button href={`/agenda/nouveau?etudiant=${s.id}`}>
                <CalendarPlus aria-hidden="true" className="size-4" />
                Planifier
              </Button>
            </>
          )
        }
      />

      {(query.ok === "modifie" || query.ok === "cree") && (
        <div
          role="status"
          className="flex animate-fade-up items-center gap-3 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200 motion-reduce:animate-none"
        >
          <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
          {query.ok === "cree" ? "Étudiant enregistré." : "Dossier mis à jour."}
        </div>
      )}

      <Card title="Examens officiels" index={0}>
        <ExamPhaseTiles
          exams={dossier.exams}
          minutesByPhase={dossier.minutesByPhase}
          scheduleHref={canEdit ? (p) => `/agenda/nouveau?etudiant=${s.id}&type=${EXAM_KIND_BY_PHASE[p]}` : undefined}
        />
      </Card>

      <div className="space-y-3">
        <ProgressModals student={{ id: s.id, name: s.name }} documents={documents} today={toDateKey()}>
          <div className={cn("grid gap-5 lg:gap-6", documents && "lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start")}>
            <ProgressCard
              codeProgress={dossier.codeProgress}
              codePassed={dossier.exams.code.status === "reussi"}
              minutesDone={dossier.minutesByPhase.parc + dossier.minutesByPhase.conduite}
              hoursRequired={s.hoursRequired}
              tests={dossier.codeTests}
              canCancel={canEdit}
              index={1}
            />
            {documents && <DocumentsCard documents={documents} index={2} />}
          </div>
        </ProgressModals>
      </div>

      <div className={cn("grid gap-5 lg:gap-6", finances && "lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start")}>
        <Card title="Séances et examens" index={3}>
          <div role="group" aria-label="Filtrer par phase" className="-mt-1 mb-4 flex flex-wrap gap-2">
            <FilterChip href={base} active={!phase}>
              Tout ({dossier.appointments.length})
            </FilterChip>
            {PHASES.map((p) => (
              <FilterChip key={p} href={`${base}?phase=${p}`} active={phase === p}>
                {PHASE_LABELS[p]} ({countFor(p)})
              </FilterChip>
            ))}
          </div>

          {sessions.length > 0 ? (
            <ul className="space-y-3">
              {sessions.map((a) => (
                <AppointmentItem key={a.id} appointment={a} perspective="dossier" showDate />
              ))}
            </ul>
          ) : (
            <EmptyState icon={CalendarX2} title={phase ? `Aucune séance de ${PHASE_LABELS[phase].toLowerCase()}` : "Aucune séance"} />
          )}
        </Card>

        {finances && (
          <div className="space-y-3">
            <PaymentModals students={[{ id: s.id, name: s.name, remaining: finances.remaining }]} today={toDateKey()}>
              <FinancesCard finances={finances} studentId={s.id} />
            </PaymentModals>
          </div>
        )}
      </div>
    </>
  );
}

function FinancesCard({ finances: f, studentId }: { finances: StudentFinances; studentId: number }) {
  const paidPercent = f.charged > 0 ? (f.paid / f.charged) * 100 : 0;
  return (
    <Card title="Finances" index={4} action={<QuickPaymentButton studentId={studentId} />}>
      <dl className="grid grid-cols-3 gap-3">
        <Amount label="Forfait" value={f.charged} />
        <Amount label="Payé" value={f.paid} />
        <Amount label="Reste à payer" value={f.remaining} highlight={f.remaining > 0} />
      </dl>
      <div className="mt-4">
        <Meter value={paidPercent} label="Part du forfait payée" />
        <p className="mt-1.5 text-xs text-zinc-500 tabular-nums">{Math.round(Math.min(100, paidPercent))} % payé</p>
        {f.credit > 0 && <p className="mt-1 text-sm font-semibold text-zinc-200 tabular-nums">Avoir : {formatMoney(f.credit)}</p>}
      </div>

      <h3 className="mb-2 mt-6 text-xs font-bold uppercase tracking-[0.14em] text-zinc-500">Historique</h3>
      {f.transactions.length > 0 ? (
        <ul className="divide-y divide-white/[0.06]">
          {f.transactions.map((t) => (
            <li key={t.id} className="py-2.5 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-zinc-200">{t.label}</span>
                <span
                  className={cn(
                    "shrink-0 font-semibold tabular-nums",
                    t.cancelled ? "text-zinc-500 line-through" : t.amount < 0 ? "text-zinc-400" : "text-emerald-300",
                  )}
                >
                  {formatMoney(t.amount, "DT", { signed: true })}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-3">
                <span className="text-xs text-zinc-400 tabular-nums">
                  {formatShortDate(t.date)}
                  {t.payment?.receiptNumber && ` · reçu ${t.payment.receiptNumber}`}
                </span>
                {t.cancelled ? (
                  <CancelledBadge />
                ) : t.payment ? (
                  <PaymentActions payment={t.payment} />
                ) : (
                  <ForfaitButton charge={{ id: Number(t.id), label: t.label, amount: -t.amount }} />
                )}
              </div>
              {t.cancelled && <p className="mt-1 text-xs text-zinc-400">Motif : {t.cancelled.reason}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-zinc-500">Aucune opération.</p>
      )}
    </Card>
  );
}

function Amount({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="flex flex-col-reverse gap-1">
      <dt className="text-xs text-zinc-400">{label}</dt>
      <dd className={cn("text-lg font-extrabold tabular-nums", highlight ? "text-brand" : "text-white")}>
        {new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(value).replace(/\s/g, " ")}
        <span className="ml-1 text-xs font-semibold text-zinc-500">DT</span>
      </dd>
    </div>
  );
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-sm font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
        active ? "border-brand/60 bg-brand/15 text-white" : "border-white/10 text-zinc-400 hover:border-white/20 hover:text-white",
      )}
    >
      {children}
    </Link>
  );
}

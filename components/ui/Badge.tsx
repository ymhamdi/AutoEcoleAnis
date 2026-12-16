import {
  Accessibility,
  Award,
  BadgeCheck,
  BadgeX,
  BookOpen,
  Bus,
  CalendarClock,
  Car,
  CircleCheck,
  CircleDashed,
  CircleX,
  ClipboardPen,
  Clock,
  Container,
  FileBadge,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  ShieldX,
  SquareParking,
  Truck,
  UserX,
  type LucideIcon,
} from "lucide-react";
import {
  EXAM_RESULT_LABELS,
  isExamKind,
  KIND_LABELS,
  STATUS_LABELS,
  type AppointmentKind,
  type AppointmentStatus,
  type ExamResult,
} from "@/lib/appointments";
import { CATEGORY_LABELS, CATEGORY_SHORT_LABELS, type LicenseCategory } from "@/lib/categories";
import { COMPLIANCE_LABELS, type ComplianceStatus } from "@/lib/compliance";
import { EXAM_PHASE_STATUS_LABELS, type ExamPhaseStatus } from "@/lib/exams";
import { cn } from "@/lib/utils";

const base = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset";

// Status colours are reserved for state and always paired with an icon + label.
const STATUS_STYLES: Record<AppointmentStatus, { icon: LucideIcon; className: string }> = {
  planifie: { icon: Clock, className: "bg-white/[0.05] text-zinc-300 ring-white/10" },
  effectue: { icon: CircleCheck, className: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20" },
  absent: { icon: UserX, className: "bg-amber-400/10 text-amber-300 ring-amber-400/20" },
  annule: { icon: CircleX, className: "bg-red-400/10 text-red-300 ring-red-400/20" },
};

export function StatusBadge({ status, label }: { status: AppointmentStatus; label?: string }) {
  const { icon: Icon, className } = STATUS_STYLES[status];
  return (
    <span className={cn(base, className)}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      {label ?? STATUS_LABELS[status]}
    </span>
  );
}

const RESULT_STYLES: Record<ExamResult, { icon: LucideIcon; className: string }> = {
  reussi: { icon: BadgeCheck, className: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20" },
  echoue: { icon: BadgeX, className: "bg-red-400/10 text-red-300 ring-red-400/20" },
};

/** Result of an official exam (replaces the "Effectué" status badge). */
export function ExamResultBadge({ result }: { result: ExamResult }) {
  const { icon: Icon, className } = RESULT_STYLES[result];
  return (
    <span className={cn(base, className)}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      {EXAM_RESULT_LABELS[result]}
    </span>
  );
}

const PHASE_STATUS_STYLES: Record<ExamPhaseStatus, { icon: LucideIcon; className: string }> = {
  en_attente: { icon: CircleDashed, className: "bg-white/[0.04] text-zinc-400 ring-white/[0.08]" },
  programme: { icon: CalendarClock, className: "bg-brand/10 text-orange-300 ring-brand/25" },
  a_saisir: { icon: ClipboardPen, className: "bg-amber-400/10 text-amber-300 ring-amber-400/20" },
  reussi: RESULT_STYLES.reussi,
  echoue: RESULT_STYLES.echoue,
  absent: { icon: UserX, className: "bg-amber-400/10 text-amber-300 ring-amber-400/20" },
};

/**
 * Where a student stands for one phase's official exam. `phase` + `compact`
 * shows only the phase name; the status stays in colour, icon and for screen readers.
 */
export function ExamPhaseBadge({ status, phase, compact }: { status: ExamPhaseStatus; phase?: string; compact?: boolean }) {
  const { icon: Icon, className } = PHASE_STATUS_STYLES[status];
  const label = EXAM_PHASE_STATUS_LABELS[status];
  return (
    <span className={cn(base, className)}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      {phase && compact ? (
        <>
          {phase}
          <span className="sr-only"> : {label}</span>
        </>
      ) : (
        <>
          {phase && <span className="font-bold">{phase}</span>}
          {label}
        </>
      )}
    </span>
  );
}

const COMPLIANCE_STYLES: Record<ComplianceStatus, { icon: LucideIcon; className: string }> = {
  valide: { icon: ShieldCheck, className: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20" },
  a_renouveler: { icon: ShieldAlert, className: "bg-amber-400/10 text-amber-300 ring-amber-400/20" },
  expiree: { icon: ShieldX, className: "bg-red-400/10 text-red-300 ring-red-400/20" },
  non_renseignee: { icon: ShieldQuestion, className: "bg-white/[0.04] text-zinc-400 ring-white/[0.08]" },
};

/** State of a vehicle document (Visite Technique, Assurance). */
export function ComplianceBadge({ status }: { status: ComplianceStatus }) {
  const { icon: Icon, className } = COMPLIANCE_STYLES[status];
  return (
    <span className={cn(base, className)}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      {COMPLIANCE_LABELS[status]}
    </span>
  );
}

/** A cancelled payment, advance or settlement: kept on record, no longer counted. */
export function CancelledBadge({ label = STATUS_LABELS.annule }: { label?: string }) {
  const { icon: Icon, className } = STATUS_STYLES.annule;
  return (
    <span className={cn(base, className)}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      {label}
    </span>
  );
}

const KIND_ICONS: Record<AppointmentKind, LucideIcon> = {
  code: BookOpen,
  parc: SquareParking,
  conduite: Car,
  examen_code: FileBadge,
  examen_parc: SquareParking,
  examen_conduite: Award,
};

export function KindBadge({ kind, short = false }: { kind: AppointmentKind; short?: boolean }) {
  const Icon = KIND_ICONS[kind];
  return (
    <span className={cn(base, isExamKind(kind) ? "bg-brand/10 text-orange-300 ring-brand/25" : "bg-white/[0.04] text-zinc-300 ring-white/[0.08]")}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2} />
      {short ? KIND_LABELS[kind].replace(/^(Leçon de |Séance de )/, "").replace(/^./, (c) => c.toUpperCase()) : KIND_LABELS[kind]}
    </span>
  );
}

export const CATEGORY_ICONS: Record<LicenseCategory, LucideIcon> = {
  B: Car,
  BH: Accessibility,
  C: Truck,
  CE: Container,
  D: Bus,
};

/** Licence category; the short form keeps the full label for assistive tech and on hover. */
export function CategoryBadge({ category, short = false }: { category: LicenseCategory; short?: boolean }) {
  const Icon = CATEGORY_ICONS[category];
  return (
    <span className={cn(base, "bg-white/[0.04] text-zinc-300 ring-white/[0.08]")} title={short ? CATEGORY_LABELS[category] : undefined}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2} />
      {short ? (
        <>
          <span aria-hidden="true">{CATEGORY_SHORT_LABELS[category]}</span>
          <span className="sr-only">{CATEGORY_LABELS[category]}</span>
        </>
      ) : (
        CATEGORY_LABELS[category]
      )}
    </span>
  );
}

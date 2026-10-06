import { Award, BookOpen, Car, CircleCheck, CircleX, Clock, FileBadge, UserX, type LucideIcon } from "lucide-react";
import { KIND_LABELS, STATUS_LABELS, type AppointmentKind, type AppointmentStatus } from "@/lib/appointments";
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

const KIND_ICONS: Record<AppointmentKind, LucideIcon> = {
  conduite: Car,
  code: BookOpen,
  examen_code: FileBadge,
  examen_conduite: Award,
};

export function KindBadge({ kind, short = false }: { kind: AppointmentKind; short?: boolean }) {
  const Icon = KIND_ICONS[kind];
  const isExam = kind === "examen_code" || kind === "examen_conduite";
  return (
    <span className={cn(base, isExam ? "bg-brand/10 text-orange-300 ring-brand/25" : "bg-white/[0.04] text-zinc-300 ring-white/[0.08]")}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2} />
      {short ? KIND_LABELS[kind].replace(/^(Leçon de |Séance de )/, "").replace(/^./, (c) => c.toUpperCase()) : KIND_LABELS[kind]}
    </span>
  );
}

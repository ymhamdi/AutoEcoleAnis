"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { CarFront, CircleCheck, ClipboardCheck, Pencil, RefreshCw, ShieldCheck, type LucideIcon } from "lucide-react";
import { CATEGORY_ICONS, CategoryBadge, ComplianceBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { describeDaysLeft, getCompliance, type ComplianceStatus } from "@/lib/compliance";
import { formatShortDate } from "@/lib/dates";
import { CARBURANT_LABELS, formatConso, formatKm, type FuelSummary } from "@/lib/fuel";
import type { VehicleDTO } from "@/lib/types";
import { cn, formatMoney } from "@/lib/utils";
import { AssuranceForm, VisiteForm } from "./ComplianceForms";
import { FuelButton } from "./FuelModals";

type OpenModal = { type: "visite" | "assurance"; vehId: number };

type VehicleFleetProps = {
  vehicles: VehicleDTO[];
  /** Last reading and average consumption, by vehicle id. */
  fuel: Record<number, FuelSummary>;
  today: string;
};

/** Fleet cards (Visite Technique, Assurance, fuel) and the two renewal modals. Needs <FuelModals> around it. */
export function VehicleFleet({ vehicles, fuel, today }: VehicleFleetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [modal, setModal] = useState<OpenModal | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const vehicle = vehicles.find((v) => v.id === modal?.vehId);

  useEffect(() => {
    if (modal) dialogRef.current?.showModal();
  }, [modal]);

  const openVisiteModal = (vehId: number) => setModal({ type: "visite", vehId });
  const openAssuranceModal = (vehId: number) => setModal({ type: "assurance", vehId });
  const close = () => dialogRef.current?.close();
  const onSaved = (message: string) => {
    setSaved(message);
    close();
  };

  if (vehicles.length === 0) {
    return (
      <Card title="Flotte">
        <EmptyState icon={CarFront} title="Aucun véhicule" />
      </Card>
    );
  }

  return (
    <>
      <p role="status" className={cn("flex items-center gap-2 text-sm text-emerald-300", !saved && "sr-only")}>
        {saved && (
          <>
            <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
            {saved}
          </>
        )}
      </p>

      <div className="grid gap-5 xl:grid-cols-2 lg:gap-6">
        {vehicles.map((v, i) => (
          <VehicleCard
            key={v.id}
            vehicle={v}
            fuel={fuel[v.id]}
            today={today}
            index={i}
            onVisite={() => openVisiteModal(v.id)}
            onAssurance={() => openAssuranceModal(v.id)}
          />
        ))}
      </div>

      {/* Native modal: focus trap, Escape and focus return come with it. */}
      <dialog
        ref={dialogRef}
        aria-labelledby="vehicle-modal-title"
        onClose={() => setModal(null)}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-surface p-5 text-zinc-200 shadow-2xl backdrop:bg-black/70 sm:p-6"
      >
        {modal && vehicle && (
          <>
            <h2 id="vehicle-modal-title" className="text-lg font-extrabold text-white">
              {modal.type === "visite" ? "Visite technique" : "Assurance"}
            </h2>
            <p className="mb-5 mt-1 text-sm text-zinc-400">
              {vehicle.name} · {vehicle.plate}
            </p>
            {modal.type === "visite" ? (
              <VisiteForm vehicle={vehicle} onSaved={onSaved} onCancel={close} />
            ) : (
              <AssuranceForm vehicle={vehicle} onSaved={onSaved} onCancel={close} />
            )}
          </>
        )}
      </dialog>
    </>
  );
}

type VehicleCardProps = {
  vehicle: VehicleDTO;
  fuel?: FuelSummary;
  today: string;
  index: number;
  onVisite: () => void;
  onAssurance: () => void;
};

function VehicleCard({ vehicle: v, fuel, today, index, onVisite, onAssurance }: VehicleCardProps) {
  const Icon = CATEGORY_ICONS[v.category];
  const visite = getCompliance(v.prochaineVisite, today);
  const assurance = getCompliance(v.assurance?.dateExpiration ?? null, today);

  return (
    <Card title={v.name} index={index} watermark={<Icon strokeWidth={1.5} />}>
      <p className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-zinc-400">
        <span className="font-semibold text-zinc-200 tabular-nums">{v.plate}</span>
        <CategoryBadge category={v.category} />
        <Link
          href={`/vehicules/${v.id}`}
          className="inline-flex items-center gap-1.5 rounded-md font-semibold text-brand hover:text-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Pencil aria-hidden="true" className="size-3.5" />
          Modifier
          <span className="sr-only"> {v.name}</span>
        </Link>
      </p>

      <div className="grid flex-1 gap-3 sm:grid-cols-2">
        <DocumentPanel
          title="Visite Technique"
          icon={ClipboardCheck}
          status={visite.status}
          daysLeft={describeDaysLeft(visite)}
          rows={[
            ["Dernière", v.derniereVisite && formatShortDate(v.derniereVisite)],
            ["Prochaine", v.prochaineVisite && formatShortDate(v.prochaineVisite)],
          ]}
          action={visite.status === "non_renseignee" ? "Renseigner" : "Renouveler"}
          actionLabel={`la visite technique de ${v.name}`}
          onAction={onVisite}
        />
        <DocumentPanel
          title="Assurance"
          icon={ShieldCheck}
          status={assurance.status}
          daysLeft={describeDaysLeft(assurance)}
          rows={[
            ["Compagnie", v.assurance?.compagnie],
            ["N° de police", v.assurance?.numeroPolice],
            ["Début", v.assurance && formatShortDate(v.assurance.dateDebut)],
            ["Expiration", v.assurance && formatShortDate(v.assurance.dateExpiration)],
            ["Montant annuel", v.assurance && formatMoney(v.assurance.montantAnnuel)],
          ]}
          action={assurance.status === "non_renseignee" ? "Renseigner" : "Renouveler"}
          actionLabel={`l'assurance de ${v.name}`}
          onAction={onAssurance}
        />
      </div>

      <section
        aria-label="Kilométrage et carburant"
        className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
      >
        <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <FuelFact label="Carburant" value={CARBURANT_LABELS[v.carburant]} />
          <FuelFact label="Kilométrage" value={fuel?.km != null ? formatKm(fuel.km) : "—"} />
          <FuelFact label="Moyenne" value={fuel?.consoMoyenne != null ? formatConso(fuel.consoMoyenne) : "—"} />
        </dl>
        <FuelButton vehicle={v} />
      </section>
    </Card>
  );
}

function FuelFact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-zinc-400">{label}</dt>
      <dd className="font-semibold text-zinc-200 tabular-nums">{value}</dd>
    </div>
  );
}

type DocumentPanelProps = {
  title: string;
  icon: LucideIcon;
  status: ComplianceStatus;
  daysLeft: string | null;
  rows: [label: string, value: ReactNode][];
  action: string;
  actionLabel: string;
  onAction: () => void;
};

function DocumentPanel({ title, icon: Icon, status, daysLeft, rows, action, actionLabel, onAction }: DocumentPanelProps) {
  const recorded = rows.filter(([, value]) => value);

  return (
    <section aria-label={title} className="flex flex-col rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
        <Icon aria-hidden="true" className="size-4 text-brand" strokeWidth={2} />
        {title}
      </h3>
      <div>
        <ComplianceBadge status={status} />
      </div>
      {daysLeft && <p className="mt-2 text-sm font-semibold text-zinc-200 tabular-nums">{daysLeft}</p>}

      {recorded.length > 0 && (
        <dl className="mt-3 space-y-1.5 text-sm">
          {recorded.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-zinc-400">{label}</dt>
              <dd className="min-w-0 break-words text-right font-medium text-zinc-200 tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-auto pt-4">
        <button
          type="button"
          onClick={onAction}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-sm font-bold text-zinc-100 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.08] hover:text-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <RefreshCw aria-hidden="true" className="size-4" strokeWidth={2} />
          {action}
          <span className="sr-only"> {actionLabel}</span>
        </button>
      </div>
    </section>
  );
}

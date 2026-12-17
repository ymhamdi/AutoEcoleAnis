import type { Metadata } from "next";
import { Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { rowButton } from "@/components/ui/modal-form";
import { PageHeader } from "@/components/ui/PageHeader";
import { SavedNotice } from "@/components/ui/SavedNotice";
import { FuelLogList } from "@/components/vehicles/FuelLogList";
import { FuelButton, FuelModals } from "@/components/vehicles/FuelModals";
import { VehicleFleet } from "@/components/vehicles/VehicleFleet";
import { CATEGORY_LABELS } from "@/lib/categories";
import { toDateKey } from "@/lib/dates";
import { restoreVehicle } from "@/lib/server/actions/vehicles";
import { fuelCostThisYear, fuelSummaries, listFuelLogs } from "@/lib/server/queries/fuel";
import { listRemovedVehicles, listVehicles } from "@/lib/server/queries/vehicles";
import { requireRole } from "@/lib/server/session";
import { formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Véhicules — Auto École Anis" };

type VehiclesPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function VehiclesPage({ searchParams }: VehiclesPageProps) {
  await requireRole("secretariat", "direction");
  const { ok } = await searchParams;
  const today = toDateKey();
  const vehicles = listVehicles();
  const removed = listRemovedVehicles();
  const fuel = fuelSummaries();

  return (
    <FuelModals vehicles={vehicles.map((v) => ({ id: v.id, name: v.name, plate: v.plate, km: fuel[v.id]?.km ?? null }))} today={today}>
      <PageHeader
        eyebrow="Flotte"
        title="Véhicules"
        description="Visite technique, assurance, kilométrage et carburant de chaque véhicule."
        actions={
          <>
            <Button href="/vehicules/nouveau" variant="secondary">
              <Plus aria-hidden="true" className="size-4" />
              Ajouter un véhicule
            </Button>
            <FuelButton />
          </>
        }
      />
      <SavedNotice
        ok={ok}
        messages={{
          ajoute: "Véhicule ajouté. Renseignez sa visite technique et son assurance.",
          modifie: "Véhicule mis à jour.",
          retire: "Véhicule retiré de la flotte.",
          remis: "Véhicule remis en service.",
        }}
      />
      <VehicleFleet vehicles={vehicles} fuel={fuel} today={today} />
      <Card
        title="Journal de carburant"
        index={vehicles.length}
        action={<p className="text-sm text-zinc-400 tabular-nums">{formatMoney(fuelCostThisYear(today))} depuis janvier</p>}
      >
        <FuelLogList logs={listFuelLogs()} manage />
      </Card>
      {removed.length > 0 && (
        <Card title={`Véhicules retirés (${removed.length})`} index={vehicles.length + 1}>
          <ul className="divide-y divide-white/[0.06]">
            {removed.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{v.name}</p>
                  <p className="text-xs text-zinc-400 tabular-nums">
                    {v.plate} · {CATEGORY_LABELS[v.category]}
                  </p>
                </div>
                <form action={restoreVehicle}>
                  <input type="hidden" name="vehId" value={v.id} />
                  <button type="submit" className={rowButton}>
                    <RotateCcw aria-hidden="true" className="size-4" />
                    Remettre
                    <span className="sr-only"> {v.name} en service</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </FuelModals>
  );
}

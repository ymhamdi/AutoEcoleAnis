import type { Metadata } from "next";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FuelLogList } from "@/components/vehicles/FuelLogList";
import { FuelButton, FuelModals } from "@/components/vehicles/FuelModals";
import { VehicleFleet } from "@/components/vehicles/VehicleFleet";
import { toDateKey } from "@/lib/dates";
import { fuelCostThisYear, fuelSummaries, listFuelLogs } from "@/lib/server/queries/fuel";
import { listVehicles } from "@/lib/server/queries/vehicles";
import { requireRole } from "@/lib/server/session";
import { formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Véhicules — Auto École Anis" };

export default async function VehiclesPage() {
  await requireRole("secretariat", "direction");
  const today = toDateKey();
  const vehicles = listVehicles();
  const fuel = fuelSummaries();

  return (
    <FuelModals vehicles={vehicles.map((v) => ({ id: v.id, name: v.name, plate: v.plate, km: fuel[v.id]?.km ?? null }))} today={today}>
      <PageHeader
        eyebrow="Flotte"
        title="Véhicules"
        description="Visite technique, assurance, kilométrage et carburant de chaque véhicule."
        actions={<FuelButton />}
      />
      <VehicleFleet vehicles={vehicles} fuel={fuel} today={today} />
      <Card
        title="Journal de carburant"
        index={vehicles.length}
        action={<p className="text-sm text-zinc-400 tabular-nums">{formatMoney(fuelCostThisYear(today))} depuis janvier</p>}
      >
        <FuelLogList logs={listFuelLogs()} manage />
      </Card>
    </FuelModals>
  );
}

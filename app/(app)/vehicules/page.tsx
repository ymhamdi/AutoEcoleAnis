import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { VehicleFleet } from "@/components/vehicles/VehicleFleet";
import { toDateKey } from "@/lib/dates";
import { listVehicles } from "@/lib/server/queries/vehicles";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Véhicules — Auto École Anis" };

export default async function VehiclesPage() {
  await requireRole("secretariat", "direction");

  return (
    <>
      <PageHeader
        eyebrow="Flotte"
        title="Véhicules"
        description="Visite technique et assurance de chaque véhicule, avec les jours restants avant l'échéance."
      />
      <VehicleFleet vehicles={listVehicles()} today={toDateKey()} />
    </>
  );
}

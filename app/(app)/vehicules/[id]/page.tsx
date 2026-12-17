import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { RemovalCard } from "@/components/ui/RemovalCard";
import { VehicleForm } from "@/components/vehicles/VehicleForm";
import { describeSession } from "@/lib/appointments";
import { removeVehicle } from "@/lib/server/actions/vehicles";
import { listUpcoming } from "@/lib/server/queries/appointments";
import { getVehicle, vehicleHasSessions } from "@/lib/server/queries/vehicles";
import { requireRole } from "@/lib/server/session";
import { formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Modifier un véhicule — Auto École Anis" };

export default async function EditVehiclePage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("secretariat", "direction");
  const { id } = await params;
  const vehicle = /^\d+$/.test(id) ? getVehicle(Number(id)) : null;
  if (!vehicle) notFound();

  const insurance = vehicle.assurance?.montantAnnuel;
  return (
    <>
      <PageHeader eyebrow="Flotte" title="Modifier le véhicule" description={`${vehicle.name} · ${vehicle.plate}`} />
      <VehicleForm vehicle={vehicle} categoryLocked={vehicleHasSessions(vehicle.id)} />
      <RemovalCard
        title="Retirer de la flotte"
        explanation={`Pour un véhicule vendu ou hors service. Ses séances passées et son carburant restent enregistrés.${
          insurance ? ` Son assurance (${formatMoney(insurance)}) ne comptera plus dans les charges.` : ""
        } Vous pourrez le remettre en service.`}
        submitLabel="Retirer le véhicule"
        action={removeVehicle}
        field={{ name: "vehId", value: vehicle.id }}
        sessions={listUpcoming({ vehicleId: vehicle.id }).map((a) => ({ id: a.id, label: describeSession(a) }))}
        index={1}
      />
    </>
  );
}

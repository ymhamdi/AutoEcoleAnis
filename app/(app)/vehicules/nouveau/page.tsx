import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { VehicleForm } from "@/components/vehicles/VehicleForm";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Nouveau véhicule — Auto École Anis" };

export default async function NewVehiclePage() {
  await requireRole("secretariat", "direction");

  return (
    <>
      <PageHeader eyebrow="Flotte" title="Nouveau véhicule" description="La visite technique et l'assurance se renseignent ensuite sur sa fiche." />
      <VehicleForm />
    </>
  );
}

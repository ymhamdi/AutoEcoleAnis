import type { Metadata } from "next";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FuelLogList } from "@/components/vehicles/FuelLogList";
import { FuelButton, FuelModals } from "@/components/vehicles/FuelModals";
import { toDateKey } from "@/lib/dates";
import { fuelSummaries, listFuelLogs } from "@/lib/server/queries/fuel";
import { listVehicles } from "@/lib/server/queries/vehicles";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Carburant — Auto École Anis" };

/** Instructors record fill-ups and see their own; the office has the whole log in /vehicules. */
export default async function FuelPage() {
  const user = await requireRole("instructeur");
  const fuel = fuelSummaries();
  const vehicles = listVehicles().map((v) => ({ id: v.id, name: v.name, plate: v.plate, km: fuel[v.id]?.km ?? null }));

  return (
    <FuelModals vehicles={vehicles} today={toDateKey()}>
      <PageHeader
        eyebrow="Espace moniteur"
        title="Carburant"
        description="Les pleins que vous avez enregistrés. En cas d'erreur, demandez au secrétariat d'annuler le plein."
        actions={<FuelButton />}
      />
      <Card title="Mes pleins" index={0} className="max-w-3xl">
        <FuelLogList logs={listFuelLogs({ recordedBy: user.id })} />
      </Card>
    </FuelModals>
  );
}

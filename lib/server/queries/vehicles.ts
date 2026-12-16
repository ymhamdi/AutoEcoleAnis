import "server-only";
import type { LicenseCategory } from "@/lib/categories";
import { getCompliance, isExpiredOn } from "@/lib/compliance";
import { toDateKey } from "@/lib/dates";
import type { Carburant } from "@/lib/fuel";
import type { Assurance, VehicleDTO } from "@/lib/types";
import { db } from "../db";
import { fuelCostThisYear } from "./fuel";
import { grossPayThisYear } from "./payroll";

type VehicleRow = {
  id: number;
  name: string;
  plate: string;
  serie: string | null;
  category: LicenseCategory;
  carburant: Carburant;
  derniere_visite: string | null;
  prochaine_visite: string | null;
  assurance_compagnie: string | null;
  assurance_numero_police: string | null;
  assurance_date_debut: string | null;
  assurance_date_expiration: string | null;
  assurance_montant_annuel_millimes: number | null;
};

const SELECT = /* sql */ `
  SELECT id, name, plate, serie, category, carburant, derniere_visite, prochaine_visite, assurance_compagnie,
         assurance_numero_police, assurance_date_debut, assurance_date_expiration, assurance_montant_annuel_millimes
    FROM vehicles WHERE active = 1`;

function toAssurance(row: VehicleRow): Assurance | null {
  if (!row.assurance_date_expiration) return null;
  return {
    compagnie: row.assurance_compagnie ?? "",
    numeroPolice: row.assurance_numero_police ?? "",
    dateDebut: row.assurance_date_debut ?? "",
    dateExpiration: row.assurance_date_expiration,
    montantAnnuel: (row.assurance_montant_annuel_millimes ?? 0) / 1000,
  };
}

const toDTO = (row: VehicleRow): VehicleDTO => ({
  id: row.id,
  name: row.name,
  plate: row.plate,
  serie: row.serie,
  category: row.category,
  carburant: row.carburant,
  derniereVisite: row.derniere_visite,
  prochaineVisite: row.prochaine_visite,
  assurance: toAssurance(row),
});

export function listVehicles(): VehicleDTO[] {
  return (db().prepare(`${SELECT} ORDER BY category, serie, name`).all() as VehicleRow[]).map(toDTO);
}

export function getVehicle(vehicleId: number): VehicleDTO | null {
  const row = db().prepare(`${SELECT} AND id = ?`).get(vehicleId) as VehicleRow | undefined;
  return row ? toDTO(row) : null;
}

/** Documents (Visite Technique + Assurance) to renew within 30 days or already expired, across the fleet. */
export function countComplianceAlerts(today = toDateKey()) {
  let expired = 0;
  let toRenew = 0;
  for (const v of listVehicles()) {
    for (const expiration of [v.prochaineVisite, v.assurance?.dateExpiration ?? null]) {
      const { status } = getCompliance(expiration, today);
      if (status === "expiree") expired++;
      else if (status === "a_renouveler") toRenew++;
    }
  }
  return { expired, toRenew, count: expired + toRenew };
}

/** Documents that will have run out on the given day, with their expiry date. */
export function expiredDocumentsOn(vehicle: VehicleDTO, day: string) {
  return [
    { label: "Visite Technique", expiration: vehicle.prochaineVisite },
    { label: "Assurance", expiration: vehicle.assurance?.dateExpiration ?? null },
  ].filter((d): d is { label: string; expiration: string } => isExpiredOn(d.expiration, day));
}

/** Operating expenses, in DT: yearly insurance + gross pay earned and fuel bought since 1 January. */
export function finTotalCharges(): number {
  const { total } = db()
    .prepare("SELECT COALESCE(SUM(assurance_montant_annuel_millimes), 0) AS total FROM vehicles WHERE active = 1")
    .get() as { total: number };
  return total / 1000 + grossPayThisYear() + fuelCostThisYear();
}

// Fuel log: kilometres and consumption come from the fill-ups, nothing is stored twice.
import type { Ref } from "./types";

export const CARBURANT_LABELS = { essence: "Essence", gasoil: "Gasoil" } as const;
export type Carburant = keyof typeof CARBURANT_LABELS;

/** Beyond this distance between two fill-ups, the app asks to check the odometer reading. */
export const MAX_USUAL_DISTANCE_KM = 2000;

export type FuelLogDTO = {
  id: number;
  vehicle: Ref & { plate: string };
  date: string; // date key
  litres: number;
  montant: number; // DT
  km: number;
  /** L/100 km since the previous fill-up; null for the first one or without distance covered. */
  conso: number | null;
  recordedBy: string | null;
  cancelled: { at: string; by: string | null; reason: string } | null;
};

/** Where a vehicle stands after its last fill-up; null values until enough is recorded. */
export type FuelSummary = { km: number | null; consoMoyenne: number | null };

/** Litres / (new km - previous km) × 100. */
export function consommation(litres: number, distance: number | null): number | null {
  return distance !== null && distance > 0 ? (litres / distance) * 100 : null;
}

const number = (value: number, digits: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits }).format(value).replace(/\s/g, " ");

/** "48 250 km" */
export const formatKm = (km: number) => `${number(km, 0)} km`;
/** "28,5 L" */
export const formatLitres = (litres: number) => `${number(litres, 3)} L`;
/** "6,1 L/100 km" */
export const formatConso = (conso: number) => `${number(conso, 1)} L/100 km`;

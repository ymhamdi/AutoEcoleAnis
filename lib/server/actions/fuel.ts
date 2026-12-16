"use server";

import { revalidatePath } from "next/cache";
import { formatShortDate, isDateKey, toDateKey } from "@/lib/dates";
import { formatKm, MAX_USUAL_DISTANCE_KM } from "@/lib/fuel";
import { parseDinars } from "@/lib/utils";
import { db, nowIso, transaction } from "../db";
import { getVehicle } from "../queries/vehicles";
import { requireRole } from "../session";

export type FuelField = "vehId" | "date" | "litres" | "montant" | "km";

export type FuelFormState =
  | {
      ok?: boolean;
      error?: string;
      fieldErrors?: Partial<Record<FuelField, string>>;
      /** Nothing was saved: unlikely reading or entry already there. Resubmit with confirmKm = key to go ahead. */
      warning?: { key: string; title: string; details: string[] };
    }
  | undefined;

const text = (value: FormDataEntryValue | null) => String(value ?? "").trim();

type Reading = { id: number; km: number; filled_on: string };

/** Records a fill-up. Instructors can too: they are the ones at the pump. */
export async function saveFuelLog(_prev: FuelFormState, formData: FormData): Promise<FuelFormState> {
  const user = await requireRole("secretariat", "direction", "instructeur");

  const vehId = Number(formData.get("vehId"));
  const vehicle = Number.isInteger(vehId) && vehId > 0 ? getVehicle(vehId) : null;
  const date = text(formData.get("date"));
  const volume = parseDinars(text(formData.get("litres"))); // same format as amounts: litres → millilitres
  const amount = parseDinars(text(formData.get("montant")));
  const kmText = text(formData.get("km")).replace(/\s/g, "");
  const km = /^\d{1,7}$/.test(kmText) ? Number(kmText) : null;

  const fieldErrors: Partial<Record<FuelField, string>> = {};
  if (!vehicle) fieldErrors.vehId = "Choisissez un véhicule.";
  if (!isDateKey(date)) fieldErrors.date = "Date invalide.";
  else if (date > toDateKey()) fieldErrors.date = "Cette date est dans le futur.";
  else if (date < "2000-01-01") fieldErrors.date = "Vérifiez l'année.";
  if (!volume) fieldErrors.litres = "Litres, par exemple 28 ou 28,5.";
  else if (volume > 1_000_000) fieldErrors.litres = "Vérifiez le nombre de litres.";
  if (!amount) fieldErrors.montant = "Montant en DT, par exemple 70 ou 70,500.";
  if (!km) fieldErrors.km = "Kilométrage au compteur, par exemple 48250.";
  if (!vehicle || !volume || !amount || !km || Object.keys(fieldErrors).length > 0) {
    return { error: "Vérifiez les champs indiqués.", fieldErrors };
  }

  const conn = db();
  const outcome = transaction(conn, (): FuelFormState => {
    // Neighbours in time, not the last one entered: a receipt can be recorded days later.
    const reading = (where: string, order: string) =>
      conn
        .prepare(`SELECT id, km, filled_on FROM fuel_logs WHERE vehicle_id = ? AND cancelled_at IS NULL AND ${where} ORDER BY ${order} LIMIT 1`)
        .get(vehicle.id, date) as Reading | undefined;
    const previous = reading("filled_on <= ?", "filled_on DESC, id DESC");
    const next = reading("filled_on > ?", "filled_on, id");
    const on = (r: Reading) => `${formatKm(r.km)} le ${formatShortDate(r.filled_on)}`;

    const twice = conn
      .prepare("SELECT 1 FROM fuel_logs WHERE vehicle_id = ? AND filled_on = ? AND km = ? AND cancelled_at IS NULL")
      .get(vehicle.id, date, km);
    const details: string[] = [];
    if (twice) details.push(`${vehicle.name} : un plein à ${formatKm(km)} existe déjà le ${formatShortDate(date)}.`);
    else if (previous && km < previous.km) {
      details.push(`Saisi : ${formatKm(km)}`, `Relevé précédent : ${on(previous)}`, "La consommation ne sera pas calculée pour ce plein.");
    } else if (next && km > next.km) {
      details.push(`Saisi : ${formatKm(km)}`, `Relevé suivant : ${on(next)}`, "La consommation de ce relevé suivant ne sera plus calculée.");
    } else if (previous && km - previous.km > MAX_USUAL_DISTANCE_KM) {
      details.push(`Saisi : ${formatKm(km)}`, `Relevé précédent : ${on(previous)}`, `Distance : ${formatKm(km - previous.km)}`);
    }
    const key = [vehicle.id, date, km, previous?.id, next?.id].join("|");
    if (details.length > 0 && formData.get("confirmKm") !== key) {
      return { warning: { key, title: twice ? "Ce plein semble déjà enregistré." : "Vérifiez le kilométrage.", details } };
    }

    conn
      .prepare(
        `INSERT INTO fuel_logs (vehicle_id, filled_on, volume_ml, amount_millimes, km, recorded_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(vehicle.id, date, volume, amount, km, user.id, nowIso());
    return { ok: true };
  });

  if (outcome?.ok) revalidatePath("/", "layout");
  return outcome;
}

export type CancelFuelState = { ok?: boolean; error?: string } | undefined;

/** Cancels a fill-up recorded by mistake: it stays on record with its reason, but no longer counts. */
export async function cancelFuelLog(_prev: CancelFuelState, formData: FormData): Promise<CancelFuelState> {
  const user = await requireRole("secretariat", "direction");
  const id = Number(formData.get("id"));
  const reason = text(formData.get("reason"));
  if (!Number.isInteger(id) || id <= 0) return { error: "Plein introuvable." };
  if (!reason) return { error: "Indiquez le motif de l'annulation." };
  if (reason.length > 200) return { error: "Le motif est limité à 200 caractères." };

  const { changes } = db()
    .prepare("UPDATE fuel_logs SET cancelled_at = ?, cancelled_by = ?, cancel_reason = ? WHERE id = ? AND cancelled_at IS NULL")
    .run(nowIso(), user.id, reason, id);
  if (changes === 0) return { error: "Ce plein est introuvable ou déjà annulé." };

  revalidatePath("/", "layout");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { isDateKey, toDateKey } from "@/lib/dates";
import { db } from "../db";
import { getVehicle } from "../queries/vehicles";
import { requireRole } from "../session";

export type VisiteField = "derniereVisite" | "prochaineVisite";
export type AssuranceField = "compagnie" | "numeroPolice" | "dateDebut" | "dateExpiration" | "montantAnnuel";

type FormState<Field extends string> =
  | { ok?: boolean; error?: string; fieldErrors?: Partial<Record<Field, string>> }
  | undefined;
export type VisiteFormState = FormState<VisiteField>;
export type AssuranceFormState = FormState<AssuranceField>;

const text = (value: FormDataEntryValue | null) => String(value ?? "").trim();

function vehicleFrom(formData: FormData) {
  const id = Number(formData.get("vehId"));
  return Number.isInteger(id) && id > 0 ? getVehicle(id) : null;
}

/** Records a Visite Technique: when it was done and when the next one is due. */
export async function saveVisite(_prev: VisiteFormState, formData: FormData): Promise<VisiteFormState> {
  await requireRole("secretariat", "direction");
  const vehicle = vehicleFrom(formData);
  if (!vehicle) return { error: "Ce véhicule n'existe plus." };

  const derniereVisite = text(formData.get("derniereVisite"));
  const prochaineVisite = text(formData.get("prochaineVisite"));

  const fieldErrors: Partial<Record<VisiteField, string>> = {};
  if (!isDateKey(derniereVisite)) fieldErrors.derniereVisite = "Indiquez la date de la visite.";
  else if (derniereVisite > toDateKey()) fieldErrors.derniereVisite = "Cette date est dans le futur.";
  if (!isDateKey(prochaineVisite)) fieldErrors.prochaineVisite = "Indiquez la date de la prochaine visite.";
  else if (!fieldErrors.derniereVisite && prochaineVisite <= derniereVisite) {
    fieldErrors.prochaineVisite = "La prochaine visite doit être après la dernière.";
  }
  if (Object.keys(fieldErrors).length > 0) return { error: "Vérifiez les champs indiqués.", fieldErrors };

  db()
    .prepare("UPDATE vehicles SET derniere_visite = ?, prochaine_visite = ? WHERE id = ?")
    .run(derniereVisite, prochaineVisite, vehicle.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Records a vehicle's current insurance policy (first entry or renewal). */
export async function saveAssurance(_prev: AssuranceFormState, formData: FormData): Promise<AssuranceFormState> {
  await requireRole("secretariat", "direction");
  const vehicle = vehicleFrom(formData);
  if (!vehicle) return { error: "Ce véhicule n'existe plus." };

  const compagnie = text(formData.get("compagnie"));
  const numeroPolice = text(formData.get("numeroPolice"));
  const dateDebut = text(formData.get("dateDebut"));
  const dateExpiration = text(formData.get("dateExpiration"));
  // "1 250,500" and "1250.5" are both accepted, down to the millime.
  const montant = text(formData.get("montantAnnuel")).replace(/\s/g, "").replace(",", ".");

  const fieldErrors: Partial<Record<AssuranceField, string>> = {};
  if (!compagnie) fieldErrors.compagnie = "Indiquez la compagnie d'assurance.";
  else if (compagnie.length > 80) fieldErrors.compagnie = "80 caractères maximum.";
  if (!numeroPolice) fieldErrors.numeroPolice = "Indiquez le numéro de police.";
  else if (numeroPolice.length > 60) fieldErrors.numeroPolice = "60 caractères maximum.";
  if (!isDateKey(dateDebut)) fieldErrors.dateDebut = "Indiquez la date de début.";
  if (!isDateKey(dateExpiration)) fieldErrors.dateExpiration = "Indiquez la date d'expiration.";
  else if (!fieldErrors.dateDebut && dateExpiration <= dateDebut) {
    fieldErrors.dateExpiration = "L'expiration doit être après le début.";
  }
  if (!/^\d{1,6}(\.\d{1,3})?$/.test(montant)) fieldErrors.montantAnnuel = "Montant en DT, par exemple 950 ou 950,500.";
  if (Object.keys(fieldErrors).length > 0) return { error: "Vérifiez les champs indiqués.", fieldErrors };

  db()
    .prepare(
      `UPDATE vehicles
          SET assurance_compagnie = ?, assurance_numero_police = ?, assurance_date_debut = ?,
              assurance_date_expiration = ?, assurance_montant_annuel_millimes = ?
        WHERE id = ?`,
    )
    .run(compagnie, numeroPolice, dateDebut, dateExpiration, Math.round(Number(montant) * 1000), vehicle.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

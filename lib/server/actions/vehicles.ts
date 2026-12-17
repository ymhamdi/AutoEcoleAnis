"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isCategory } from "@/lib/categories";
import { isDateKey, toDateKey } from "@/lib/dates";
import { CARBURANT_LABELS } from "@/lib/fuel";
import { parseDinars } from "@/lib/utils";
import { parsePlate, TRANSMISSION_LABELS } from "@/lib/vehicles";
import { db } from "../db";
import { listUpcoming } from "../queries/appointments";
import { getVehicle, vehicleHasSessions } from "../queries/vehicles";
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

export type VehicleField = "name" | "plate" | "category" | "transmission" | "carburant";
export type VehicleFormState = FormState<VehicleField>;

/** Adds a vehicle to the fleet, or edits one (vehId). */
export async function saveVehicle(_prev: VehicleFormState, formData: FormData): Promise<VehicleFormState> {
  await requireRole("secretariat", "direction");
  const editing = formData.get("vehId") !== null;
  const vehicle = editing ? vehicleFrom(formData) : null;
  if (editing && !vehicle) return { error: "Ce véhicule n'existe plus." };

  const name = text(formData.get("name"));
  const { plate, serie } = parsePlate(text(formData.get("plate")));
  const transmission = text(formData.get("transmission"));
  const carburant = text(formData.get("carburant"));
  const locked = vehicle !== null && vehicleHasSessions(vehicle.id);
  // A locked category isn't sent by the form.
  const category = locked ? (formData.get("category") ?? vehicle.category) : formData.get("category");

  const fieldErrors: Partial<Record<VehicleField, string>> = {};
  if (!name) fieldErrors.name = "Indiquez la marque et le modèle.";
  else if (name.length > 60) fieldErrors.name = "60 caractères maximum.";
  if (!/\d/.test(plate) || plate.length > 20) fieldErrors.plate = "Immatriculation, par exemple 261 TU 4821.";
  else {
    const taken = db()
      .prepare("SELECT name, active FROM vehicles WHERE REPLACE(UPPER(plate), ' ', '') = REPLACE(?, ' ', '') AND id IS NOT ?")
      .get(plate, vehicle?.id ?? null) as { name: string; active: number } | undefined;
    if (taken) {
      fieldErrors.plate = taken.active
        ? `Cette immatriculation est déjà celle de : ${taken.name}.`
        : `Ce véhicule a été retiré (${taken.name}) : remettez-le en service depuis la page Véhicules.`;
    }
  }
  if (!isCategory(category)) fieldErrors.category = "Choisissez une catégorie.";
  else if (locked && category !== vehicle.category) {
    fieldErrors.category = "Ce véhicule a déjà des séances : changer sa catégorie modifierait la paie des moniteurs.";
  }
  if (!Object.hasOwn(TRANSMISSION_LABELS, transmission)) fieldErrors.transmission = "Choisissez une boîte de vitesses.";
  if (!Object.hasOwn(CARBURANT_LABELS, carburant)) fieldErrors.carburant = "Choisissez un carburant.";
  if (!isCategory(category) || Object.keys(fieldErrors).length > 0) return { error: "Vérifiez les champs indiqués.", fieldErrors };

  if (vehicle) {
    db()
      .prepare("UPDATE vehicles SET name = ?, plate = ?, serie = ?, category = ?, transmission = ?, carburant = ? WHERE id = ?")
      .run(name, plate, serie, category, transmission, carburant, vehicle.id);
  } else {
    db()
      .prepare("INSERT INTO vehicles (name, plate, serie, category, transmission, carburant) VALUES (?, ?, ?, ?, ?, ?)")
      .run(name, plate, serie, category, transmission, carburant);
  }
  revalidatePath("/", "layout");
  redirect(`/vehicules?ok=${vehicle ? "modifie" : "ajoute"}`);
}

export type RemoveVehicleState = { error?: string } | undefined;

/** Takes a vehicle out of the fleet. Its past sessions and fuel stay; its insurance leaves the Charges. */
export async function removeVehicle(_prev: RemoveVehicleState, formData: FormData): Promise<RemoveVehicleState> {
  await requireRole("secretariat", "direction");
  const vehicle = vehicleFrom(formData);
  if (!vehicle) return { error: "Ce véhicule n'existe plus." };
  if (listUpcoming({ vehicleId: vehicle.id }).length > 0) {
    revalidatePath("/", "layout");
    return { error: "Des séances à venir utilisent ce véhicule. Déplacez-les ou annulez-les d'abord." };
  }
  db().prepare("UPDATE vehicles SET active = 0 WHERE id = ?").run(vehicle.id);
  revalidatePath("/", "layout");
  redirect("/vehicules?ok=retire");
}

export async function restoreVehicle(formData: FormData) {
  await requireRole("secretariat", "direction");
  db().prepare("UPDATE vehicles SET active = 1 WHERE id = ?").run(Number(formData.get("vehId")) || 0);
  revalidatePath("/", "layout");
  redirect("/vehicules?ok=remis");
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
  const montantAnnuel = parseDinars(text(formData.get("montantAnnuel")));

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
  if (montantAnnuel === null) fieldErrors.montantAnnuel = "Montant en DT, par exemple 950 ou 950,500.";
  if (Object.keys(fieldErrors).length > 0) return { error: "Vérifiez les champs indiqués.", fieldErrors };

  db()
    .prepare(
      `UPDATE vehicles
          SET assurance_compagnie = ?, assurance_numero_police = ?, assurance_date_debut = ?,
              assurance_date_expiration = ?, assurance_montant_annuel_millimes = ?
        WHERE id = ?`,
    )
    .run(compagnie, numeroPolice, dateDebut, dateExpiration, montantAnnuel, vehicle.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

"use client";

import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { controlClasses, Field, fieldAria, Select } from "@/components/ui/form";
import { FormError, primaryButton, secondaryButton } from "@/components/ui/modal-form";
import { CATEGORY_LABELS, LICENSE_CATEGORIES } from "@/lib/categories";
import { CARBURANT_LABELS } from "@/lib/fuel";
import { saveVehicle, type VehicleField, type VehicleFormState } from "@/lib/server/actions/vehicles";
import type { VehicleDTO } from "@/lib/types";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";
import { TRANSMISSION_LABELS } from "@/lib/vehicles";

const CATEGORY_HINT = "Ce véhicule est proposé aux étudiants de cette catégorie seulement.";
const LOCKED_HINT = "Ce véhicule a déjà des séances : sa catégorie ne change plus, car elle fixe le tarif des moniteurs.";

/** `vehicle`: the one being edited, none for a new one. `categoryLocked`: it has sessions already. */
export function VehicleForm({ vehicle, categoryLocked }: { vehicle?: VehicleDTO; categoryLocked?: boolean }) {
  const [state, onSubmit, pending] = useFormAction<VehicleFormState>(saveVehicle, undefined);
  const errors = state?.fieldErrors ?? {};

  const select = (name: VehicleField, label: string, options: Record<string, string>, value?: string, hint?: string, disabled?: boolean) => (
    <Field id={name} label={label} error={errors[name]} hint={hint} className={cn(hint && "sm:col-span-2")}>
      <Select name={name} defaultValue={value ?? ""} disabled={disabled} required {...fieldAria(name, errors[name], hint)}>
        <option value="" disabled>
          Choisir…
        </option>
        {Object.entries(options).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </Select>
    </Field>
  );

  return (
    <Card title="Informations" index={0} className="max-w-3xl">
      <form method="post" onSubmit={onSubmit} noValidate className="space-y-6">
        <FormError message={state?.error} />
        {vehicle && <input type="hidden" name="vehId" value={vehicle.id} />}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="name" label="Marque et modèle" error={errors.name}>
            <input
              name="name"
              defaultValue={vehicle?.name}
              maxLength={60}
              autoComplete="off"
              required
              className={controlClasses}
              {...fieldAria("name", errors.name)}
            />
          </Field>
          <Field id="plate" label="Immatriculation" error={errors.plate}>
            <input
              name="plate"
              defaultValue={vehicle?.plate}
              maxLength={20}
              autoComplete="off"
              placeholder="261 TU 4821"
              required
              className={cn(controlClasses, "tabular-nums")}
              {...fieldAria("plate", errors.plate)}
            />
          </Field>
          {select(
            "category",
            "Catégorie",
            Object.fromEntries(LICENSE_CATEGORIES.map((c) => [c, CATEGORY_LABELS[c]])),
            vehicle?.category,
            categoryLocked ? LOCKED_HINT : CATEGORY_HINT,
            categoryLocked,
          )}
          {select("transmission", "Boîte de vitesses", TRANSMISSION_LABELS, vehicle?.transmission)}
          {select("carburant", "Carburant", CARBURANT_LABELS, vehicle?.carburant)}
        </div>
        <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:justify-end">
          <Link href="/vehicules" className={secondaryButton}>
            Annuler
          </Link>
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
            {vehicle ? "Enregistrer" : "Ajouter le véhicule"}
          </button>
        </div>
      </form>
    </Card>
  );
}

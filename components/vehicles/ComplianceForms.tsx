"use client";

import { useEffect } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { controlClasses, Field, fieldAria } from "@/components/ui/form";
import { saveAssurance, saveVisite, type AssuranceFormState, type VisiteFormState } from "@/lib/server/actions/vehicles";
import type { VehicleDTO } from "@/lib/types";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";

// Both forms open with the values on record (empty when nothing is recorded),
// so they serve to renew a document as well as to correct a typo.

type ComplianceFormProps = {
  vehicle: VehicleDTO;
  onSaved: (message: string) => void;
  onCancel: () => void;
};

export function VisiteForm({ vehicle, onSaved, onCancel }: ComplianceFormProps) {
  const [state, onSubmit, pending] = useFormAction<VisiteFormState>(saveVisite, undefined);
  const errors = state?.fieldErrors ?? {};

  useEffect(() => {
    if (state?.ok) onSaved(`Visite technique enregistrée : ${vehicle.name}.`);
    // Only a new action result may close the modal.
  }, [state]);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <input type="hidden" name="vehId" value={vehicle.id} />
      <FormError message={state?.error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="derniereVisite" label="Dernière visite" error={errors.derniereVisite}>
          <input
            type="date"
            name="derniereVisite"
            defaultValue={vehicle.derniereVisite ?? ""}
            required
            className={controlClasses}
            {...fieldAria("derniereVisite", errors.derniereVisite)}
          />
        </Field>
        <Field id="prochaineVisite" label="Prochaine visite" error={errors.prochaineVisite}>
          <input
            type="date"
            name="prochaineVisite"
            defaultValue={vehicle.prochaineVisite ?? ""}
            required
            className={controlClasses}
            {...fieldAria("prochaineVisite", errors.prochaineVisite)}
          />
        </Field>
      </div>
      <FormButtons pending={pending} onCancel={onCancel} />
    </form>
  );
}

export function AssuranceForm({ vehicle, onSaved, onCancel }: ComplianceFormProps) {
  const [state, onSubmit, pending] = useFormAction<AssuranceFormState>(saveAssurance, undefined);
  const errors = state?.fieldErrors ?? {};
  const a = vehicle.assurance;

  useEffect(() => {
    if (state?.ok) onSaved(`Assurance enregistrée : ${vehicle.name}.`);
    // Only a new action result may close the modal.
  }, [state]);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <input type="hidden" name="vehId" value={vehicle.id} />
      <FormError message={state?.error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="compagnie" label="Compagnie" error={errors.compagnie}>
          <input
            type="text"
            name="compagnie"
            maxLength={80}
            defaultValue={a?.compagnie}
            required
            className={controlClasses}
            {...fieldAria("compagnie", errors.compagnie)}
          />
        </Field>
        <Field id="numeroPolice" label="N° de police" error={errors.numeroPolice}>
          <input
            type="text"
            name="numeroPolice"
            maxLength={60}
            defaultValue={a?.numeroPolice}
            required
            className={controlClasses}
            {...fieldAria("numeroPolice", errors.numeroPolice)}
          />
        </Field>
        <Field id="dateDebut" label="Date de début" error={errors.dateDebut}>
          <input
            type="date"
            name="dateDebut"
            defaultValue={a?.dateDebut}
            required
            className={controlClasses}
            {...fieldAria("dateDebut", errors.dateDebut)}
          />
        </Field>
        <Field id="dateExpiration" label="Date d'expiration" error={errors.dateExpiration}>
          <input
            type="date"
            name="dateExpiration"
            defaultValue={a?.dateExpiration}
            required
            className={controlClasses}
            {...fieldAria("dateExpiration", errors.dateExpiration)}
          />
        </Field>
        <Field id="montantAnnuel" label="Montant annuel (DT)" error={errors.montantAnnuel}>
          <input
            type="text"
            inputMode="decimal"
            name="montantAnnuel"
            defaultValue={a ? String(a.montantAnnuel).replace(".", ",") : undefined}
            required
            className={cn(controlClasses, "tabular-nums")}
            {...fieldAria("montantAnnuel", errors.montantAnnuel)}
          />
        </Field>
      </div>
      <FormButtons pending={pending} onCancel={onCancel} />
    </form>
  );
}

function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200">
      <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-red-300" />
      {message}
    </p>
  );
}

function FormButtons({ pending, onCancel }: { pending: boolean; onCancel: () => void }) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-5 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex h-11 items-center justify-center rounded-xl border border-white/10 px-5 text-sm font-semibold text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        Annuler
      </button>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-bold text-white transition-all duration-200 hover:bg-brand-hover active:scale-[0.98] active:bg-brand-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-60"
      >
        {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
        Enregistrer
      </button>
    </div>
  );
}

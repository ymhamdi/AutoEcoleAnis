"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Ban, CircleCheck, Fuel, LoaderCircle } from "lucide-react";
import { controlClasses, Field, fieldAria, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { FormError, iconButton, primaryButton, ReasonForm, rowButton, secondaryButton } from "@/components/ui/modal-form";
import { WarningDialog } from "@/components/ui/WarningDialog";
import { formatShortDate } from "@/lib/dates";
import { formatKm, type FuelLogDTO } from "@/lib/fuel";
import { cancelFuelLog, saveFuelLog, type FuelFormState } from "@/lib/server/actions/fuel";
import { useFormAction } from "@/lib/use-form-action";
import { cn, formatMoney } from "@/lib/utils";

/** `km`: last reading, shown as a reminder in the form. */
export type FuelVehicle = { id: number; name: string; plate: string; km: number | null };

type OpenModal = { type: "fuel"; vehicleId: number | null } | { type: "cancel"; log: FuelLogDTO };

const FuelModalsContext = createContext<((modal: OpenModal) => void) | null>(null);

function useOpenModal() {
  const open = useContext(FuelModalsContext);
  if (!open) throw new Error("Fuel buttons must be rendered inside <FuelModals>.");
  return open;
}

/** Holds the fill-up and cancellation modals for the buttons rendered inside it. `today`: date key. */
export function FuelModals({ vehicles, today, children }: { vehicles: FuelVehicle[]; today: string; children: ReactNode }) {
  const [modal, setModal] = useState<OpenModal | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const close = () => setModal(null);

  return (
    <FuelModalsContext value={setModal}>
      <p role="status" className={cn("flex items-center gap-2 text-sm text-emerald-300", !notice && "sr-only")}>
        {notice && (
          <>
            <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
            {notice}
          </>
        )}
      </p>

      {children}

      {modal?.type === "fuel" && (
        <Modal id="fuelModal" title="Ajouter un plein" onClose={close}>
          {(closeModal) => (
            <FuelForm
              vehicles={vehicles}
              vehicleId={modal.vehicleId}
              today={today}
              onCancel={closeModal}
              onSaved={(name) => {
                setNotice(`Plein enregistré : ${name}.`);
                closeModal();
              }}
            />
          )}
        </Modal>
      )}

      {modal?.type === "cancel" && (
        <Modal
          id="cancelFuelModal"
          title="Annuler ce plein ?"
          subtitle={`${modal.log.vehicle.name} · ${formatShortDate(modal.log.date)} · ${formatMoney(modal.log.montant)}`}
          onClose={close}
        >
          {(closeModal) => (
            <ReasonForm
              action={cancelFuelLog}
              id={modal.log.id}
              hint="Le plein reste visible avec ce motif, mais ne compte plus dans les charges ni la consommation."
              placeholder="Erreur de kilométrage, saisi deux fois…"
              keepLabel="Garder le plein"
              submitLabel="Annuler le plein"
              onCancel={closeModal}
              onSaved={() => {
                setNotice(`Plein annulé : ${modal.log.vehicle.name}, ${formatMoney(modal.log.montant)}.`);
                closeModal();
              }}
            />
          )}
        </Modal>
      )}
    </FuelModalsContext>
  );
}

type FuelFormProps = {
  vehicles: FuelVehicle[];
  vehicleId: number | null;
  today: string;
  onSaved: (vehicleName: string) => void;
  onCancel: () => void;
};

const LITRES_HINT = "Faites le plein complet : la consommation sera juste.";

function FuelForm({ vehicles, vehicleId, today, onSaved, onCancel }: FuelFormProps) {
  const [state, onSubmit, pending] = useFormAction<FuelFormState>(saveFuelLog, undefined);
  const [selected, setSelected] = useState(vehicleId ? String(vehicleId) : "");
  const errors = state?.fieldErrors ?? {};
  const vehicle = vehicles.find((v) => String(v.id) === selected);
  const kmHint = vehicle && (vehicle.km === null ? "Premier relevé de ce véhicule." : `Dernier relevé : ${formatKm(vehicle.km)}`);

  useEffect(() => {
    if (state?.ok) onSaved(vehicle?.name ?? "");
    // Only a new action result may close the modal.
  }, [state]);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FormError message={state?.error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="vehId" label="Véhicule" error={errors.vehId} className="sm:col-span-2">
          <Select name="vehId" value={selected} onChange={(e) => setSelected(e.target.value)} required {...fieldAria("vehId", errors.vehId)}>
            <option value="" disabled>
              Choisir un véhicule…
            </option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} · {v.plate}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="km" label="Kilométrage au compteur" error={errors.km} hint={kmHint}>
          <input
            type="text"
            inputMode="numeric"
            name="km"
            maxLength={9}
            autoComplete="off"
            required
            className={cn(controlClasses, "tabular-nums")}
            {...fieldAria("km", errors.km, kmHint)}
          />
        </Field>
        <Field id="date" label="Date" error={errors.date}>
          <input
            type="date"
            name="date"
            max={today}
            defaultValue={today}
            required
            className={controlClasses}
            {...fieldAria("date", errors.date)}
          />
        </Field>
        <Field id="litres" label="Litres" error={errors.litres} hint={LITRES_HINT}>
          <input
            type="text"
            inputMode="decimal"
            name="litres"
            autoComplete="off"
            required
            className={cn(controlClasses, "tabular-nums")}
            {...fieldAria("litres", errors.litres, LITRES_HINT)}
          />
        </Field>
        <Field id="montant" label="Montant (DT)" error={errors.montant}>
          <input
            type="text"
            inputMode="decimal"
            name="montant"
            autoComplete="off"
            required
            className={cn(controlClasses, "tabular-nums")}
            {...fieldAria("montant", errors.montant)}
          />
        </Field>
      </div>
      <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Annuler
        </button>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          Enregistrer
        </button>
      </div>
      <WarningDialog id="fuelCheck" state={state} confirmName="confirmKm" pending={pending} />
    </form>
  );
}

// --- Buttons ---------------------------------------------------------------------

/** Opens the fill-up form, for one vehicle or with the vehicle left to choose. */
export function FuelButton({ vehicle }: { vehicle?: { id: number; name: string } }) {
  const open = useOpenModal();
  return (
    <button
      type="button"
      onClick={() => open({ type: "fuel", vehicleId: vehicle?.id ?? null })}
      className={vehicle ? rowButton : primaryButton}
    >
      <Fuel aria-hidden="true" className="size-4" />
      Ajouter un plein
      {vehicle && <span className="sr-only"> pour {vehicle.name}</span>}
    </button>
  );
}

export function CancelFuelButton({ log }: { log: FuelLogDTO }) {
  const open = useOpenModal();
  return (
    <button
      type="button"
      onClick={() => open({ type: "cancel", log })}
      aria-label={`Annuler le plein : ${log.vehicle.name}, ${formatShortDate(log.date)}, ${formatMoney(log.montant)}`}
      title="Annuler le plein"
      className={cn(iconButton, "hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-300")}
    >
      <Ban aria-hidden="true" className="size-4" />
    </button>
  );
}

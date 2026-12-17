"use client";

import Link from "next/link";
import { CircleAlert, LoaderCircle, Save } from "lucide-react";
import { controlClasses, Field, fieldAria, Select } from "@/components/ui/form";
import { CATEGORY_LABELS, LICENSE_CATEGORIES, type LicenseCategory } from "@/lib/categories";
import { updateStudentDossier, type StudentField, type StudentFormState } from "@/lib/server/actions/students";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";

export type StudentIdentityValues = {
  firstName: string;
  lastName: string;
  phone: string;
  cin: string;
  category: LicenseCategory;
  hoursRequired: number;
};

type StudentDossierFormProps = {
  initial: StudentIdentityValues & { id: number };
  cancelHref: string;
};

export function StudentDossierForm({ initial, cancelHref }: StudentDossierFormProps) {
  const [state, onSubmit, pending] = useFormAction<StudentFormState>(updateStudentDossier, undefined);
  const errors = state?.fieldErrors ?? {};

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-6">
      <input type="hidden" name="id" value={initial.id} />

      {state?.error && (
        <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200">
          <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-red-300" />
          {state.error}
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <IdentityFields initial={initial} errors={errors} />
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:justify-end">
        <Link
          href={cancelHref}
          className="inline-flex h-11 items-center justify-center rounded-xl border border-white/10 px-5 text-sm font-semibold text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Annuler
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgb(255_91_0/0.7)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-hover active:translate-y-0 active:scale-[0.98] active:bg-brand-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-60"
        >
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
          Enregistrer
        </button>
      </div>
    </form>
  );
}

const HOURS_HINT = "Parc et conduite, hors examens.";

type IdentityFieldsProps = { initial?: StudentIdentityValues; errors: Partial<Record<StudentField, string>> };

/** Name, CIN, phone, category and required hours, for the new student and edit forms. */
export function IdentityFields({ initial, errors }: IdentityFieldsProps) {
  return (
    <>
      <Field id="firstName" label="Prénom" error={errors.firstName}>
        <input
          name="firstName"
          defaultValue={initial?.firstName}
          required
          maxLength={60}
          autoComplete="off"
          className={controlClasses}
          {...fieldAria("firstName", errors.firstName)}
        />
      </Field>
      <Field id="lastName" label="Nom" error={errors.lastName}>
        <input
          name="lastName"
          defaultValue={initial?.lastName}
          maxLength={60}
          autoComplete="off"
          className={controlClasses}
          {...fieldAria("lastName", errors.lastName)}
        />
      </Field>

      <Field id="cin" label="N° CIN" optional error={errors.cin} hint="8 chiffres">
        <input
          name="cin"
          defaultValue={initial?.cin}
          inputMode="numeric"
          maxLength={10}
          autoComplete="off"
          placeholder="09845123"
          className={cn(controlClasses, "tabular-nums")}
          {...fieldAria("cin", errors.cin, "8 chiffres")}
        />
      </Field>
      <Field id="phone" label="Téléphone" optional error={errors.phone}>
        <input
          name="phone"
          type="tel"
          defaultValue={initial?.phone}
          inputMode="tel"
          maxLength={14}
          autoComplete="off"
          placeholder="98 412 309"
          className={cn(controlClasses, "tabular-nums")}
          {...fieldAria("phone", errors.phone)}
        />
      </Field>

      <Field
        id="category"
        label="Catégorie de permis"
        error={errors.category}
        hint="Détermine les véhicules proposés pour le parc et la conduite."
      >
        <Select
          name="category"
          defaultValue={initial?.category ?? "B"}
          {...fieldAria("category", errors.category, "Détermine les véhicules proposés pour le parc et la conduite.")}
        >
          {LICENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="hoursRequired" label="Heures pratiques prévues" error={errors.hoursRequired} hint={HOURS_HINT}>
        <input
          name="hoursRequired"
          defaultValue={initial?.hoursRequired ?? 20}
          inputMode="numeric"
          maxLength={3}
          autoComplete="off"
          required
          className={cn(controlClasses, "tabular-nums")}
          {...fieldAria("hoursRequired", errors.hoursRequired, HOURS_HINT)}
        />
      </Field>
    </>
  );
}

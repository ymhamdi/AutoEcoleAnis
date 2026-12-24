"use client";

import Link from "next/link";
import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { NewLogin } from "@/components/students/NewLogin";
import { Card } from "@/components/ui/Card";
import { controlClasses, Field, fieldAria, Select } from "@/components/ui/form";
import { FormError, primaryButton, secondaryButton } from "@/components/ui/modal-form";
import { CATEGORY_LABELS, LICENSE_CATEGORIES, type LicenseCategory } from "@/lib/categories";
import { espaceForRole, loginHref } from "@/lib/espaces";
import { ROLE_LABELS, type StaffRole } from "@/lib/roles";
import { createStaff, updateStaff, type StaffFormState, type StaffLogin } from "@/lib/server/actions/team";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";

const TEAM = "/moniteurs/equipe";

type StaffFormProps = {
  /** The account being edited, none for a new one. */
  staff?: {
    id: number;
    role: StaffRole;
    firstName: string;
    lastName: string;
    phone: string | null;
    email: string;
    categories: LicenseCategory[];
  };
  /** Roles the signed-in user may create. */
  roles?: readonly StaffRole[];
};

export function StaffForm({ staff, roles = [] }: StaffFormProps) {
  const [state, onSubmit, pending] = useFormAction<StaffFormState>(staff ? updateStaff : createStaff, undefined);
  const errors = state?.fieldErrors ?? {};
  const emailHint = staff ? "Sert à se connecter." : "Sert à se connecter. Un mot de passe est créé et affiché une seule fois.";
  const [role, setRole] = useState<string>(staff?.role ?? (roles.length === 1 ? roles[0]! : ""));

  if (state?.created) return <StaffNewLogin login={state.created} message={`Compte créé : ${state.created.name}.`} />;

  return (
    <Card title="Informations" index={0} className="max-w-3xl">
      <form method="post" onSubmit={onSubmit} noValidate className="space-y-6">
        <FormError message={state?.error} />
        {staff && <input type="hidden" name="id" value={staff.id} />}
        {roles.length === 1 && <input type="hidden" name="role" value={roles[0]} />}
        <div className="grid gap-5 sm:grid-cols-2">
          {roles.length > 1 && (
            <Field id="role" label="Fonction" error={errors.role} className="sm:col-span-2">
              <Select name="role" value={role} onChange={(e) => setRole(e.target.value)} required {...fieldAria("role", errors.role)}>
                <option value="" disabled>
                  Choisir…
                </option>
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field id="firstName" label="Prénom" error={errors.firstName}>
            <input
              name="firstName"
              defaultValue={staff?.firstName}
              maxLength={60}
              autoComplete="off"
              required
              className={controlClasses}
              {...fieldAria("firstName", errors.firstName)}
            />
          </Field>
          <Field id="lastName" label="Nom" error={errors.lastName}>
            <input
              name="lastName"
              defaultValue={staff?.lastName}
              maxLength={60}
              autoComplete="off"
              className={controlClasses}
              {...fieldAria("lastName", errors.lastName)}
            />
          </Field>
          <Field id="phone" label="Téléphone" optional error={errors.phone}>
            <input
              name="phone"
              type="tel"
              defaultValue={staff?.phone ?? ""}
              maxLength={14}
              autoComplete="off"
              placeholder="98 412 309"
              className={cn(controlClasses, "tabular-nums")}
              {...fieldAria("phone", errors.phone)}
            />
          </Field>
          <Field id="email" label="E-mail" error={errors.email} hint={emailHint}>
            <input
              type="email"
              name="email"
              defaultValue={staff?.email}
              maxLength={120}
              autoComplete="off"
              required
              className={controlClasses}
              {...fieldAria("email", errors.email, emailHint)}
            />
          </Field>
          {role === "instructeur" && <CategoryChoice checked={staff?.categories ?? []} error={errors.categories} />}
        </div>
        <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:justify-end">
          <Link href={TEAM} className={secondaryButton}>
            Annuler
          </Link>
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
            {staff ? "Enregistrer" : "Créer le compte"}
          </button>
        </div>
      </form>
    </Card>
  );
}

const CATEGORY_HINT = "Il ne pourra être mis que sur les leçons et examens de ces catégories. Les cours de Code restent ouverts à tous.";

/** The licence categories an instructor teaches. */
function CategoryChoice({ checked, error }: { checked: LicenseCategory[]; error?: string }) {
  return (
    <fieldset className="sm:col-span-2" aria-describedby={error ? "categories-error" : "categories-hint"}>
      <legend className="mb-2 text-sm font-semibold text-zinc-200">Catégories enseignées</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {LICENSE_CATEGORIES.map((c) => (
          <label
            key={c}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-zinc-200 transition-colors hover:border-white/20 has-[:checked]:border-brand/60 has-[:checked]:bg-brand/[0.08] has-[:checked]:text-white"
          >
            <input
              type="checkbox"
              id={`categories-${c}`}
              name="categories"
              value={c}
              defaultChecked={checked.includes(c)}
              aria-invalid={error ? true : undefined}
              className="size-5 shrink-0 cursor-pointer accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            />
            {CATEGORY_LABELS[c]}
          </label>
        ))}
      </div>
      {error ? (
        <p id="categories-error" className="mt-1.5 text-sm text-red-300">
          {error}
        </p>
      ) : (
        <p id="categories-hint" className="mt-1.5 text-xs text-zinc-400">
          {CATEGORY_HINT}
        </p>
      )}
    </fieldset>
  );
}

/** A staff password just generated, shown once. */
export function StaffNewLogin({ login, message }: { login: StaffLogin; message: string }) {
  return (
    <NewLogin
      title="Accès à remettre"
      message={message}
      email={login.email}
      password={login.password}
      loginPath={loginHref(espaceForRole(login.role))}
      next={{ href: TEAM, label: "Retour à l'équipe" }}
    />
  );
}

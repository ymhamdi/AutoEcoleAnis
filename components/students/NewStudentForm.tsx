"use client";

import Link from "next/link";
import { LoaderCircle, UserPlus } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { controlClasses, Field, fieldAria } from "@/components/ui/form";
import { FormError, primaryButton, secondaryButton } from "@/components/ui/modal-form";
import { createStudent, type NewStudentState } from "@/lib/server/actions/students";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";
import { StudentNewLogin } from "./NewLogin";
import { IdentityFields } from "./StudentDossierForm";

const EMAIL_HINT = "Avec un e-mail, l'étudiant reçoit un mot de passe pour suivre ses séances et son solde. Sans e-mail, pas d'accès en ligne.";

/** `today`: date key, default and latest registration date. */
export function NewStudentForm({ today }: { today: string }) {
  const [state, onSubmit, pending] = useFormAction<NewStudentState>(createStudent, undefined);
  const errors = state?.fieldErrors ?? {};

  if (state?.created) {
    const { id, name, email, password } = state.created;
    return <StudentNewLogin message={`Étudiant enregistré : ${name}.`} studentId={id} email={email} password={password} />;
  }

  return (
    <Card title="Inscription" index={0} className="max-w-3xl">
      <form method="post" onSubmit={onSubmit} noValidate className="space-y-6">
        <FormError message={state?.error} />

        <div className="grid gap-5 sm:grid-cols-2">
          <IdentityFields errors={errors} />

          <Field id="forfait" label="Forfait (DT)" error={errors.forfait} hint="Prix total convenu avec l'étudiant.">
            <input
              type="text"
              inputMode="decimal"
              name="forfait"
              autoComplete="off"
              required
              className={cn(controlClasses, "tabular-nums")}
              {...fieldAria("forfait", errors.forfait, "Prix total convenu avec l'étudiant.")}
            />
          </Field>
          <Field id="registeredAt" label="Date d'inscription" error={errors.registeredAt}>
            <input
              type="date"
              name="registeredAt"
              max={today}
              defaultValue={today}
              required
              className={controlClasses}
              {...fieldAria("registeredAt", errors.registeredAt)}
            />
          </Field>

          <Field id="email" label="E-mail" optional error={errors.email} hint={EMAIL_HINT} className="sm:col-span-2">
            <input
              type="email"
              name="email"
              maxLength={120}
              autoComplete="off"
              className={controlClasses}
              {...fieldAria("email", errors.email, EMAIL_HINT)}
            />
          </Field>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:justify-end">
          <Link href="/etudiants" className={secondaryButton}>
            Annuler
          </Link>
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <UserPlus aria-hidden="true" className="size-4" />}
            Inscrire l&apos;étudiant
          </button>
        </div>
      </form>
    </Card>
  );
}

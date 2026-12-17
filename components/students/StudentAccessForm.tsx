"use client";

import Link from "next/link";
import { KeyRound, LoaderCircle } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { controlClasses, Field, fieldAria } from "@/components/ui/form";
import { FormError, primaryButton, secondaryButton } from "@/components/ui/modal-form";
import { saveStudentAccess, type StudentAccessState } from "@/lib/server/actions/students";
import { useFormAction } from "@/lib/use-form-action";
import { StudentNewLogin } from "./NewLogin";

/** `email`: null when the student has no login yet. */
export function StudentAccessForm({ id, name, email }: { id: number; name: string; email: string | null }) {
  const [state, onSubmit, pending] = useFormAction<StudentAccessState>(saveStudentAccess, undefined);
  const hint = "Un mot de passe est créé et affiché une seule fois.";

  if (state?.created) {
    return <StudentNewLogin message={`Nouvel accès créé : ${name}.`} studentId={id} email={state.created.email} password={state.created.password} />;
  }

  return (
    <Card title={email ? "Nouveau mot de passe" : "Créer un accès"} index={0} className="max-w-3xl">
      <form method="post" onSubmit={onSubmit} noValidate className="space-y-6">
        <FormError message={state?.error} />
        <input type="hidden" name="id" value={id} />
        {email && (
          <p className="text-sm text-zinc-300">
            L&apos;ancien mot de passe ne fonctionnera plus, et l&apos;étudiant sera déconnecté de ses appareils.
          </p>
        )}
        <Field id="email" label="E-mail" error={state?.fieldErrors?.email} hint={hint}>
          <input
            type="email"
            name="email"
            defaultValue={email ?? ""}
            maxLength={120}
            autoComplete="off"
            required
            className={controlClasses}
            {...fieldAria("email", state?.fieldErrors?.email, hint)}
          />
        </Field>
        <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:justify-end">
          <Link href={`/etudiants/${id}`} className={secondaryButton}>
            Annuler
          </Link>
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <KeyRound aria-hidden="true" className="size-4" />}
            {email ? "Créer un nouveau mot de passe" : "Créer l'accès"}
          </button>
        </div>
      </form>
    </Card>
  );
}

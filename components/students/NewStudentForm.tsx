"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleCheck, Copy, LoaderCircle, TriangleAlert, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { controlClasses, Field, fieldAria } from "@/components/ui/form";
import { FormError, primaryButton, secondaryButton } from "@/components/ui/modal-form";
import { createStudent, type NewStudentState } from "@/lib/server/actions/students";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";
import { IdentityFields } from "./StudentDossierForm";

const EMAIL_HINT = "Avec un e-mail, l'étudiant reçoit un mot de passe pour suivre ses séances et son solde. Sans e-mail, pas d'accès en ligne.";

/** `today`: date key, default and latest registration date. */
export function NewStudentForm({ today }: { today: string }) {
  const [state, onSubmit, pending] = useFormAction<NewStudentState>(createStudent, undefined);
  const errors = state?.fieldErrors ?? {};

  if (state?.created) return <NewLogin {...state.created} />;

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

/** Not a dialog on purpose: closing one by mistake would lose the password for good. */
function NewLogin({ id, name, email, password }: { id: number; name: string; email: string; password: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      const address = `${window.location.origin}/login/etudiant`;
      await navigator.clipboard.writeText(`Auto École Anis : ${address}\nE-mail : ${email}\nMot de passe : ${password}`);
      setCopied(true);
    } catch {
      // Clipboard refused by the browser: the password can still be selected and noted.
    }
  };

  return (
    <Card title="Accès à remettre à l'étudiant" index={0} className="max-w-3xl">
      <p role="status" className="flex items-center gap-2 text-sm text-emerald-300">
        <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
        Étudiant enregistré : {name}.
      </p>
      <dl className="mt-5 space-y-4 rounded-xl border border-white/[0.06] bg-white/[0.03] p-4">
        <div>
          <dt className="text-xs text-zinc-400">E-mail</dt>
          <dd className="select-all break-all font-semibold text-white">{email}</dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-400">Mot de passe</dt>
          <dd className="select-all font-mono text-2xl font-bold tracking-wide text-white">{password}</dd>
        </div>
      </dl>
      <p className="mt-4 flex items-start gap-2 text-sm text-amber-200">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-300" />
        Ce mot de passe ne sera plus affiché. Notez-le ou copiez-le avant de continuer.
      </p>
      <div className="mt-6 flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={copy}>
          <Copy aria-hidden="true" className="size-4" />
          <span aria-live="polite">{copied ? "Copié" : "Copier l'accès"}</span>
        </Button>
        <Button href={`/etudiants/${id}`}>Ouvrir le dossier</Button>
      </div>
    </Card>
  );
}

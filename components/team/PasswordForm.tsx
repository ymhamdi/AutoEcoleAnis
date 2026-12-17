"use client";

import { CircleCheck, LoaderCircle } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { controlClasses, Field, fieldAria } from "@/components/ui/form";
import { FormError, primaryButton } from "@/components/ui/modal-form";
import { changePassword, type PasswordField, type PasswordFormState } from "@/lib/server/actions/auth";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";

export function PasswordForm() {
  const [state, onSubmit, pending] = useFormAction<PasswordFormState>(changePassword, undefined);
  const errors = state?.fieldErrors ?? {};

  const field = (id: PasswordField, label: string, autoComplete: string, hint?: string) => (
    <Field id={id} label={label} error={errors[id]} hint={hint}>
      <input
        type="password"
        name={id}
        maxLength={128}
        autoComplete={autoComplete}
        required
        className={controlClasses}
        {...fieldAria(id, errors[id], hint)}
      />
    </Field>
  );

  return (
    <Card title="Changer de mot de passe" index={0} className="max-w-xl">
      {state?.ok ? (
        <p role="status" className="flex items-start gap-2 text-sm text-emerald-300">
          <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Mot de passe changé. Vos autres appareils ont été déconnectés.
        </p>
      ) : (
        <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
          <FormError message={state?.error} />
          {field("currentPassword", "Mot de passe actuel", "current-password")}
          {field("newPassword", "Nouveau mot de passe", "new-password", "8 caractères minimum.")}
          {field("confirmPassword", "Confirmer le nouveau mot de passe", "new-password")}
          <div className="flex border-t border-white/[0.06] pt-5 sm:justify-end">
            <button type="submit" disabled={pending} className={cn(primaryButton, "w-full sm:w-auto")}>
              {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
              Changer le mot de passe
            </button>
          </div>
        </form>
      )}
    </Card>
  );
}

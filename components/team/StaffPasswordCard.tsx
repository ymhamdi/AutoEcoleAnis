"use client";

import { KeyRound, LoaderCircle } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { FormError, secondaryButton } from "@/components/ui/modal-form";
import { resetStaffPassword, type StaffFormState } from "@/lib/server/actions/team";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";
import { StaffNewLogin } from "./StaffForm";

/** Replaces a staff member's lost password with a generated one. */
export function StaffPasswordCard({ id, name }: { id: number; name: string }) {
  const [state, onSubmit, pending] = useFormAction<StaffFormState>(resetStaffPassword, undefined);

  if (state?.created) return <StaffNewLogin login={state.created} message={`Nouveau mot de passe créé : ${name}.`} />;

  return (
    <Card title="Mot de passe perdu" index={1} className="max-w-3xl">
      <form method="post" onSubmit={onSubmit} className="space-y-5">
        <FormError message={state?.error} />
        <input type="hidden" name="id" value={id} />
        <p className="text-sm text-zinc-300">
          L&apos;ancien mot de passe ne fonctionnera plus, et les appareils connectés seront déconnectés. Le nouveau est affiché une seule fois.
        </p>
        <div className="flex sm:justify-end">
          <button type="submit" disabled={pending} className={cn(secondaryButton, "w-full gap-2 sm:w-auto")}>
            {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <KeyRound aria-hidden="true" className="size-4" />}
            Créer un nouveau mot de passe
          </button>
        </div>
      </form>
    </Card>
  );
}

"use client";

// Pieces shared by the forms shown in a <Modal> (payments, payroll).
import { useEffect } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { useFormAction } from "@/lib/use-form-action";
import { controlClasses, Field, fieldAria } from "./form";

export const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-bold text-white transition-all duration-200 hover:bg-brand-hover active:scale-[0.98] active:bg-brand-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-60";
export const secondaryButton =
  "inline-flex h-11 items-center justify-center rounded-xl border border-white/10 px-5 text-sm font-semibold text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";
export const rowButton =
  "inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-sm font-bold text-zinc-100 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.08] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";
export const iconButton =
  "inline-grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 text-zinc-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200">
      <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-red-300" />
      {message}
    </p>
  );
}

type ReasonState = { ok?: boolean; error?: string } | undefined;

type ReasonFormProps = {
  /** Server action receiving `id` and `reason`. */
  action: (prev: ReasonState, formData: FormData) => Promise<ReasonState>;
  id: number;
  hint: string;
  placeholder: string;
  keepLabel: string;
  submitLabel: string;
  onSaved: () => void;
  onCancel: () => void;
};

/** Cancels a record: nothing is deleted, the reason stays with it. */
export function ReasonForm({ action, id, hint, placeholder, keepLabel, submitLabel, onSaved, onCancel }: ReasonFormProps) {
  const [state, onSubmit, pending] = useFormAction<ReasonState>(action, undefined);

  useEffect(() => {
    if (state?.ok) onSaved();
    // Only a new action result may close the modal.
  }, [state]);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <input type="hidden" name="id" value={id} />
      <Field id="reason" label="Motif" error={state?.error} hint={hint}>
        <input
          type="text"
          name="reason"
          maxLength={200}
          autoComplete="off"
          placeholder={placeholder}
          required
          className={controlClasses}
          {...fieldAria("reason", state?.error, hint)}
        />
      </Field>
      <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className={secondaryButton}>
          {keepLabel}
        </button>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-5 text-sm font-bold text-red-200 transition-colors hover:border-red-400/50 hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:pointer-events-none disabled:opacity-60"
        >
          {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

"use client";

import { BadgeCheck, BadgeX, CircleAlert, CircleCheck, LoaderCircle, UserX } from "lucide-react";
import { controlClasses } from "@/components/ui/form";
import { completeAppointment, type CompleteLessonState } from "@/lib/server/actions/appointments";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";

const LESSON_OUTCOMES = [
  { value: "effectue", label: "Leçon effectuée", icon: CircleCheck },
  { value: "absent", label: "Étudiant absent", icon: UserX },
] as const;

const EXAM_OUTCOMES = [
  { value: "reussi", label: "Réussi", icon: BadgeCheck },
  { value: "echoue", label: "Échoué", icon: BadgeX },
  { value: "absent", label: "Absent", icon: UserX },
] as const;

/** Closes a past appointment: outcome (or exam result) + optional feedback for the student. */
export function CompleteLessonForm({ appointmentId, exam = false }: { appointmentId: number; exam?: boolean }) {
  const [state, onSubmit, pending] = useFormAction<CompleteLessonState>(completeAppointment, undefined);
  const feedbackId = `feedback-${appointmentId}`;
  const outcomes = exam ? EXAM_OUTCOMES : LESSON_OUTCOMES;

  return (
    <form method="post" onSubmit={onSubmit} className="mt-4 space-y-3 border-t border-white/[0.06] pt-4">
      <input type="hidden" name="id" value={appointmentId} />

      <fieldset>
        <legend className="sr-only">{exam ? "Résultat de l'examen" : "Résultat de la leçon"}</legend>
        <div className={cn("grid gap-2", exam ? "grid-cols-3" : "grid-cols-2")}>
          {outcomes.map(({ value, label, icon: Icon }, i) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm font-semibold text-zinc-300 transition-colors hover:border-white/20 has-[:checked]:border-brand/60 has-[:checked]:bg-brand/10 has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand"
            >
              {/* An exam result is never preselected: it must be a deliberate choice. */}
              <input type="radio" name="outcome" value={value} defaultChecked={!exam && i === 0} required={exam} className="sr-only" />
              <Icon aria-hidden="true" className="size-4 shrink-0 text-brand" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor={feedbackId} className="mb-1.5 block text-xs font-semibold text-zinc-300">
          {exam ? "Remarque pour l'étudiant" : "Bilan pour l'étudiant"} <span className="font-normal text-zinc-500">(facultatif)</span>
        </label>
        <textarea
          id={feedbackId}
          name="feedback"
          rows={2}
          maxLength={500}
          placeholder={exam ? "Erreurs relevées par l'examinateur…" : "Points forts, points à travailler…"}
          className={cn(controlClasses, "h-auto min-h-11 resize-y py-2.5 text-sm")}
        />
      </div>

      {state?.error && (
        <p role="alert" className="flex items-center gap-2 text-sm text-red-300">
          <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
          {state.error}
        </p>
      )}
      {state?.success && (
        <p role="status" className="flex items-center gap-2 text-sm text-emerald-300">
          <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
          {state.success}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white transition-all hover:bg-brand-hover active:scale-[0.98] active:bg-brand-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-60"
      >
        {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
        Valider
      </button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { ChevronRight, LoaderCircle, TriangleAlert } from "lucide-react";
import { useFormAction } from "@/lib/use-form-action";
import { Card } from "./Card";
import { FormError } from "./modal-form";

type RemovalState = { error?: string } | undefined;

type RemovalCardProps = {
  title: string;
  /** What removing changes, and what stays. */
  explanation: string;
  submitLabel: string;
  action: (prev: RemovalState, formData: FormData) => Promise<RemovalState>;
  field: { name: string; value: number };
  /** Upcoming sessions in the way: they are listed instead of the button. */
  sessions: { id: number; label: string }[];
  index?: number;
};

/** Takes a vehicle or a staff member out of service. Nothing is deleted. */
export function RemovalCard({ title, explanation, submitLabel, action, field, sessions, index }: RemovalCardProps) {
  const [state, onSubmit, pending] = useFormAction<RemovalState>(action, undefined);

  return (
    <Card title={title} index={index} className="max-w-3xl">
      <p className="text-sm text-zinc-300">{explanation}</p>
      {sessions.length > 0 ? (
        <>
          <p className="mt-4 flex items-start gap-2 text-sm text-amber-200">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-300" />
            <span>
              {sessions.length > 1 ? `${sessions.length} séances à venir empêchent` : "1 séance à venir empêche"} le retrait. Ouvrez chaque séance
              pour la réattribuer, ou annulez-la dans l&apos;agenda.
            </span>
          </p>
          <ul className="mt-3 divide-y divide-white/[0.06] rounded-xl border border-white/[0.06]">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/agenda/${s.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-zinc-200 tabular-nums transition-colors hover:bg-white/[0.03] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                >
                  {s.label}
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-zinc-500" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <form method="post" onSubmit={onSubmit} className="mt-5 space-y-4">
          <FormError message={state?.error} />
          <input type="hidden" name={field.name} value={field.value} />
          <div className="flex sm:justify-end">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-5 text-sm font-bold text-red-200 transition-colors hover:border-red-400/50 hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:pointer-events-none disabled:opacity-60 sm:w-auto"
            >
              {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
              {submitLabel}
            </button>
          </div>
        </form>
      )}
    </Card>
  );
}

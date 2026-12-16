"use client";

import { useEffect, useRef } from "react";
import { LoaderCircle, TriangleAlert } from "lucide-react";

type WarningDialogProps = {
  id: string;
  /** Last action result: a new one opens the dialog if it carries a warning, closes it otherwise. */
  state: { warning?: { key: string; title: string; details: string[] } } | undefined;
  /** Field set to the warning's key when the user goes ahead. */
  confirmName: string;
  pending: boolean;
};

/**
 * "Nothing was saved yet, go ahead?" step of a form. Render it last inside the
 * <form>: Enter in a field must trigger the main button, never the confirmation.
 */
export function WarningDialog({ id, state, confirmName, pending }: WarningDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const warning = state?.warning;

  useEffect(() => {
    const dialog = ref.current;
    if (!state?.warning) dialog?.close();
    else if (!dialog?.open) dialog?.showModal();
  }, [state]);

  return (
    <dialog
      ref={ref}
      id={id}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-details`}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-amber-400/30 bg-surface p-5 text-zinc-200 shadow-2xl backdrop:bg-black/70 sm:p-6"
    >
      <h2 id={`${id}-title`} className="flex items-start gap-3 font-bold text-white">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-amber-300" />
        {warning?.title}
      </h2>
      <ul id={`${id}-details`} className="mt-3 space-y-1 pl-8 text-sm text-amber-200 tabular-nums">
        {warning?.details.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="inline-flex h-11 items-center justify-center rounded-xl border border-white/10 px-5 text-sm font-semibold text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Annuler
        </button>
        <button
          type="submit"
          name={confirmName}
          value={warning?.key ?? ""}
          disabled={pending}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white transition-all duration-200 hover:bg-brand-hover active:scale-[0.98] active:bg-brand-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-60"
        >
          {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          Enregistrer quand même
        </button>
      </div>
    </dialog>
  );
}

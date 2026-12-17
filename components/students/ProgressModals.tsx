"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Ban, CircleCheck, FileCheck, LoaderCircle, Plus } from "lucide-react";
import { controlClasses, Field, fieldAria } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { FormError, iconButton, primaryButton, ReasonForm, rowButton, secondaryButton } from "@/components/ui/modal-form";
import { WarningDialog } from "@/components/ui/WarningDialog";
import { formatShortDate } from "@/lib/dates";
import {
  CODE_TEST_QUESTIONS,
  formatCodeTest,
  STUDENT_DOCUMENT_LABELS,
  STUDENT_DOCUMENTS,
  type CodeTestDTO,
  type ReceivedDocuments,
  type StudentDocument,
} from "@/lib/progress";
import {
  cancelCodeTest,
  saveCodeTest,
  saveStudentDocuments,
  type CodeTestFormState,
  type DocumentsFormState,
} from "@/lib/server/actions/progress";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";

type OpenModal = { type: "test" } | { type: "cancel"; test: CodeTestDTO } | { type: "documents" };

const ProgressModalsContext = createContext<((modal: OpenModal) => void) | null>(null);

function useOpenModal() {
  const open = useContext(ProgressModalsContext);
  if (!open) throw new Error("Progress buttons must be rendered inside <ProgressModals>.");
  return open;
}

type ProgressModalsProps = {
  student: { id: number; name: string };
  /** Null for viewers who may not see the paperwork. */
  documents: { received: ReceivedDocuments } | null;
  today: string; // date key
  children: ReactNode;
};

/** Holds the Code test, cancellation and documents modals for the buttons rendered inside it. */
export function ProgressModals({ student, documents, today, children }: ProgressModalsProps) {
  const [modal, setModal] = useState<OpenModal | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const close = () => setModal(null);

  return (
    <ProgressModalsContext value={setModal}>
      <p role="status" className={cn("flex items-center gap-2 text-sm text-emerald-300", !notice && "sr-only")}>
        {notice && (
          <>
            <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
            {notice}
          </>
        )}
      </p>

      {children}

      {modal?.type === "test" && (
        <Modal id="codeTestModal" title="Ajouter un test de code" subtitle={student.name} onClose={close}>
          {(closeModal) => (
            <CodeTestForm
              studentId={student.id}
              today={today}
              onCancel={closeModal}
              onSaved={() => {
                setNotice("Test de code enregistré.");
                closeModal();
              }}
            />
          )}
        </Modal>
      )}

      {modal?.type === "cancel" && (
        <Modal
          id="cancelTestModal"
          title="Annuler ce test ?"
          subtitle={`${student.name} · ${formatCodeTest(modal.test)} · ${formatShortDate(modal.test.date)}`}
          onClose={close}
        >
          {(closeModal) => (
            <ReasonForm
              action={cancelCodeTest}
              id={modal.test.id}
              hint="Le test reste visible avec ce motif, mais ne compte plus dans la progression."
              placeholder="Erreur de saisie, mauvais étudiant…"
              keepLabel="Garder le test"
              submitLabel="Annuler le test"
              onCancel={closeModal}
              onSaved={() => {
                setNotice("Test de code annulé.");
                closeModal();
              }}
            />
          )}
        </Modal>
      )}

      {modal?.type === "documents" && documents && (
        <Modal id="documentsModal" title="Documents reçus" subtitle={student.name} onClose={close}>
          {(closeModal) => (
            <DocumentsForm
              studentId={student.id}
              received={documents.received}
              today={today}
              onCancel={closeModal}
              onSaved={() => {
                setNotice("Documents mis à jour.");
                closeModal();
              }}
            />
          )}
        </Modal>
      )}
    </ProgressModalsContext>
  );
}

type FormProps = { studentId: number; today: string; onSaved: () => void; onCancel: () => void };

const TEST_HINT = `Sur ${CODE_TEST_QUESTIONS} questions.`;

function CodeTestForm({ studentId, today, onSaved, onCancel }: FormProps) {
  const [state, onSubmit, pending] = useFormAction<CodeTestFormState>(saveCodeTest, undefined);
  const errors = state?.fieldErrors ?? {};

  useEffect(() => {
    if (state?.ok) onSaved();
    // Only a new action result may close the modal.
  }, [state]);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FormError message={state?.error} />
      <input type="hidden" name="studentId" value={studentId} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="bonnesReponses" label="Bonnes réponses" error={errors.bonnesReponses} hint={TEST_HINT}>
          <input
            type="text"
            inputMode="numeric"
            name="bonnesReponses"
            maxLength={2}
            autoComplete="off"
            required
            className={cn(controlClasses, "tabular-nums")}
            {...fieldAria("bonnesReponses", errors.bonnesReponses, TEST_HINT)}
          />
        </Field>
        <Field id="date" label="Date du test" error={errors.date}>
          <input
            type="date"
            name="date"
            max={today}
            defaultValue={today}
            required
            className={controlClasses}
            {...fieldAria("date", errors.date)}
          />
        </Field>
      </div>
      <FormButtons pending={pending} onCancel={onCancel} />
      <WarningDialog id="testCheck" state={state} confirmName="confirmTest" pending={pending} />
    </form>
  );
}

function DocumentsForm({ studentId, received, today, onSaved, onCancel }: FormProps & { received: ReceivedDocuments }) {
  const [state, onSubmit, pending] = useFormAction<DocumentsFormState>(saveStudentDocuments, undefined);
  const [initial] = useState(received);
  const [ticked, setTicked] = useState<StudentDocument[]>(STUDENT_DOCUMENTS.filter((d) => received[d]));
  const errors = state?.fieldErrors ?? {};

  useEffect(() => {
    if (state?.ok) onSaved();
    // Only a new action result may close the modal.
  }, [state]);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FormError message={state?.error} />
      <input type="hidden" name="studentId" value={studentId} />
      <ul className="divide-y divide-white/[0.06]">
        {STUDENT_DOCUMENTS.map((d) => {
          const checked = ticked.includes(d);
          const error = errors[d];
          return (
            <li key={d} className="flex min-h-[4.25rem] flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
              <input type="hidden" name={`avant_${d}`} value={initial[d] ?? ""} />
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-semibold text-zinc-100">
                <input
                  type="checkbox"
                  name={`recu_${d}`}
                  checked={checked}
                  onChange={() => setTicked(checked ? ticked.filter((t) => t !== d) : [...ticked, d])}
                  className="size-5 shrink-0 cursor-pointer accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                />
                {STUDENT_DOCUMENT_LABELS[d]}
              </label>
              {checked && (
                <div className="w-full sm:w-44">
                  <input
                    type="date"
                    name={`date_${d}`}
                    max={today}
                    defaultValue={initial[d] ?? today}
                    required
                    aria-label={`Date de réception : ${STUDENT_DOCUMENT_LABELS[d]}`}
                    className={controlClasses}
                    {...fieldAria(`date_${d}`, error)}
                  />
                  {error && (
                    <p id={`date_${d}-error`} className="mt-1.5 text-sm text-red-300">
                      {error}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <FormButtons pending={pending} onCancel={onCancel} />
    </form>
  );
}

function FormButtons({ pending, onCancel }: { pending: boolean; onCancel: () => void }) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-5 sm:flex-row sm:justify-end">
      <button type="button" onClick={onCancel} className={secondaryButton}>
        Annuler
      </button>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
        Enregistrer
      </button>
    </div>
  );
}

// --- Buttons ---------------------------------------------------------------------

export function CodeTestButton() {
  const open = useOpenModal();
  return (
    <button type="button" onClick={() => open({ type: "test" })} className={rowButton}>
      <Plus aria-hidden="true" className="size-4" />
      Ajouter un test
    </button>
  );
}

export function DocumentsButton() {
  const open = useOpenModal();
  return (
    <button type="button" onClick={() => open({ type: "documents" })} className={rowButton}>
      <FileCheck aria-hidden="true" className="size-4" />
      Mettre à jour
    </button>
  );
}

export function CancelTestButton({ test }: { test: CodeTestDTO }) {
  const open = useOpenModal();
  return (
    <button
      type="button"
      onClick={() => open({ type: "cancel", test })}
      aria-label={`Annuler le test : ${formatCodeTest(test)}, ${formatShortDate(test.date)}`}
      title="Annuler le test"
      className={cn(iconButton, "hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-300")}
    >
      <Ban aria-hidden="true" className="size-4" />
    </button>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CalendarCheck, CircleAlert, LoaderCircle, TriangleAlert } from "lucide-react";
import { controlClasses, Field, fieldAria, Select } from "@/components/ui/form";
import {
  APPOINTMENT_KINDS,
  defaultLocation,
  DURATION_OPTIONS,
  KIND_LABELS,
  KINDS_WITH_INSTRUCTOR,
  LOCATIONS,
  type AppointmentKind,
} from "@/lib/appointments";
import { CATEGORY_LABELS, CATEGORY_SHORT_LABELS } from "@/lib/categories";
import { formatDuration } from "@/lib/dates";
import { saveAppointment, type AppointmentFormState } from "@/lib/server/actions/appointments";
import type { CategorizedRef, Ref } from "@/lib/types";
import { useFormAction } from "@/lib/use-form-action";
import { cn } from "@/lib/utils";

export type AppointmentFormValues = {
  id?: number;
  studentId?: number;
  kind: AppointmentKind;
  instructorId?: number;
  vehicleId?: number;
  date: string;
  time: string;
  duration: number;
  location: string;
  notes: string;
};

type AppointmentFormProps = {
  initial: AppointmentFormValues;
  students: CategorizedRef[];
  instructors: Ref[];
  vehicles: CategorizedRef[];
  /** Earliest selectable date (YYYY-MM-DD). */
  minDate: string;
  cancelHref: string;
};

const SUGGESTED_LOCATIONS: string[] = Object.values(LOCATIONS);

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-5 border-t border-white/[0.06] pt-6 first:border-t-0 first:pt-0 sm:grid-cols-2">
      <legend className="float-left mb-1 w-full text-xs font-bold uppercase tracking-[0.14em] text-brand sm:col-span-2">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

export function AppointmentForm({ initial, students, instructors, vehicles, minDate, cancelHref }: AppointmentFormProps) {
  const [state, onSubmit, pending] = useFormAction<AppointmentFormState>(saveAppointment, undefined);
  const [kind, setKind] = useState<AppointmentKind>(initial.kind);
  const [studentId, setStudentId] = useState(initial.studentId != null ? String(initial.studentId) : "");
  const [vehicleId, setVehicleId] = useState(initial.vehicleId != null ? String(initial.vehicleId) : "");
  const [location, setLocation] = useState(initial.location);
  const needsInstructor = KINDS_WITH_INSTRUCTOR.includes(kind);
  const errors = state?.fieldErrors ?? {};
  const editing = initial.id != null;

  // Expired vehicle documents: nothing is saved until the user confirms.
  const warningRef = useRef<HTMLDialogElement>(null);
  const warning = state?.warning;
  useEffect(() => {
    const dialog = warningRef.current;
    if (!state?.warning) dialog?.close();
    else if (!dialog?.open) dialog?.showModal();
  }, [state]);

  // Practical sessions use a vehicle of the student's category.
  const category = students.find((s) => String(s.id) === studentId)?.category;
  const fittingVehicles = category ? vehicles.filter((v) => v.category === category) : vehicles;
  const vehicleHint = !needsInstructor
    ? "Pas de véhicule pour ce type de rendez-vous."
    : !category
      ? "Choisissez d'abord un étudiant."
      : fittingVehicles.length === 0
        ? `Aucun véhicule ${CATEGORY_LABELS[category]} dans la flotte.`
        : `Véhicules ${CATEGORY_LABELS[category]}. « Automatique » réserve le premier libre.`;

  const changeStudent = (id: string) => {
    setStudentId(id);
    const next = students.find((s) => String(s.id) === id)?.category;
    if (vehicles.find((v) => String(v.id) === vehicleId)?.category !== next) setVehicleId("");
  };

  const changeKind = (next: AppointmentKind) => {
    setKind(next);
    // Follow the kind's usual place unless a custom location was typed.
    if (!location || SUGGESTED_LOCATIONS.includes(location)) setLocation(defaultLocation(next));
  };

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-6">
      {initial.id != null && <input type="hidden" name="id" value={initial.id} />}

      {state?.error && (
        <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <p className="flex items-center gap-2 font-semibold">
            <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-red-300" />
            {state.error}
          </p>
          {state.conflicts && state.conflicts.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-10 text-red-100/90">
              {state.conflicts.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Section title="Étudiant">
        <Field id="studentId" label="Étudiant" error={errors.studentId}>
          <Select
            name="studentId"
            value={studentId}
            onChange={(e) => changeStudent(e.target.value)}
            required
            {...fieldAria("studentId", errors.studentId)}
          >
            <option value="" disabled>
              Choisir un étudiant…
            </option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {CATEGORY_SHORT_LABELS[s.category]}
              </option>
            ))}
          </Select>
        </Field>

        <Field id="kind" label="Type de rendez-vous" error={errors.kind}>
          <Select
            name="kind"
            value={kind}
            onChange={(e) => changeKind(e.target.value as AppointmentKind)}
            {...fieldAria("kind", errors.kind)}
          >
            {APPOINTMENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABELS[k]}
              </option>
            ))}
          </Select>
        </Field>
      </Section>

      <Section title="Créneau">
        <Field id="date" label="Date" error={errors.date}>
          <input
            type="date"
            name="date"
            min={minDate}
            defaultValue={initial.date}
            required
            className={controlClasses}
            {...fieldAria("date", errors.date)}
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field id="time" label="Heure" error={errors.time} hint="Entre 06:00 et 21:00">
            <input
              type="time"
              name="time"
              min="06:00"
              max="21:00"
              step={900}
              defaultValue={initial.time}
              required
              className={cn(controlClasses, "tabular-nums")}
              {...fieldAria("time", errors.time, "Entre 06:00 et 21:00")}
            />
          </Field>
          <Field id="duration" label="Durée" error={errors.duration}>
            <Select name="duration" defaultValue={initial.duration} {...fieldAria("duration", errors.duration)}>
              {DURATION_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {formatDuration(d)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Section>

      <Section title="Moniteur & véhicule">
        <Field id="instructorId" label="Moniteur" optional={!needsInstructor} error={errors.instructorId}>
          <Select name="instructorId" defaultValue={initial.instructorId ?? ""} {...fieldAria("instructorId", errors.instructorId)}>
            <option value="">{needsInstructor ? "Choisir un moniteur…" : "Aucun"}</option>
            {instructors.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field id="vehicleId" label="Véhicule" error={errors.vehicleId} hint={vehicleHint}>
          <Select
            name="vehicleId"
            value={needsInstructor ? vehicleId : ""}
            onChange={(e) => setVehicleId(e.target.value)}
            disabled={!needsInstructor}
            {...fieldAria("vehicleId", errors.vehicleId, vehicleHint)}
          >
            <option value="">{needsInstructor ? "Automatique (premier véhicule libre)" : "Aucun"}</option>
            {fittingVehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </Select>
        </Field>
      </Section>

      <Section title="Détails">
        <Field id="location" label="Lieu" optional error={errors.location}>
          <input
            type="text"
            name="location"
            list="locations"
            maxLength={120}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={defaultLocation(kind)}
            className={controlClasses}
            {...fieldAria("location", errors.location)}
          />
          <datalist id="locations">
            {SUGGESTED_LOCATIONS.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </Field>

        <Field id="notes" label="Note interne" optional error={errors.notes} hint="Visible par le secrétariat, le gérant et le moniteur.">
          <textarea
            name="notes"
            rows={3}
            maxLength={500}
            defaultValue={initial.notes}
            className={cn(controlClasses, "h-auto min-h-11 resize-y py-2.5")}
            {...fieldAria("notes", errors.notes, "Visible par le secrétariat, le gérant et le moniteur.")}
          />
        </Field>
      </Section>

      <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:justify-end">
        <Link
          href={cancelHref}
          className="inline-flex h-11 items-center justify-center rounded-xl border border-white/10 px-5 text-sm font-semibold text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Annuler
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgb(255_91_0/0.7)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-hover active:translate-y-0 active:scale-[0.98] active:bg-brand-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-60"
        >
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <CalendarCheck aria-hidden="true" className="size-4" />}
          {editing ? "Enregistrer les modifications" : "Créer le rendez-vous"}
        </button>
      </div>

      {/* Kept last: Enter in a field must trigger the main button, never the confirmation. */}
      <dialog
        ref={warningRef}
        aria-labelledby="expired-title"
        aria-describedby="expired-documents"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-amber-400/30 bg-surface p-5 text-zinc-200 shadow-2xl backdrop:bg-black/70 sm:p-6"
      >
        <h2 id="expired-title" className="flex items-start gap-3 font-bold text-white">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-amber-300" />
          {warning?.title}
        </h2>
        <ul id="expired-documents" className="mt-3 space-y-1 pl-8 text-sm text-amber-200">
          {warning?.documents.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => warningRef.current?.close()}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-white/10 px-5 text-sm font-semibold text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Annuler
          </button>
          <button
            type="submit"
            name="confirmExpired"
            value={warning?.key ?? ""}
            disabled={pending}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white transition-all duration-200 hover:bg-brand-hover active:scale-[0.98] active:bg-brand-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-60"
          >
            {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
            Enregistrer quand même
          </button>
        </div>
      </dialog>
    </form>
  );
}

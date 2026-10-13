import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { AppointmentForm } from "@/components/appointments/AppointmentForm";
import { AppointmentItem } from "@/components/appointments/AppointmentItem";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { minutesBetween, toDateKey, toTimeKey } from "@/lib/dates";
import {
  getAppointment,
  listInstructorOptions,
  listStudentOptions,
  listVehicleOptions,
} from "@/lib/server/queries/appointments";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Modifier un rendez-vous — Auto École Anis" };

export default async function EditAppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("secretariat", "direction");
  const { id } = await params;
  const appointment = /^\d+$/.test(id) ? getAppointment(Number(id)) : null;
  if (!appointment) notFound();

  const start = new Date(appointment.startsAt);
  const date = toDateKey(start);
  const agendaHref = `/agenda?date=${date}`;
  const editable = appointment.status === "planifie" && appointment.startsAt > new Date().toISOString();

  return (
    <>
      <PageHeader eyebrow="Agenda" title="Modifier le rendez-vous" description={appointment.student.name} />

      {editable ? (
        <Card title="Informations" index={0} className="max-w-3xl">
          <AppointmentForm
            initial={{
              id: appointment.id,
              studentId: appointment.student.id,
              kind: appointment.kind,
              instructorId: appointment.instructor?.id,
              vehicleId: appointment.vehicle?.id,
              date,
              time: toTimeKey(start),
              duration: minutesBetween(appointment.startsAt, appointment.endsAt),
              location: appointment.location ?? "",
              notes: appointment.notes ?? "",
            }}
            students={listStudentOptions()}
            instructors={listInstructorOptions()}
            vehicles={listVehicleOptions()}
            minDate={toDateKey()}
            cancelHref={agendaHref}
          />
        </Card>
      ) : (
        <Card title="Rendez-vous clôturé" index={0} className="max-w-3xl">
          <p className="mb-4 flex items-center gap-2 text-sm text-zinc-400">
            <Lock aria-hidden="true" className="size-4 text-brand" />
            Seuls les rendez-vous planifiés et à venir peuvent être modifiés.
          </p>
          <ul>
            <AppointmentItem appointment={appointment} perspective="staff" showDate />
          </ul>
          <Button href={agendaHref} variant="secondary" className="mt-5 self-start">
            Retour à l&apos;agenda
          </Button>
        </Card>
      )}
    </>
  );
}

import type { Metadata } from "next";
import { AppointmentForm } from "@/components/appointments/AppointmentForm";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { defaultLocation, isKind } from "@/lib/appointments";
import { isDateKey, toDateKey } from "@/lib/dates";
import { listInstructorOptions, listStudentOptions, listVehicleOptions } from "@/lib/server/queries/appointments";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Nouveau rendez-vous — Auto École Anis" };

type NewAppointmentPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NewAppointmentPage({ searchParams }: NewAppointmentPageProps) {
  await requireRole("secretariat", "direction");
  const params = await searchParams;

  const today = toDateKey();
  const date = isDateKey(params.date) && params.date >= today ? params.date : today;
  const students = listStudentOptions();
  const studentId = Number(params.etudiant);
  const kind = isKind(params.type) ? params.type : "conduite";

  return (
    <>
      <PageHeader
        eyebrow="Agenda"
        title="Nouveau rendez-vous"
        description="Les conflits de moniteur, d'étudiant et de véhicule sont vérifiés à l'enregistrement."
      />
      <Card title="Informations" index={0} className="max-w-3xl">
        <AppointmentForm
          initial={{
            studentId: students.some((s) => s.id === studentId) ? studentId : undefined,
            kind,
            date,
            time: "09:00",
            duration: 120,
            location: defaultLocation(kind),
            notes: "",
          }}
          students={students}
          instructors={listInstructorOptions()}
          vehicles={listVehicleOptions()}
          minDate={today}
          cancelHref={`/agenda${date !== today ? `?date=${date}` : ""}`}
        />
      </Card>
    </>
  );
}

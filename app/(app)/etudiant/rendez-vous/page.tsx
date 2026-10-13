import type { Metadata } from "next";
import { CalendarX2, History, Phone } from "lucide-react";
import { AppointmentItem } from "@/components/appointments/AppointmentItem";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { SCHOOL } from "@/lib/appointments";
import { getStudentAppointments } from "@/lib/server/queries/student";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Mes rendez-vous — Auto École Anis" };

export default async function StudentAppointmentsPage() {
  const user = await requireRole("eleve");
  const { upcoming, history } = getStudentAppointments(user.id);

  return (
    <>
      <PageHeader
        eyebrow="Mon parcours"
        title="Mes rendez-vous"
        description="Leçons de conduite, séances de code et examens planifiés par l'auto-école."
        actions={
          <a
            href={SCHOOL.phoneHref}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm font-semibold text-zinc-100 transition-colors hover:border-brand/40 hover:text-white"
          >
            <Phone aria-hidden="true" className="size-4 text-brand" />
            Demander un créneau
          </a>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        <Card title={`À venir (${upcoming.length})`} index={0}>
          {upcoming.length > 0 ? (
            <ul className="space-y-3">
              {upcoming.map((a, i) => (
                <AppointmentItem key={a.id} appointment={a} perspective="student" showDate highlight={i === 0} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={CalendarX2} title="Aucun rendez-vous à venir">
              Contactez l&apos;agence pour planifier votre prochaine leçon.
            </EmptyState>
          )}
        </Card>

        <div id="historique" className="scroll-mt-28">
          <Card title="Historique & bilans" index={1}>
            {history.length > 0 ? (
              <ul className="space-y-3">
                {history.map((a) => (
                  <AppointmentItem key={a.id} appointment={a} perspective="student" showDate />
                ))}
              </ul>
            ) : (
              <EmptyState icon={History} title="Pas encore d'historique" />
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

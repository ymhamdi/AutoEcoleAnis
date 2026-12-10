import type { Metadata } from "next";
import {
  CodeTrainingCard,
  DossierCard,
  FormationGlobale,
  Greeting,
  PaymentsCard,
  PlanningCard,
} from "@/components/dashboard";
import { ExamPhaseTiles } from "@/components/students/ExamPhases";
import { Card } from "@/components/ui/Card";
import { getStudentDashboard } from "@/lib/server/queries/student";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Tableau de bord — Auto École Anis" };

export default async function StudentDashboardPage() {
  const user = await requireRole("eleve");
  const data = getStudentDashboard(user.id);

  return (
    <>
      <div className="grid gap-6 md:grid-cols-2 md:items-center md:gap-5 lg:gap-6">
        <Greeting name={user.firstName} />
        <FormationGlobale overall={data.formation.overall} breakdown={data.formation.breakdown} />
      </div>

      <Card title="Mes examens" index={0}>
        <ExamPhaseTiles exams={data.exams} />
      </Card>

      <div className="grid gap-5 md:grid-cols-2 lg:gap-6">
        <PlanningCard
          lesson={data.nextLesson}
          ctaLabel="Mes rendez-vous"
          ctaHref="/etudiant/rendez-vous"
          allHref="/etudiant/rendez-vous"
          index={0}
        />
        <CodeTrainingCard progress={data.codeTraining.average} scoreHistory={data.codeTraining.scoreHistory} index={1} />
        <DossierCard tiles={data.dossier} index={2} />
        <PaymentsCard
          transactions={data.payments.transactions}
          balance={data.payments.balance}
          currency="DT"
          index={3}
        />
      </div>
    </>
  );
}

import {
  CodeTrainingCard,
  DossierCard,
  FormationGlobale,
  Greeting,
  Header,
  PaymentsCard,
  PlanningCard,
  SideNav,
} from "@/components/dashboard";
import { dashboardData } from "@/lib/dashboard-data";

export default function DashboardPage() {
  const { school, student, formation, nextLesson, codeTraining, dossier, payments } = dashboardData;

  return (
    <>
      <a
        href="#contenu"
        className="sr-only z-50 rounded-lg bg-brand px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Aller au contenu
      </a>

      <Header
        schoolName={school.name}
        phone={school.phone}
        phoneHref={school.phoneHref}
        student={student}
        unreadNotifications={student.unreadNotifications}
      />

      <div className="mx-auto flex max-w-[1440px] items-start gap-5 px-4 pb-28 pt-6 md:px-6 md:pb-6 md:pt-4 lg:gap-6">
        <main id="contenu" className="min-w-0 flex-1 space-y-6 md:space-y-8 md:pt-4">
          <div className="grid gap-6 md:grid-cols-2 md:items-center md:gap-5 lg:gap-6">
            <Greeting name={student.name} />
            <FormationGlobale overall={formation.overall} breakdown={formation.breakdown} />
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:gap-6">
            <PlanningCard lesson={nextLesson} index={0} />
            <CodeTrainingCard progress={codeTraining.progress} scoreHistory={codeTraining.scoreHistory} index={1} />
            <DossierCard tiles={dossier} index={2} />
            <PaymentsCard
              transactions={payments.transactions}
              balance={payments.balance}
              currency={payments.currency}
              index={3}
            />
          </div>
        </main>

        <SideNav initialActive="instructeurs" />
      </div>
    </>
  );
}

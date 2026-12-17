import type { Metadata } from "next";
import Link from "next/link";
import {
  Award,
  CalendarDays,
  CalendarPlus,
  ClipboardCheck,
  Coffee,
  GraduationCap,
  History,
  Receipt,
  Target,
  Users,
  Wallet,
  WalletMinimal,
} from "lucide-react";
import { AppointmentItem } from "@/components/appointments/AppointmentItem";
import { BackupCard } from "@/components/team/BackupCard";
import { WorkloadChart } from "@/components/charts/WorkloadChart";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CardLink } from "@/components/ui/CardLink";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatTile } from "@/components/ui/StatTile";
import { formatDayHeading } from "@/lib/dates";
import { lastBackup } from "@/lib/server/backup";
import { getDirectionOverview } from "@/lib/server/queries/staff";
import { finTotalCharges } from "@/lib/server/queries/vehicles";
import { requireRole } from "@/lib/server/session";
import { formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Vue d'ensemble — Auto École Anis" };

const wholeDinars = (amount: number) =>
  `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount).replace(/\s/g, "\u00a0")}\u00a0DT`;

export default async function ManagerOverviewPage() {
  const user = await requireRole("direction");
  const o = getDirectionOverview();
  const k = o.kpis;
  const weekTotal = k.weekDone + k.weekPlanned;

  return (
    <>
      <PageHeader
        eyebrow="Espace gérant"
        title={`Bonjour, ${user.firstName}`}
        description={`${formatDayHeading(o.today)} · voici l'activité de l'auto-école.`}
        actions={
          <>
            <Button href="/agenda" variant="secondary">
              <CalendarDays aria-hidden="true" className="size-4" />
              Agenda
            </Button>
            <Button href="/agenda/nouveau">
              <CalendarPlus aria-hidden="true" className="size-4" />
              Nouveau rendez-vous
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
        <StatTile
          label="Étudiants actifs"
          value={k.activeStudents}
          hint={`${k.newStudents} inscrit${k.newStudents > 1 ? "s" : ""} ce mois-ci`}
          icon={GraduationCap}
          index={0}
        />
        <StatTile
          label="Leçons cette semaine"
          value={weekTotal}
          hint={`${k.weekDone} effectuée${k.weekDone > 1 ? "s" : ""} · ${k.weekAbsent} absence${k.weekAbsent > 1 ? "s" : ""}`}
          icon={CalendarDays}
          index={1}
        />
        <StatTile label="Encaissé ce mois" value={wholeDinars(k.monthRevenue)} hint="Paiements reçus" icon={Wallet} index={2} />
        <StatTile
          label="Reste à encaisser"
          value={wholeDinars(Math.abs(k.outstanding))}
          hint={`${o.debtors.length} étudiant${o.debtors.length > 1 ? "s" : ""} concerné${o.debtors.length > 1 ? "s" : ""}`}
          icon={WalletMinimal}
          highlight={o.debtors.length > 0}
          index={3}
        />
        <StatTile
          label="Charges"
          value={wholeDinars(finTotalCharges())}
          hint="Assurances de l'année, paie brute et carburant depuis janvier"
          icon={Receipt}
          index={4}
        />
        <StatTile
          label="Score code moyen"
          value={k.averageScore == null ? "—" : `${k.averageScore} %`}
          hint="Dernier test de chaque étudiant"
          icon={Target}
          index={5}
        />
        <StatTile
          label="Leçons à valider"
          value={o.toValidateCount}
          hint={o.toValidateCount ? "Terminées sans résultat · voir l'agenda" : "Tout est à jour"}
          icon={ClipboardCheck}
          highlight={o.toValidateCount > 0}
          index={6}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        <Card title="Charge des moniteurs" index={0} watermark={<Users strokeWidth={1.5} />}>
          {o.workload.length > 0 ? (
            <WorkloadChart rows={o.workload} />
          ) : (
            <EmptyState icon={Users} title="Aucun moniteur actif" />
          )}
        </Card>

        <Card
          title="Examens à venir"
          index={1}
          watermark={<Award strokeWidth={1.5} />}
          action={<CardLink href="/agenda" label="Ouvrir l'agenda" />}
        >
          {o.upcomingExams.length > 0 ? (
            <ul className="space-y-3">
              {o.upcomingExams.map((a) => (
                <AppointmentItem key={a.id} appointment={a} perspective="staff" showDate />
              ))}
            </ul>
          ) : (
            <EmptyState icon={Award} title="Aucun examen planifié" />
          )}
        </Card>

        <Card
          title={`Aujourd'hui (${o.todayAppointments.filter((a) => a.status !== "annule").length})`}
          index={2}
          action={<CardLink href="/agenda" label="Voir l'agenda du jour" />}
        >
          {o.todayAppointments.length > 0 ? (
            <ul className="space-y-3">
              {o.todayAppointments.map((a) => (
                <AppointmentItem key={a.id} appointment={a} perspective="staff" />
              ))}
            </ul>
          ) : (
            <EmptyState icon={Coffee} title="Aucun rendez-vous aujourd'hui" />
          )}
        </Card>

        <div className="flex flex-col gap-5 lg:gap-6">
          <Card title="Impayés" index={3} action={<CardLink href="/etudiants" label="Voir tous les étudiants" />}>
            {o.debtors.length > 0 ? (
              <ul className="divide-y divide-white/[0.06]">
                {o.debtors.map((d) => (
                  <li key={d.id}>
                    <Link
                      href={`/etudiants/${d.id}`}
                      className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-white/[0.03]"
                    >
                      <Avatar name={d.name} size="sm" />
                      <span className="flex-1 truncate text-sm font-semibold text-white">{d.name}</span>
                      <span className="text-sm font-bold text-brand tabular-nums">{formatMoney(d.balance)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Wallet} title="Aucun impayé" />
            )}
          </Card>

          <Card title="Activité récente" index={4} watermark={<History strokeWidth={1.5} />}>
            {o.recentActivity.length > 0 ? (
              <ul className="space-y-3">
                {o.recentActivity.map((a) => (
                  <AppointmentItem key={a.id} appointment={a} perspective="staff" showDate />
                ))}
              </ul>
            ) : (
              <EmptyState icon={History} title="Pas encore d'activité" />
            )}
          </Card>
        </div>
      </div>

      <BackupCard last={lastBackup()} today={o.today} index={5} />
    </>
  );
}

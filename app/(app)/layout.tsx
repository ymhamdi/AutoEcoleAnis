import type { ReactNode } from "react";
import { Header } from "@/components/shell/Header";
import { SideNav } from "@/components/shell/SideNav";
import { SCHOOL } from "@/lib/appointments";
import { NAV_BY_ROLE, type NavBadges } from "@/lib/navigation";
import { listAppointments } from "@/lib/server/queries/appointments";
import { countUpcoming } from "@/lib/server/queries/student";
import { countComplianceAlerts } from "@/lib/server/queries/vehicles";
import { requireUser } from "@/lib/server/session";
import type { SessionUser } from "@/lib/types";

// Loads the user for the shell only. Every page and server action performs
// its own role check (layouts don't re-run on client navigation).
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();

  return (
    <>
      <a
        href="#contenu"
        className="sr-only z-50 rounded-lg bg-brand px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Aller au contenu
      </a>

      <Header
        user={user}
        notifications={notificationsFor(user)}
        contact={user.role === "eleve" ? { phone: SCHOOL.phone, phoneHref: SCHOOL.phoneHref } : undefined}
      />

      <div className="mx-auto flex max-w-[1440px] items-start gap-5 px-4 pb-28 pt-6 md:px-6 md:pb-6 md:pt-4 lg:gap-6">
        <main id="contenu" className="min-w-0 flex-1 space-y-6 md:space-y-8 md:pt-4">
          {children}
        </main>
        <SideNav items={NAV_BY_ROLE[user.role]} badges={navBadgesFor(user)} />
      </div>
    </>
  );
}

/** Vehicle documents (Visite Technique + Assurance) expired or to renew within 30 days. */
function navBadgesFor(user: SessionUser): NavBadges {
  if (user.role !== "direction" && user.role !== "secretariat") return {};
  const { count, expired, toRenew } = countComplianceAlerts();
  const label = `Visites techniques et assurances : ${expired} expirée${expired > 1 ? "s" : ""}, ${toRenew} à renouveler`;
  return { "/vehicules": { count, label, critical: expired > 0 } };
}

function notificationsFor(user: SessionUser) {
  if (user.role === "eleve") {
    const count = countUpcoming(user.id, 48);
    return { count, label: count ? `${count} rendez-vous dans les 48 heures` : "Aucun rendez-vous dans les 48 heures" };
  }
  if (user.role === "instructeur") {
    const now = new Date().toISOString();
    const count = listAppointments({ instructorId: user.id, to: now, statuses: ["planifie"] }).filter(
      (a) => a.endsAt <= now,
    ).length;
    return { count, label: count ? `${count} leçon${count > 1 ? "s" : ""} à valider` : "Aucune leçon à valider" };
  }
  return undefined;
}

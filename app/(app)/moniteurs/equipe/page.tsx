import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Pencil, RotateCcw, UserPlus, Users } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { CategoryBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { rowButton } from "@/components/ui/modal-form";
import { PageHeader } from "@/components/ui/PageHeader";
import { SavedNotice } from "@/components/ui/SavedNotice";
import { MANAGED_STAFF, ROLE_LABELS, type StaffRole } from "@/lib/roles";
import { restoreStaff } from "@/lib/server/actions/team";
import { listStaff, type StaffDTO } from "@/lib/server/queries/team";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Équipe — Auto École Anis" };

const GROUPS: Record<StaffRole, string> = { instructeur: "Moniteurs", secretariat: "Secrétariat", direction: "Gérants" };

type TeamPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function TeamPage({ searchParams }: TeamPageProps) {
  const user = await requireRole("secretariat", "direction");
  const { ok } = await searchParams;
  const roles = MANAGED_STAFF[user.role];
  const everyRole = roles.length > 1;
  const staff = listStaff(roles);
  const removed = staff.filter((s) => !s.active);

  return (
    <>
      <PageHeader
        eyebrow="Équipe"
        title={everyRole ? "Comptes de l'équipe" : "Comptes des moniteurs"}
        description={
          everyRole
            ? "Chaque personne se connecte avec son e-mail et son propre mot de passe."
            : "Chaque moniteur se connecte avec son e-mail et son propre mot de passe. Le gérant s'occupe des autres comptes."
        }
        actions={
          <Button href="/moniteurs/equipe/nouveau">
            <UserPlus aria-hidden="true" className="size-4" />
            {everyRole ? "Ajouter une personne" : "Ajouter un moniteur"}
          </Button>
        }
      />
      <SavedNotice
        ok={ok}
        messages={{
          modifie: "Compte mis à jour.",
          retire: "Compte retiré.",
          remis: "Compte remis en service, avec le mot de passe qu'il avait.",
        }}
      />

      {roles.map((role, i) => {
        const members = staff.filter((s) => s.active && s.role === role);
        return (
          <Card key={role} title={`${GROUPS[role]} (${members.length})`} index={i} className="max-w-3xl">
            {members.length === 0 ? (
              <EmptyState icon={Users} title="Aucun compte" />
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {members.map((s) => (
                  <StaffRow key={s.id} staff={s} you={s.id === user.id}>
                    <Button href={`/moniteurs/equipe/${s.id}`} variant="secondary" size="sm">
                      <Pencil aria-hidden="true" className="size-4" />
                      Modifier
                      <span className="sr-only"> {s.name}</span>
                    </Button>
                  </StaffRow>
                ))}
              </ul>
            )}
          </Card>
        );
      })}

      {removed.length > 0 && (
        <Card title={`Comptes retirés (${removed.length})`} index={roles.length} className="max-w-3xl">
          <ul className="divide-y divide-white/[0.06]">
            {removed.map((s) => (
              <StaffRow key={s.id} staff={s} showRole>
                <form action={restoreStaff}>
                  <input type="hidden" name="id" value={s.id} />
                  <button type="submit" className={rowButton}>
                    <RotateCcw aria-hidden="true" className="size-4" />
                    Remettre
                    <span className="sr-only"> {s.name} en service</span>
                  </button>
                </form>
              </StaffRow>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

type StaffRowProps = { staff: StaffDTO; you?: boolean; showRole?: boolean; children: ReactNode };

function StaffRow({ staff: s, you, showRole, children }: StaffRowProps) {
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <Avatar name={s.name} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-white">
          {s.name}
          {you && <span className="font-normal text-zinc-400"> (vous)</span>}
        </p>
        <p className="break-words text-xs text-zinc-400 tabular-nums">
          {[showRole && ROLE_LABELS[s.role], s.email, s.phone].filter(Boolean).join(" · ")}
        </p>
        {s.role === "instructeur" && (
          <p className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Catégories enseignées">
            {s.categories.length > 0 ? (
              s.categories.map((c) => <CategoryBadge key={c} category={c} short />)
            ) : (
              <span className="text-xs text-amber-300">Aucune catégorie : à compléter</span>
            )}
          </p>
        )}
      </div>
      {children}
    </li>
  );
}

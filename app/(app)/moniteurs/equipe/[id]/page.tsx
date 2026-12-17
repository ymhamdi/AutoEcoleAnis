import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StaffForm } from "@/components/team/StaffForm";
import { StaffPasswordCard } from "@/components/team/StaffPasswordCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { RemovalCard } from "@/components/ui/RemovalCard";
import { describeSession } from "@/lib/appointments";
import { MANAGED_STAFF, ROLE_LABELS } from "@/lib/roles";
import { removeStaff } from "@/lib/server/actions/team";
import { listUpcoming } from "@/lib/server/queries/appointments";
import { getStaff } from "@/lib/server/queries/team";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Modifier un compte — Auto École Anis" };

export default async function EditStaffPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("secretariat", "direction");
  const { id } = await params;
  const staff = /^\d+$/.test(id) ? getStaff(Number(id), MANAGED_STAFF[user.role]) : null;
  if (!staff?.active) notFound();

  return (
    <>
      <PageHeader eyebrow="Équipe" title="Modifier le compte" description={`${staff.name} · ${ROLE_LABELS[staff.role]}`} />
      <StaffForm staff={staff} />
      {staff.id === user.id ? (
        <p className="text-sm text-zinc-400">
          C&apos;est votre compte.{" "}
          <Link href="/mot-de-passe" className="font-semibold text-brand hover:text-brand-hover">
            Changer mon mot de passe
          </Link>
        </p>
      ) : (
        <>
          <StaffPasswordCard id={staff.id} name={staff.name} />
          <RemovalCard
            title="Retirer de l'équipe"
            explanation={
              staff.role === "instructeur"
                ? "Cette personne ne pourra plus se connecter ni recevoir de séances. Ses séances passées restent, et sa paie non réglée reste visible dans Moniteurs. Vous pourrez remettre son compte en service."
                : "Cette personne ne pourra plus se connecter. Ce qu'elle a enregistré reste à son nom. Vous pourrez remettre son compte en service."
            }
            submitLabel="Retirer ce compte"
            action={removeStaff}
            field={{ name: "id", value: staff.id }}
            sessions={listUpcoming({ instructorId: staff.id }).map((a) => ({ id: a.id, label: describeSession(a) }))}
            index={2}
          />
        </>
      )}
    </>
  );
}

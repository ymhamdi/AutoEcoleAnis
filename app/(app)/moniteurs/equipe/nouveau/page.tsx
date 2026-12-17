import type { Metadata } from "next";
import { StaffForm } from "@/components/team/StaffForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { MANAGED_STAFF } from "@/lib/roles";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Nouveau compte — Auto École Anis" };

export default async function NewStaffPage() {
  const user = await requireRole("secretariat", "direction");
  const roles = MANAGED_STAFF[user.role];

  return (
    <>
      <PageHeader
        eyebrow="Équipe"
        title={roles.length > 1 ? "Nouveau compte" : "Nouveau moniteur"}
        description={roles.length > 1 ? "Moniteur, secrétariat ou gérant." : undefined}
      />
      <StaffForm roles={roles} />
    </>
  );
}

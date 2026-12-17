import type { Metadata } from "next";
import { PasswordForm } from "@/components/team/PasswordForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Mon mot de passe — Auto École Anis" };

export default async function PasswordPage() {
  const user = await requireRole("direction", "secretariat", "instructeur");

  return (
    <>
      <PageHeader eyebrow="Mon compte" title="Mon mot de passe" description={user.email} />
      <PasswordForm />
    </>
  );
}

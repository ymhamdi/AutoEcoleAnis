import type { Metadata } from "next";
import { NewStudentForm } from "@/components/students/NewStudentForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { toDateKey } from "@/lib/dates";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Nouvel étudiant — Auto École Anis" };

export default async function NewStudentPage() {
  await requireRole("secretariat", "direction");

  return (
    <>
      <PageHeader eyebrow="Dossiers" title="Nouvel étudiant" description="Identité, catégorie de permis et forfait." />
      <NewStudentForm today={toDateKey()} />
    </>
  );
}

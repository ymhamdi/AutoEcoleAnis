import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudentAccessForm } from "@/components/students/StudentAccessForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getStudentIdentity } from "@/lib/server/queries/dossier";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Accès étudiant — Auto École Anis" };

export default async function StudentAccessPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("secretariat", "direction");
  const { id } = await params;
  const student = /^\d+$/.test(id) ? getStudentIdentity(Number(id)) : null;
  if (!student) notFound();

  return (
    <>
      <PageHeader eyebrow="Dossier étudiant" title="Accès à l'espace étudiant" description={student.name} />
      <StudentAccessForm id={student.id} name={student.name} email={student.email} />
    </>
  );
}

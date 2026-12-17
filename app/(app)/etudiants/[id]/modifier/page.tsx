import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudentDossierForm } from "@/components/students/StudentDossierForm";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { getStudentIdentity } from "@/lib/server/queries/dossier";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Modifier le dossier — Auto École Anis" };

export default async function EditStudentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("secretariat", "direction");
  const { id } = await params;
  const student = /^\d+$/.test(id) ? getStudentIdentity(Number(id)) : null;
  if (!student) notFound();

  return (
    <>
      <PageHeader eyebrow="Dossier étudiant" title="Modifier le dossier" description={student.name} />
      <Card title="Identité et permis" index={0} className="max-w-3xl">
        <StudentDossierForm
          initial={{
            id: student.id,
            firstName: student.firstName,
            lastName: student.lastName,
            phone: student.phone ?? "",
            cin: student.cin ?? "",
            category: student.category,
            hoursRequired: student.hoursRequired,
          }}
          cancelHref={`/etudiants/${student.id}`}
        />
      </Card>
    </>
  );
}

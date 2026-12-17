import { DatabaseBackup, Download, TriangleAlert } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { rowButton } from "@/components/ui/modal-form";
import { daysBetween, formatShortDate } from "@/lib/dates";

/** `last`: date key of the latest automatic copy, null before the first one, undefined where none are made. */
export function BackupCard({ last, today, index }: { last: string | null | undefined; today: string; index?: number }) {
  const late = last !== undefined && (last === null || daysBetween(last, today) > 1);
  return (
    <Card
      title="Sauvegardes"
      index={index}
      watermark={<DatabaseBackup strokeWidth={1.5} />}
      action={
        // A plain link: the router must not load the file in advance.
        <a href="/gerant/sauvegarde" download className={rowButton}>
          <Download aria-hidden="true" className="size-4" />
          Télécharger une copie
        </a>
      }
    >
      {last === undefined ? (
        <p className="text-sm text-zinc-300">Pas de copie automatique ici : elles se font sur l&apos;ordinateur de l&apos;école.</p>
      ) : late ? (
        <p role="alert" className="flex items-start gap-2 text-sm font-semibold text-amber-200">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {last ? `La dernière copie automatique date du ${formatShortDate(last)}.` : "Aucune copie automatique n'a encore réussi."} Vérifiez
          l&apos;espace libre sur l&apos;ordinateur de l&apos;école.
        </p>
      ) : (
        <p className="text-sm text-zinc-300">
          Une copie est faite chaque jour sur l&apos;ordinateur de l&apos;école. Dernière copie :{" "}
          <span className="font-semibold text-white tabular-nums">{formatShortDate(last!)}</span>
        </p>
      )}
      <p className="mt-2 text-xs text-zinc-400">
        Téléchargez-en une régulièrement et gardez-la ailleurs, sur une clé USB par exemple. Elle contient tous les dossiers : ne l&apos;envoyez à
        personne.
      </p>
    </Card>
  );
}

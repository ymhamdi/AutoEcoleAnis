import { CircleCheck, CircleDashed } from "lucide-react";
import { CancelledBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Meter } from "@/components/ui/Meter";
import { formatHours, formatShortDate } from "@/lib/dates";
import {
  formatCodeTest,
  RECENT_TESTS,
  STUDENT_DOCUMENT_LABELS,
  STUDENT_DOCUMENTS,
  type CodeTestDTO,
  type ReceivedDocuments,
} from "@/lib/progress";
import { cn } from "@/lib/utils";
import { CancelTestButton, CodeTestButton, DocumentsButton } from "./ProgressModals";

type ProgressCardProps = {
  codeProgress: number; // in %
  codePassed: boolean;
  minutesDone: number;
  hoursRequired: number;
  tests: CodeTestDTO[];
  /** Office view: tests entered by mistake can be cancelled. */
  canCancel: boolean;
  index?: number;
};

/** Code and practical progress, with the Code practice tests behind it. */
export function ProgressCard({ codeProgress, codePassed, minutesDone, hoursRequired, tests, canCancel, index }: ProgressCardProps) {
  const recent = tests.slice(0, RECENT_TESTS);
  const older = tests.slice(RECENT_TESTS);
  const averaged = Math.min(tests.filter((t) => !t.cancelled).length, RECENT_TESTS);
  const average = averaged > 1 ? `Moyenne des ${averaged} derniers tests` : averaged === 1 ? "Un seul test" : "Aucun test enregistré";
  return (
    <Card title="Progression" index={index} action={<CodeTestButton />}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Progress
          label="Code"
          value={`${codeProgress} %`}
          percent={codeProgress}
          detail={codePassed ? "Examen du code réussi" : average}
        />
        <Progress
          label="Pratique"
          value={`${formatHours(minutesDone)} h / ${hoursRequired} h`}
          percent={(minutesDone / (hoursRequired * 60)) * 100}
          detail="Parc et conduite, séances effectuées"
        />
      </div>

      <h3 className="mb-1 mt-6 text-xs font-bold uppercase tracking-[0.14em] text-zinc-500">Tests de code</h3>
      {tests.length === 0 ? (
        <p className="py-2 text-sm text-zinc-500">Aucun test enregistré.</p>
      ) : (
        <TestList tests={recent} canCancel={canCancel} />
      )}
      {older.length > 0 && (
        <details className="mt-1">
          <summary className="cursor-pointer py-2 text-sm font-semibold text-brand hover:text-brand-hover">
            {older.length === 1 ? "1 test plus ancien" : `${older.length} tests plus anciens`}
          </summary>
          <TestList tests={older} canCancel={canCancel} />
        </details>
      )}
    </Card>
  );
}

function Progress({ label, value, percent, detail }: { label: string; value: string; percent: number; detail: string }) {
  return (
    <div>
      <p className="mb-2 flex items-baseline justify-between gap-2 text-sm">
        <span className="text-zinc-300">{label}</span>
        <span className="font-bold text-white tabular-nums">{value}</span>
      </p>
      <Meter value={percent} label={`Progression ${label.toLowerCase()}`} />
      <p className="mt-1.5 text-xs text-zinc-400">{detail}</p>
    </div>
  );
}

function TestList({ tests, canCancel }: { tests: CodeTestDTO[]; canCancel: boolean }) {
  return (
    <ul className="divide-y divide-white/[0.06]">
      {tests.map((t) => (
        <li key={t.id} className="flex min-h-14 items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className={cn("font-semibold tabular-nums", t.cancelled ? "text-zinc-500 line-through" : "text-white")}>
                {formatCodeTest(t)}
              </span>
              {t.cancelled && <CancelledBadge />}
            </p>
            <p className="text-xs text-zinc-400 tabular-nums">{[formatShortDate(t.date), t.recordedBy].filter(Boolean).join(" · ")}</p>
            {t.cancelled && (
              <p className="text-xs text-zinc-400">
                Motif : {t.cancelled.reason}
                {t.cancelled.by && ` (${t.cancelled.by}, ${formatShortDate(t.cancelled.at)})`}
              </p>
            )}
          </div>
          {canCancel && !t.cancelled && <CancelTestButton test={t} />}
        </li>
      ))}
    </ul>
  );
}

/** The papers the student has to hand in. Office only. */
export function DocumentsCard({ documents, index }: { documents: { received: ReceivedDocuments; counted: number }; index?: number }) {
  const { received, counted } = documents;
  // A count from before the list doesn't say which documents are missing.
  const unlisted = counted !== Object.keys(received).length;
  return (
    <Card title="Documents" index={index} action={<DocumentsButton />}>
      <p className="-mt-1 mb-2 text-sm text-zinc-300 tabular-nums">
        {counted}/{STUDENT_DOCUMENTS.length} reçus
      </p>
      {unlisted && (
        <p className="mb-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs text-amber-200">
          {counted === 1 ? "1 document a été compté" : `${counted} documents ont été comptés`} avant cette liste, sans préciser{" "}
          {counted === 1 ? "lequel" : "lesquels"}. Mettez-la à jour.
        </p>
      )}
      <ul className="divide-y divide-white/[0.06]">
        {STUDENT_DOCUMENTS.map((d) => {
          const receivedOn = received[d];
          const Icon = receivedOn ? CircleCheck : CircleDashed;
          return (
            <li key={d} className="flex items-center gap-3 py-2.5 text-sm">
              <Icon aria-hidden="true" className={cn("size-5 shrink-0", receivedOn ? "text-emerald-300" : "text-zinc-500")} />
              <span className="min-w-0 flex-1 text-zinc-200">{STUDENT_DOCUMENT_LABELS[d]}</span>
              <span className="shrink-0 text-xs text-zinc-400 tabular-nums">{receivedOn ? `Reçu le ${formatShortDate(receivedOn)}` : unlisted ? "À préciser" : "Manquant"}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

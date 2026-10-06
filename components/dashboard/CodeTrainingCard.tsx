import type { CSSProperties } from "react";
import { TrendingDown, TrendingUp, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { clampPercent, cn } from "@/lib/utils";

type CodeTrainingCardProps = {
  /** Ring value, 0–100 (e.g. average of the latest test scores). */
  progress: number;
  progressLabel?: string;
  /** Most recent test scores (in %), oldest first. */
  scoreHistory: number[];
  ctaLabel?: string;
  ctaHref?: string;
  index?: number;
};

export function CodeTrainingCard({
  progress,
  scoreHistory,
  progressLabel = "Moyenne des derniers tests",
  ctaLabel = "Pratiquer",
  ctaHref,
  index,
}: CodeTrainingCardProps) {
  const percent = clampPercent(progress);

  return (
    <Card title="Entraînement Code" index={index} watermark={<TriangleAlert strokeWidth={1.5} />}>
      <div className="mb-5 flex flex-1 items-center gap-5 sm:gap-6">
        <ProgressRing
          value={percent}
          label={`${progressLabel} : ${percent} %`}
          strokeWidth={10}
          className="size-24 sm:size-28 xl:size-32"
        >
          <span className="text-2xl font-extrabold text-white tabular-nums sm:text-[1.75rem] xl:text-[2rem]">{percent}%</span>
        </ProgressRing>

        <ScoreHistory scores={scoreHistory} />
      </div>

      <Button href={ctaHref} fullWidth className="mt-auto">
        {ctaLabel}
      </Button>
    </Card>
  );
}

function ScoreHistory({ scores }: { scores: number[] }) {
  if (scores.length === 0) {
    return <p className="text-sm text-zinc-400">Aucun test passé pour le moment.</p>;
  }

  const delta = scores.length > 1 ? scores[scores.length - 1]! - scores[0]! : null;

  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <h3 className="text-sm text-zinc-400">Historique des scores</h3>
        {delta !== null && <TrendBadge delta={delta} />}
      </div>

      <ol
        aria-label="Scores des derniers tests"
        className="mt-3 grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${scores.length}, minmax(0, 1fr))` }}
      >
        {scores.map((score, i) => {
          const isLatest = i === scores.length - 1;
          return (
            <li
              key={i}
              title={`Test ${i + 1} : ${score} %`}
              className="group/score flex cursor-default flex-col items-center gap-2"
            >
              <span className="relative h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <span
                  style={
                    { width: `${clampPercent(score)}%`, animationDelay: `${450 + i * 90}ms` } as CSSProperties
                  }
                  className={cn(
                    "absolute inset-y-0 left-0 origin-left rounded-full transition-colors animate-bar-fill motion-reduce:animate-none",
                    isLatest ? "bg-brand" : "bg-brand/60 group-hover/score:bg-brand",
                  )}
                />
              </span>
              <span
                className={cn(
                  "text-xs tabular-nums transition-colors sm:text-[13px]",
                  isLatest ? "font-bold text-white" : "text-zinc-400 group-hover/score:text-zinc-200",
                )}
              >
                {score}
                <span className="sr-only"> %</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function TrendBadge({ delta }: { delta: number }) {
  const up = delta >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
        up ? "bg-emerald-400/10 text-emerald-300" : "bg-white/[0.06] text-zinc-300",
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
      {up ? "+" : "−"}
      {Math.abs(delta)} pts
    </span>
  );
}

import { CalendarDays, CalendarX2, Car, MapPin } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CardLink } from "@/components/ui/CardLink";
import { formatLongDate, formatTime } from "@/lib/dates";
import type { Lesson } from "@/lib/types";
import { SteeringWheelIcon } from "./icons";

type PlanningCardProps = {
  lesson: Lesson | null;
  ctaLabel?: string;
  ctaHref?: string;
  /** Target of the header chevron. */
  allHref?: string;
  index?: number;
};

export function PlanningCard({ lesson, ctaLabel = "Réserver", ctaHref, allHref = "#planning", index }: PlanningCardProps) {
  return (
    <Card
      title="Planning des cours"
      index={index}
      watermark={<SteeringWheelIcon />}
      action={<CardLink href={allHref} label="Voir tout le planning" />}
    >
      {lesson ? <LessonSummary lesson={lesson} /> : <EmptyLesson />}

      <Button href={ctaHref} fullWidth className="mt-auto">
        {ctaLabel}
      </Button>
    </Card>
  );
}

function LessonSummary({ lesson }: { lesson: Lesson }) {
  return (
    <article
      aria-label="Prochaine leçon de conduite"
      className="rounded-xl border border-white/[0.06] bg-white/[0.035] p-4 transition-colors duration-300 hover:border-brand/30 hover:bg-white/[0.05] mb-5"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand/15 text-brand">
          <CalendarDays aria-hidden="true" className="size-5" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-white sm:text-lg">
            <time dateTime={lesson.start}>{formatLongDate(lesson.start)}</time>
          </p>
          <p className="text-sm text-zinc-400 tabular-nums">
            <time dateTime={lesson.start}>{formatTime(lesson.start)}</time>
            {" – "}
            <time dateTime={lesson.end}>{formatTime(lesson.end)}</time>
          </p>
        </div>
        {lesson.location && (
          <span
            title={lesson.location}
            className="grid size-9 shrink-0 place-items-center rounded-full text-brand transition-colors hover:bg-brand/10"
          >
            <MapPin aria-hidden="true" className="size-5" strokeWidth={2} />
            <span className="sr-only">Lieu : {lesson.location}</span>
          </span>
        )}
      </div>

      <div className="mt-4 flex items-center gap-3 border-t border-white/[0.06] pt-4">
        {lesson.instructor ? (
          <>
            <Avatar name={lesson.instructor.name} src={lesson.instructor.avatarUrl} size="sm" />
            <span className="truncate text-sm font-semibold text-white">{lesson.instructor.name}</span>
          </>
        ) : (
          <span className="text-sm text-zinc-400">Instructeur à confirmer</span>
        )}
        {lesson.vehicle && (
          <>
            <span aria-hidden="true" className="h-5 w-px shrink-0 bg-white/10" />
            <span className="flex min-w-0 items-center gap-2 text-zinc-400">
              <Car aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
              <span className="truncate text-sm">{lesson.vehicle}</span>
            </span>
          </>
        )}
      </div>
    </article>
  );
}

function EmptyLesson() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-white/10 px-4 py-8 text-center mb-5">
      <CalendarX2 aria-hidden="true" className="size-7 text-zinc-500" strokeWidth={1.5} />
      <p className="text-sm font-semibold text-zinc-300">Aucune leçon programmée</p>
      <p className="text-xs text-zinc-400">Réservez votre prochaine séance de conduite.</p>
    </div>
  );
}

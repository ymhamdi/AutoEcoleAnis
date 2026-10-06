import { ChevronRight } from "lucide-react";

type CardLinkProps = {
  href: string;
  label: string;
};

/** Compact chevron link for card headers ("voir tout"). */
export function CardLink({ href, label }: CardLinkProps) {
  return (
    <a
      href={href}
      aria-label={label}
      title={label}
      className="grid size-8 place-items-center rounded-lg text-zinc-400 transition-all hover:bg-white/[0.06] hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand active:scale-95"
    >
      <ChevronRight aria-hidden="true" className="size-5" strokeWidth={2.25} />
    </a>
  );
}

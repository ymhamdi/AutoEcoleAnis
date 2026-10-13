import { clampPercent } from "@/lib/utils";

/** Single ratio against a limit: orange fill on a recessive track. */
export function Meter({ value, label }: { value: number; label: string }) {
  const percent = clampPercent(value);
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="block h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
    >
      <span className="block h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
    </span>
  );
}

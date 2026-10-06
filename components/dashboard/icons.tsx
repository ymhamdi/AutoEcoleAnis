import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const strokeDefaults = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Circular "target" mark with the letter A — Auto École Anis logo. */
export function BrandMark(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" {...strokeDefaults} strokeWidth={3.5} {...props}>
      <circle cx="24" cy="24" r="16" />
      <path d="M17 34 24 15l7 19" />
      <path d="M19.4 27.5h9.2" />
      <path d="M2 27.5h6.3M39.7 27.5H46" />
    </svg>
  );
}

export function SteeringWheelIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...strokeDefaults} {...props}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 14.5V22" />
      <path d="M9.6 11.3 2.3 9.7" />
      <path d="m14.4 11.3 7.3-1.6" />
    </svg>
  );
}

export function RoadIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...strokeDefaults} {...props}>
      <path d="M8.5 2 3 22" />
      <path d="m15.5 2 5.5 20" />
      <path d="M12 3v2.5M12 9.5v3M12 16.5V21" />
    </svg>
  );
}

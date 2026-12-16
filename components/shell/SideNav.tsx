"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  CarFront,
  Fuel,
  HandCoins,
  LayoutDashboard,
  Mail,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { SteeringWheelIcon } from "@/components/dashboard/icons";
import type { NavBadges, NavIconName, NavItem } from "@/lib/navigation";
import { pathInArea } from "@/lib/roles";
import { cn } from "@/lib/utils";

const ICONS: Record<NavIconName, LucideIcon | typeof SteeringWheelIcon> = {
  dashboard: LayoutDashboard,
  calendar: CalendarDays,
  "calendar-plus": CalendarPlus,
  steering: SteeringWheelIcon,
  students: Users,
  vehicles: CarFront,
  payments: HandCoins,
  fuel: Fuel,
  appointments: CalendarCheck,
  mail: Mail,
  library: BookOpen,
  settings: Settings,
};

/** The most specific item whose href matches the current path. */
function activeHref(items: NavItem[], pathname: string) {
  return items
    .filter((item) => !item.soon && pathInArea(pathname, item.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

export function SideNav({ items, badges = {} }: { items: NavItem[]; badges?: NavBadges }) {
  const pathname = usePathname();
  const active = activeHref(items, pathname);
  const mainItems = items.filter((item) => !item.footer);
  const footerItems = items.filter((item) => item.footer);
  // The tab bar has room for six labels: beyond that, pages not built yet are left out.
  const tabItems = items.length > 6 ? items.filter((item) => !item.soon) : items;

  return (
    <>
      {/* Tablet & desktop: vertical rail on the right */}
      <nav
        aria-label="Navigation principale"
        className="sticky top-24 hidden h-[calc(100dvh-7rem)] max-h-[52rem] w-24 shrink-0 animate-fade-up flex-col overflow-y-auto rounded-2xl border border-white/[0.06] bg-panel/80 py-2 backdrop-blur-sm [animation-delay:200ms] motion-reduce:animate-none md:flex lg:w-32 xl:w-36"
      >
        <ul>
          {mainItems.map((item) => (
            <li
              key={item.href}
              className="relative after:absolute after:inset-x-4 after:bottom-0 after:h-px after:bg-white/[0.06] last:after:hidden"
            >
              <RailItem item={item} active={active === item.href} badge={badges[item.href]} />
            </li>
          ))}
        </ul>
        <ul className="mt-auto border-t border-white/[0.06] pt-1">
          {footerItems.map((item) => (
            <li key={item.href}>
              <RailItem item={item} active={active === item.href} badge={badges[item.href]} />
            </li>
          ))}
        </ul>
      </nav>

      {/* Mobile: bottom tab bar */}
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-canvas/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${tabItems.length}, minmax(0, 1fr))` }}>
          {tabItems.map((item) => (
            <li key={item.href}>
              <TabItem item={item} active={active === item.href} badge={badges[item.href]} />
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

type ItemProps = { item: NavItem; active: boolean; badge?: NavBadges[string] };

/** Alert count on a nav item: red when something has already expired, amber otherwise. */
function CountBadge({ badge, className }: { badge: NavBadges[string]; className: string }) {
  if (badge.count === 0) return null;
  return (
    <span
      title={badge.label}
      className={cn(
        "absolute grid min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-bold leading-[18px] tabular-nums ring-2 ring-canvas",
        badge.critical ? "bg-red-600 text-white" : "bg-amber-400 text-black",
        className,
      )}
    >
      <span aria-hidden="true">{badge.count}</span>
      <span className="sr-only">{badge.label}</span>
    </span>
  );
}

function RailItem({ item, active, badge }: ItemProps) {
  const Icon = ICONS[item.icon];
  const classes = cn(
    "group relative flex w-full flex-col items-center gap-2 px-2 py-5 text-center transition-colors duration-200",
    "focus-visible:bg-white/[0.05] focus-visible:outline-none",
    item.soon ? "cursor-not-allowed" : active ? "bg-brand/[0.06]" : "hover:bg-white/[0.035]",
  );

  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-0 top-1/2 h-10 w-1 -translate-y-1/2 rounded-r-full bg-brand transition-all duration-300",
          active
            ? "scale-y-100 opacity-100 shadow-[0_0_12px_rgb(255_91_0/0.8)]"
            : "scale-y-0 opacity-0 group-hover:scale-y-50 group-hover:opacity-60",
          item.soon && "hidden",
        )}
      />
      <Icon
        aria-hidden="true"
        strokeWidth={1.5}
        className={cn(
          "size-7 text-brand transition-all duration-200",
          item.soon
            ? "opacity-35"
            : active
              ? "scale-110"
              : "opacity-80 group-hover:-translate-y-0.5 group-hover:opacity-100",
        )}
      />
      <span
        className={cn(
          "text-xs font-medium leading-tight transition-colors lg:text-[13px]",
          item.soon ? "text-zinc-500" : active ? "text-white" : "text-zinc-400 group-hover:text-zinc-100",
        )}
      >
        {item.label}
      </span>
      {badge && <CountBadge badge={badge} className="left-1/2 top-3 translate-x-2" />}
      {item.soon && (
        <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-zinc-400">Bientôt</span>
      )}
    </>
  );

  if (item.soon) {
    return (
      <span aria-disabled="true" title="Bientôt disponible" className={classes}>
        {content}
      </span>
    );
  }

  return (
    <Link href={item.href} aria-current={active ? "page" : undefined} className={classes}>
      {content}
    </Link>
  );
}

function TabItem({ item, active, badge }: ItemProps) {
  const Icon = ICONS[item.icon];
  const classes = cn(
    "relative flex w-full flex-col items-center gap-1 px-1 pb-2 pt-2.5 transition-colors duration-200",
    "focus-visible:bg-white/[0.05] focus-visible:outline-none",
    item.soon ? "text-zinc-600" : active ? "text-brand" : "text-zinc-400 hover:text-zinc-100 active:scale-95",
  );

  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-1/4 top-0 h-0.5 rounded-b-full bg-brand transition-opacity",
          active ? "opacity-100" : "opacity-0",
        )}
      />
      <Icon aria-hidden="true" className="size-[22px]" strokeWidth={active ? 2 : 1.75} />
      <span className={cn("max-w-full truncate text-[10px] font-medium", active && "text-white")}>
        {item.shortLabel}
      </span>
      {badge && <CountBadge badge={badge} className="left-1/2 top-1 translate-x-1.5" />}
    </>
  );

  if (item.soon) {
    return (
      <span aria-disabled="true" title={`${item.label} — bientôt disponible`} className={classes}>
        {content}
      </span>
    );
  }

  return (
    <Link href={item.href} aria-current={active ? "page" : undefined} className={classes}>
      {content}
    </Link>
  );
}

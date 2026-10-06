"use client";

import { useState } from "react";
import { BookOpen, FileBadge, Mail, Settings, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type NavId = "instructeurs" | "messagerie" | "bibliotheque" | "examens" | "parametres";

type NavItem = {
  id: NavId;
  label: string;
  /** Label used in the compact mobile tab bar. */
  shortLabel: string;
  icon: LucideIcon;
  /** Footer items are pinned to the bottom of the rail. */
  footer?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { id: "instructeurs", label: "Mes Instructeurs", shortLabel: "Instructeurs", icon: Users },
  { id: "messagerie", label: "Messagerie", shortLabel: "Messagerie", icon: Mail },
  { id: "bibliotheque", label: "Bibliothèque", shortLabel: "Bibliothèque", icon: BookOpen },
  { id: "examens", label: "Examens", shortLabel: "Examens", icon: FileBadge },
  { id: "parametres", label: "Paramètres", shortLabel: "Paramètres", icon: Settings, footer: true },
];

type SideNavProps = {
  initialActive?: NavId;
};

export function SideNav({ initialActive = "instructeurs" }: SideNavProps) {
  const [active, setActive] = useState<NavId>(initialActive);

  const mainItems = NAV_ITEMS.filter((item) => !item.footer);
  const footerItems = NAV_ITEMS.filter((item) => item.footer);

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
              key={item.id}
              className="relative after:absolute after:inset-x-4 after:bottom-0 after:h-px after:bg-white/[0.06] last:after:hidden"
            >
              <RailItem item={item} active={active === item.id} onSelect={setActive} />
            </li>
          ))}
        </ul>
        <ul className="mt-auto border-t border-white/[0.06] pt-1">
          {footerItems.map((item) => (
            <li key={item.id}>
              <RailItem item={item} active={active === item.id} onSelect={setActive} />
            </li>
          ))}
        </ul>
      </nav>

      {/* Mobile: bottom tab bar */}
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-canvas/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {NAV_ITEMS.map((item) => (
            <li key={item.id}>
              <TabItem item={item} active={active === item.id} onSelect={setActive} />
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

type ItemProps = {
  item: NavItem;
  active: boolean;
  onSelect: (id: NavId) => void;
};

function RailItem({ item, active, onSelect }: ItemProps) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={() => onSelect(item.id)}
      className={cn(
        "group relative flex w-full flex-col items-center gap-2 px-2 py-5 text-center transition-colors duration-200",
        "focus-visible:bg-white/[0.05] focus-visible:outline-none",
        active ? "bg-brand/[0.06]" : "hover:bg-white/[0.035]",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-0 top-1/2 h-10 w-1 -translate-y-1/2 rounded-r-full bg-brand transition-all duration-300",
          active
            ? "scale-y-100 opacity-100 shadow-[0_0_12px_rgb(255_91_0/0.8)]"
            : "scale-y-0 opacity-0 group-hover:scale-y-50 group-hover:opacity-60",
        )}
      />
      <Icon
        aria-hidden="true"
        strokeWidth={1.5}
        className={cn(
          "size-7 text-brand transition-all duration-200",
          active ? "scale-110" : "opacity-80 group-hover:-translate-y-0.5 group-hover:opacity-100",
        )}
      />
      <span
        className={cn(
          "text-xs font-medium leading-tight transition-colors lg:text-[13px]",
          active ? "text-white" : "text-zinc-400 group-hover:text-zinc-100",
        )}
      >
        {item.label}
      </span>
    </button>
  );
}

function TabItem({ item, active, onSelect }: ItemProps) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={() => onSelect(item.id)}
      className={cn(
        "relative flex w-full flex-col items-center gap-1 px-1 pb-2 pt-2.5 transition-colors duration-200 active:scale-95",
        "focus-visible:bg-white/[0.05] focus-visible:outline-none",
        active ? "text-brand" : "text-zinc-400 hover:text-zinc-100",
      )}
    >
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
    </button>
  );
}

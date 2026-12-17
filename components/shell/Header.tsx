import Link from "next/link";
import { Bell, KeyRound, LogOut, Phone } from "lucide-react";
import { BrandMark } from "@/components/dashboard/icons";
import { Avatar } from "@/components/ui/Avatar";
import { formatDayHeading, toDateKey } from "@/lib/dates";
import { ROLE_HOME, ROLE_LABELS } from "@/lib/roles";
import { logout } from "@/lib/server/actions/auth";
import type { SessionUser } from "@/lib/types";

type HeaderProps = {
  user: SessionUser;
  /** Badge on the bell; omit to hide the bell. */
  notifications?: { count: number; label: string };
  /** School contact shown to students. */
  contact?: { phone: string; phoneHref: string };
};

function Divider({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`h-10 w-px shrink-0 bg-white/[0.08] ${className}`} />;
}

export function Header({ user, notifications, contact }: HeaderProps) {
  const hasUnread = (notifications?.count ?? 0) > 0;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-canvas/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 md:h-20 md:gap-5 md:px-6">
        {/* Brand */}
        <Link
          href={ROLE_HOME[user.role]}
          aria-label="Auto École Anis — accueil"
          className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <BrandMark className="size-9 text-brand transition-transform duration-500 group-hover:rotate-[360deg] motion-reduce:transition-none md:size-11" />
          <span className="text-[15px] font-extrabold leading-[1.1] text-brand md:text-[17px]">
            Auto École
            <br />
            Anis
          </span>
        </Link>

        <Divider className="hidden md:block" />

        {/* Profile + notifications */}
        <div className="ml-auto flex items-center gap-1 md:ml-0 md:gap-3">
          <div className="flex items-center gap-3 rounded-full p-0.5 sm:pr-2">
            <Avatar name={user.name} />
            <span className="hidden leading-tight sm:block">
              <span className="block text-[15px] font-semibold text-white">{user.firstName}</span>
              <span className="block text-xs font-medium text-brand">{ROLE_LABELS[user.role]}</span>
            </span>
          </div>

          {notifications && (
            <span
              role="status"
              aria-label={notifications.label}
              title={notifications.label}
              className="group relative grid size-10 place-items-center rounded-full text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white md:size-11"
            >
              <Bell
                aria-hidden="true"
                className="size-[22px] origin-top group-hover:animate-wiggle motion-reduce:animate-none"
                strokeWidth={1.75}
              />
              {hasUnread && (
                <span className="absolute right-1.5 top-1 grid min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] font-bold leading-[18px] text-white ring-2 ring-canvas">
                  {notifications.count > 9 ? "9+" : notifications.count}
                </span>
              )}
            </span>
          )}
        </div>

        {contact ? (
          <>
            <Divider className="hidden lg:block" />
            <div className="hidden leading-tight lg:block">
              <p className="text-xs font-medium text-zinc-400">Contact</p>
              <p className="text-xl font-bold tracking-wide text-white tabular-nums">{contact.phone}</p>
            </div>
          </>
        ) : (
          <>
            <Divider className="hidden lg:block" />
            <p className="hidden text-sm font-medium text-zinc-400 lg:block">{formatDayHeading(toDateKey())}</p>
          </>
        )}

        <div className="hidden flex-1 md:block" />

        {contact && (
          <a
            href={contact.phoneHref}
            aria-label={`Appeler l'auto-école au ${contact.phone}`}
            className="group inline-flex size-10 shrink-0 items-center justify-center gap-2.5 rounded-full bg-brand text-white shadow-[0_10px_24px_-10px_rgb(255_91_0/0.8)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-[0_14px_30px_-10px_rgb(255_91_0/0.9)] active:translate-y-0 active:scale-95 active:bg-brand-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:h-11 sm:w-auto sm:rounded-xl sm:px-5 md:h-12 md:px-6"
          >
            <Phone aria-hidden="true" className="size-[18px] fill-current transition-transform group-hover:-rotate-12" strokeWidth={0} />
            <span className="hidden text-base font-bold tracking-wide tabular-nums sm:inline md:text-lg">{contact.phone}</span>
          </a>
        )}

        {user.role !== "eleve" && (
          <Link
            href="/mot-de-passe"
            aria-label="Mon mot de passe"
            title="Mon mot de passe"
            className="grid size-10 shrink-0 place-items-center rounded-full border border-white/[0.08] text-zinc-400 transition-all hover:border-brand/40 hover:bg-brand/10 hover:text-brand active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand md:size-11"
          >
            <KeyRound aria-hidden="true" className="size-[18px]" strokeWidth={2} />
          </Link>
        )}

        <form action={logout}>
          <button
            type="submit"
            aria-label="Se déconnecter"
            title="Se déconnecter"
            className="grid size-10 place-items-center rounded-full border border-white/[0.08] text-zinc-400 transition-all hover:border-brand/40 hover:bg-brand/10 hover:text-brand active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand md:size-11"
          >
            <LogOut aria-hidden="true" className="size-[18px]" strokeWidth={2} />
          </button>
        </form>
      </div>
    </header>
  );
}

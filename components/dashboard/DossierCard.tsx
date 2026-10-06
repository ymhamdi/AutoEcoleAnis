import Link from "next/link";
import { ClipboardList, Clock, FileText, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/Card";
import type { DossierTile, DossierTileId } from "@/lib/types";
import { RoadIcon } from "./icons";

const TILE_ICONS: Record<DossierTileId, LucideIcon> = {
  documents: FileText,
  heures: Clock,
  evaluations: ClipboardList,
};

type DossierCardProps = {
  tiles: DossierTile[];
  index?: number;
};

export function DossierCard({ tiles, index }: DossierCardProps) {
  return (
    <Card title="Mon Dossier Élève" index={index} watermark={<RoadIcon />}>
      <ul className="grid flex-1 grid-cols-3 gap-2.5 sm:gap-3">
        {tiles.map((tile) => {
          const Icon = TILE_ICONS[tile.id];
          return (
            <li key={tile.id}>
              <Link
                href={tile.href ?? `#${tile.id}`}
                className="group flex h-full flex-col items-center justify-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.035] px-2 py-4 text-center transition-all duration-200 hover:-translate-y-1 hover:border-brand/40 hover:bg-brand/[0.07] hover:shadow-[0_12px_24px_-14px_rgb(255_91_0/0.6)] active:translate-y-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:py-5"
              >
                <Icon
                  aria-hidden="true"
                  className="size-7 text-brand transition-transform duration-200 group-hover:scale-110 sm:size-8"
                  strokeWidth={1.75}
                />
                <span className="text-xs font-medium leading-snug text-zinc-300 transition-colors group-hover:text-white sm:text-sm">
                  {tile.label}
                </span>
                {tile.detail && (
                  <span className="text-[11px] font-semibold text-brand tabular-nums sm:text-xs">{tile.detail}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

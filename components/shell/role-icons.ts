import { CalendarDays, Car, ChartColumn, GraduationCap, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/roles";

export const ROLE_ICONS: Record<Role, LucideIcon> = {
  direction: ChartColumn,
  secretariat: CalendarDays,
  instructeur: Car,
  eleve: GraduationCap,
};

import type { Role } from "./roles";

// Icon names are mapped to components inside the client SideNav
// (components can't be passed from server to client as props).
export type NavIconName =
  | "dashboard"
  | "calendar"
  | "calendar-plus"
  | "steering"
  | "students"
  | "appointments"
  | "mail"
  | "library"
  | "settings";

export type NavItem = {
  href: string;
  label: string;
  /** Compact label for the mobile tab bar. */
  shortLabel: string;
  icon: NavIconName;
  /** Pinned to the bottom of the rail. */
  footer?: boolean;
  /** Not built yet: rendered disabled with a "Bientôt" tag. */
  soon?: boolean;
};

const messagerie: NavItem = { href: "/messagerie", label: "Messagerie", shortLabel: "Messages", icon: "mail", soon: true };
const parametres: NavItem = { href: "/parametres", label: "Paramètres", shortLabel: "Réglages", icon: "settings", footer: true, soon: true };

export const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  direction: [
    { href: "/gerant", label: "Vue d'ensemble", shortLabel: "Accueil", icon: "dashboard" },
    { href: "/agenda", label: "Agenda", shortLabel: "Agenda", icon: "calendar" },
    { href: "/etudiants", label: "Étudiants", shortLabel: "Étudiants", icon: "students" },
    messagerie,
    parametres,
  ],
  secretariat: [
    { href: "/agenda", label: "Agenda", shortLabel: "Agenda", icon: "calendar" },
    { href: "/agenda/nouveau", label: "Nouveau rendez-vous", shortLabel: "Nouveau", icon: "calendar-plus" },
    { href: "/etudiants", label: "Étudiants", shortLabel: "Étudiants", icon: "students" },
    messagerie,
    parametres,
  ],
  instructeur: [
    { href: "/planning", label: "Mon planning", shortLabel: "Planning", icon: "steering" },
    { href: "/etudiants", label: "Mes étudiants", shortLabel: "Étudiants", icon: "students" },
    messagerie,
    parametres,
  ],
  eleve: [
    { href: "/etudiant", label: "Tableau de bord", shortLabel: "Accueil", icon: "dashboard" },
    { href: "/etudiant/rendez-vous", label: "Mes rendez-vous", shortLabel: "Rendez-vous", icon: "appointments" },
    messagerie,
    { href: "/bibliotheque", label: "Bibliothèque", shortLabel: "Biblio.", icon: "library", soon: true },
    parametres,
  ],
};

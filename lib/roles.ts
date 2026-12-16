export const ROLES = ["direction", "secretariat", "instructeur", "eleve"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  direction: "Gérant",
  secretariat: "Secrétariat",
  instructeur: "Moniteur",
  eleve: "Étudiant",
};

/** Landing page after login, per role. */
export const ROLE_HOME: Record<Role, string> = {
  direction: "/gerant",
  secretariat: "/agenda",
  instructeur: "/planning",
  eleve: "/etudiant",
};

/** Route prefixes each role may open. Pages still enforce this server-side. */
export const ROLE_AREAS: Record<Role, string[]> = {
  direction: ["/gerant", "/agenda", "/etudiants", "/moniteurs", "/paiements", "/vehicules"],
  secretariat: ["/agenda", "/etudiants", "/moniteurs", "/paiements", "/vehicules"],
  instructeur: ["/planning", "/etudiants", "/carburant", "/ma-paie"],
  eleve: ["/etudiant"],
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** Segment-aware prefix match: "/etudiant" matches "/etudiant/rendez-vous" but not "/etudiants". */
export function pathInArea(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function canAccessPath(role: Role, pathname: string) {
  return ROLE_AREAS[role].some((prefix) => pathInArea(pathname, prefix));
}

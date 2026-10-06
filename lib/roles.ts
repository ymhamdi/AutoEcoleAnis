export const ROLES = ["direction", "secretariat", "instructeur", "eleve"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  direction: "Direction",
  secretariat: "Secrétariat",
  instructeur: "Instructeur",
  eleve: "Élève",
};

/** Landing page after login, per role. */
export const ROLE_HOME: Record<Role, string> = {
  direction: "/direction",
  secretariat: "/agenda",
  instructeur: "/planning",
  eleve: "/eleve",
};

/** Route prefixes each role may open. Pages still enforce this server-side. */
export const ROLE_AREAS: Record<Role, string[]> = {
  direction: ["/direction", "/agenda", "/eleves"],
  secretariat: ["/agenda", "/eleves"],
  instructeur: ["/planning", "/eleves"],
  eleve: ["/eleve"],
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** Segment-aware prefix match: "/eleve" matches "/eleve/rendez-vous" but not "/eleves". */
export function pathInArea(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function canAccessPath(role: Role, pathname: string) {
  return ROLE_AREAS[role].some((prefix) => pathInArea(pathname, prefix));
}

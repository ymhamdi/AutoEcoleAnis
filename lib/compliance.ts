// Expiry of a vehicle's documents (Visite Technique, Assurance). Everything is
// compared as local calendar days ("YYYY-MM-DD" keys from lib/dates), never as
// timestamps: a document is still valid on its expiry day, with 0 days left.
import { daysBetween } from "./dates";

export const COMPLIANCE_STATUSES = ["valide", "a_renouveler", "expiree", "non_renseignee"] as const;
export type ComplianceStatus = (typeof COMPLIANCE_STATUSES)[number];

export const COMPLIANCE_LABELS: Record<ComplianceStatus, string> = {
  valide: "Valide",
  a_renouveler: "À renouveler",
  expiree: "Expirée",
  non_renseignee: "Non renseignée",
};

/** Days left at or under which a document must be renewed. */
export const RENEWAL_WINDOW_DAYS = 30;

export type Compliance = {
  status: ComplianceStatus;
  /** Days left: 0 on the expiry day, negative once expired, null when not recorded. */
  days: number | null;
};

export function getCompliance(expiration: string | null, today: string): Compliance {
  if (!expiration) return { status: "non_renseignee", days: null };
  const days = daysBetween(today, expiration);
  if (days < 0) return { status: "expiree", days };
  return { status: days <= RENEWAL_WINDOW_DAYS ? "a_renouveler" : "valide", days };
}

/** Whether a recorded document has run out on the given day. Not recorded is not "expired". */
export function isExpiredOn(expiration: string | null, day: string) {
  return expiration !== null && daysBetween(day, expiration) < 0;
}

/** "184 jours restants", "Expire aujourd'hui · 0 jour restant", "Expirée depuis 3 jours" */
export function describeDaysLeft({ days }: Compliance): string | null {
  if (days === null) return null;
  const count = Math.abs(days);
  const unit = count > 1 ? "jours" : "jour";
  if (days < 0) return `Expirée depuis ${count} ${unit}`;
  if (days === 0) return "Expire aujourd'hui · 0 jour restant";
  return `${count} ${unit} restant${count > 1 ? "s" : ""}`;
}

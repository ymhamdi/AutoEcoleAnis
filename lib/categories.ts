// Licence categories taught by the school. A student trains on vehicles of
// their own category only (BH = category B on the adapted vehicle).
export const LICENSE_CATEGORIES = ["B", "BH", "C", "CE", "D"] as const;
export type LicenseCategory = (typeof LICENSE_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<LicenseCategory, string> = {
  B: "Tourisme B",
  BH: "Tourisme B — véhicule adapté",
  C: "Poids lourd C",
  CE: "Semi-remorque CE",
  D: "Bus D",
};

export const CATEGORY_SHORT_LABELS: Record<LicenseCategory, string> = {
  B: "B",
  BH: "B adapté",
  C: "C",
  CE: "CE",
  D: "D",
};

/** Heavy-vehicle categories (paid at the higher instructor rate). */
export const HEAVY_CATEGORIES: readonly LicenseCategory[] = ["C", "CE", "D"];

export function isCategory(value: unknown): value is LicenseCategory {
  return typeof value === "string" && (LICENSE_CATEGORIES as readonly string[]).includes(value);
}

export const TRANSMISSION_LABELS = { manuelle: "Manuelle", automatique: "Automatique" } as const;
export type Transmission = keyof typeof TRANSMISSION_LABELS;

/** "261tu4821" → "261 TU 4821", with its registration series. Other formats are kept as typed. */
export function parsePlate(input: string): { plate: string; serie: string | null } {
  const plate = input.toUpperCase().replace(/\s+/g, " ").trim();
  const match = /^(\d{1,3}) ?TU ?(\d{1,4})$/.exec(plate);
  return match ? { plate: `${match[1]} TU ${match[2]}`, serie: match[1]! } : { plate, serie: null };
}

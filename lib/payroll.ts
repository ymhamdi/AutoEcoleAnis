// Instructor pay rules. Only completed Code, Parc and Conduite sessions are paid
// (not exams), one calendar month at a time.
import type { Phase } from "./appointments";
import { HEAVY_CATEGORIES, type LicenseCategory } from "./categories";
import type { Ref } from "./types";

/** Hourly rates in DT: the category of each session decides, not the instructor. */
export const TAUX_HORAIRE = { standard: 7, lourd: 8 } as const;

/** Code is always paid at the standard rate, whatever licence the students prepare. */
export function tauxHoraire(kind: Phase, category: LicenseCategory): number {
  return kind !== "code" && HEAVY_CATEGORIES.includes(category) ? TAUX_HORAIRE.lourd : TAUX_HORAIRE.standard;
}

/** One paid session. A group Code class is a single line, however many students attended. */
export type PayLine = {
  kind: Phase;
  startsAt: string; // ISO
  endsAt: string; // ISO
  category: LicenseCategory;
  minutes: number;
  /** DT per hour. */
  rate: number;
  /** DT. */
  amount: number;
  /** Completed after its own month was settled: paid with this one instead. */
  late: boolean;
};

export type AdvanceDTO = {
  id: number;
  amount: number; // DT
  date: string; // date key
  recordedBy: string | null;
  cancelled: { at: string; by: string | null; reason: string } | null;
};

export type SettlementDTO = {
  id: number;
  instructor: Ref;
  month: string; // "2026-12"
  minutes: number;
  gross: number;
  net: number;
  settledAt: string; // ISO
  settledBy: string | null;
  cancelled: { at: string; by: string | null; reason: string } | null;
};

/** An instructor's pay for one month: live figures, or the recorded ones once settled. Amounts in DT. */
export type PayrollMonth = {
  instructor: Ref;
  month: string;
  lines: PayLine[];
  minutesByPhase: Record<Phase, number>;
  byRate: { rate: number; minutes: number; amount: number }[];
  gross: number;
  late: { minutes: number; amount: number };
  /**
   * Advances of the month, plus those given in a month that was settled already.
   * Cancelled ones are listed (flagged) but not counted.
   */
  advances: AdvanceDTO[];
  advancesTotal: number;
  /** Advances beyond the pay of the previous settlement, deducted here. */
  carriedIn: number;
  net: number;
  /** Advances beyond this month's pay, left for the next one. */
  carriedOut: number;
  /** Past sessions of the month with no result yet: unpaid until they are marked done. */
  toValidate: number;
  /** Earlier month that must be settled first. */
  blockedBy: string | null;
  settlement: (SettlementDTO & { isLast: boolean }) | null;
  /** Later months are settled already, this one had nothing to pay. */
  closed: boolean;
};

/** Net pay never goes below zero: what is left of the advances moves to the next month. */
export function netAfterDeductions(gross: number, deductions: number) {
  return { net: Math.max(0, gross - deductions), carriedOut: Math.max(0, deductions - gross) };
}

/** What the user saw when settling: the server refuses to record anything else. */
export function settlementKey(p: PayrollMonth) {
  return [p.lines.length, p.gross, p.advancesTotal, p.carriedIn, p.net].join("|");
}

/** Something to record for this month: pay, advances or a remainder to deduct. */
export function canSettle(p: PayrollMonth) {
  return !p.settlement && !p.closed && !p.blockedBy && (p.lines.length > 0 || p.advancesTotal > 0);
}

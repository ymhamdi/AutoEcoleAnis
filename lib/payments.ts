// How a student's payment (avance) was made.
export const PAYMENT_MODES = ["especes", "cheque", "virement", "carte"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  especes: "Espèces",
  cheque: "Chèque",
  virement: "Virement bancaire",
  carte: "Carte bancaire",
};

/** Label of the ledger line, same wording as the payments already on record. */
export const PAYMENT_LEDGER_LABELS: Record<PaymentMode, string> = {
  ...PAYMENT_MODE_LABELS,
  especes: "Versement espèces",
};

export function isPaymentMode(value: unknown): value is PaymentMode {
  return typeof value === "string" && (PAYMENT_MODES as readonly string[]).includes(value);
}

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function clampPercent(value: number) {
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** "-1 500,00 DT" / "+1 470,00 DT" */
export function formatMoney(
  amount: number,
  currency = "DT",
  { signed = false }: { signed?: boolean } = {},
) {
  const formatted = new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: signed ? "exceptZero" : "auto",
  })
    .format(amount)
    // The webfont subset has no U+202F glyph; a regular no-break space renders consistently.
    .replace(/\u202f/g, "\u00a0");
  return `${formatted}\u00a0${currency}`;
}

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function initials(name: string) {
  return name
    .replace(/\./g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

export function fullName(firstName: string, lastName: string) {
  return `${firstName} ${lastName}`.trim();
}

/** "Jean Perrin" → "Jean P." */
export function shortName(firstName: string, lastName: string) {
  return lastName ? `${firstName} ${lastName.charAt(0)}.` : firstName;
}

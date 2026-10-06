export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function clampPercent(value: number) {
  return Math.min(100, Math.max(0, value));
}

const TIME_ZONE = "Africa/Tunis";

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: TIME_ZONE,
});

const shortDateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: TIME_ZONE,
});

const timeFormatter = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

/** "16 mars 2024" */
export function formatLongDate(iso: string) {
  return dateFormatter.format(new Date(iso));
}

/** "08/07/2023" */
export function formatShortDate(iso: string) {
  return shortDateFormatter.format(new Date(iso));
}

/** "18:00" */
export function formatTime(iso: string) {
  return timeFormatter.format(new Date(iso));
}

/** "-1 500,00 DT" / "+1 470,00 DT" */
export function formatMoney(
  amount: number,
  currency: string,
  { signed = false }: { signed?: boolean } = {},
) {
  const formatted = new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(amount);
  return `${formatted} ${currency}`;
}

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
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

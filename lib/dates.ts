// All scheduling happens in the school's local time. Timestamps are stored as
// UTC ISO strings; "date keys" (YYYY-MM-DD) and "HH:MM" strings are local.
export const TIME_ZONE = "Africa/Tunis";

const pad = (n: number) => String(n).padStart(2, "0");

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function zonedParts(date: Date) {
  const parts = Object.fromEntries(partsFormatter.formatToParts(date).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

function zoneOffsetMs(date: Date) {
  const p = zonedParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - (date.getTime() - date.getMilliseconds());
}

/** Local date key + "HH:MM" → UTC Date. */
export function zonedTimeToUtc(dateKey: string, time: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y!, m! - 1, d!, hh!, mm!);
  const offset = zoneOffsetMs(new Date(guess));
  const result = guess - offset;
  // Re-check in case the guess straddled an offset change.
  const corrected = zoneOffsetMs(new Date(result));
  return new Date(corrected === offset ? result : guess - corrected);
}

/** UTC Date → local "YYYY-MM-DD". */
export function toDateKey(date: Date = new Date()): string {
  const p = zonedParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** UTC Date → local "HH:MM". */
export function toTimeKey(date: Date): string {
  const p = zonedParts(date);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, d!));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m! - 1 && date.getUTCDate() === d;
}

export function isTimeKey(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

export function isMonthKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** "2026-12" + 1 → "2027-01" */
export function addMonths(monthKey: string, months: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1 + months, 1)).toISOString().slice(0, 7);
}

/** Whole calendar days from one date key to another (negative when `toKey` is earlier). */
export function daysBetween(fromKey: string, toKey: string): number {
  const dayNumber = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return Date.UTC(y!, m! - 1, d!) / 86_400_000;
  };
  return dayNumber(toKey) - dayNumber(fromKey);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayIndex(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return (new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay() + 6) % 7;
}

export function startOfWeek(dateKey: string): string {
  return addDays(dateKey, -weekdayIndex(dateKey));
}

/** UTC ISO bounds [start, end) of a local day range. */
export function utcRange(fromKey: string, toKeyExclusive: string) {
  return {
    start: zonedTimeToUtc(fromKey, "00:00").toISOString(),
    end: zonedTimeToUtc(toKeyExclusive, "00:00").toISOString(),
  };
}

export function minutesBetween(startIso: string, endIso: string) {
  return Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60_000);
}

// ---------------------------------------------------------------------------
// Formatting (fr-FR)

const longDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: TIME_ZONE });
const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TIME_ZONE });
const time = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
const weekdayLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE });
const weekdayShort = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" });
const dayHeading = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const dayMonth = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

const keyToNoonUtc = (dateKey: string) => {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!, 12));
};
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "16 mars 2024" */
export const formatLongDate = (iso: string) => longDate.format(new Date(iso));
/** "08/07/2023" */
export const formatShortDate = (iso: string) => shortDate.format(new Date(iso));
/** "18:00" */
export const formatTime = (iso: string) => time.format(new Date(iso));
/** "18:00 – 20:00" */
export const formatTimeRange = (startIso: string, endIso: string) => `${formatTime(startIso)} – ${formatTime(endIso)}`;
/** "Samedi 16 mars" (from an ISO instant) */
export const formatWeekdayDate = (iso: string) => capitalize(weekdayLong.format(new Date(iso)));
/** "Mardi 6 octobre" (from a date key) */
export const formatDayHeading = (dateKey: string) => capitalize(dayHeading.format(keyToNoonUtc(dateKey)));
/** "lun." */
export const formatWeekdayShort = (dateKey: string) => weekdayShort.format(keyToNoonUtc(dateKey));
/** "6 oct." */
export const formatDayMonth = (dateKey: string) => dayMonth.format(keyToNoonUtc(dateKey));

/** "2 h", "1 h 30" */
export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${pad(m)}`;
}

/** Hours with at most one decimal, French style: "12", "7,5" */
export function formatHours(minutes: number) {
  const hours = Math.round((minutes / 60) * 10) / 10;
  return hours.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
}

const monthLong = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
/** "décembre 2026" (from a month key) */
export const formatMonth = (monthKey: string) => monthLong.format(keyToNoonUtc(`${monthKey}-01`));
/** "de décembre 2026", "d'octobre 2026" */
export const formatOfMonth = (monthKey: string) => {
  const month = formatMonth(monthKey);
  return /^[ao]/.test(month) ? `d'${month}` : `de ${month}`;
};

const monthShort = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });
/** "oct." */
export const formatMonthShort = (dateKey: string) => monthShort.format(keyToNoonUtc(dateKey));

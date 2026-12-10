import { TIMEZONE } from "./constants";

export const MIN_BIRTH_YEAR = 1900;
export const BIRTHDAY_LOOKAHEAD_DAYS = 7;

export function todayIst(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

// Returns a canonical YYYY-MM-DD or null for blank/invalid/future dates.
export function parseDateOfBirth(raw: string | null | undefined, now: Date = new Date()): string | null {
  if (!raw || !raw.trim()) return null;
  const value = raw.trim();
  if (!isValidIsoDate(value)) return null;
  const year = Number(value.slice(0, 4));
  if (year < MIN_BIRTH_YEAR || value > todayIst(now)) return null;
  return value;
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Next birthday on or after `from`. 29 Feb is celebrated on 28 Feb in
// non-leap years so the reminder never silently disappears.
export function nextBirthday(dob: string, from: string): string | null {
  if (!isValidIsoDate(dob) || !isValidIsoDate(from)) return null;
  const [, month, day] = dob.split("-").map(Number);
  const mm = String(month).padStart(2, "0");
  let year = Number(from.slice(0, 4));

  const occurrence = (y: number) => {
    const dd = month === 2 && day === 29 && !isLeapYear(y) ? "28" : String(day).padStart(2, "0");
    return `${y}-${mm}-${dd}`;
  };

  let next = occurrence(year);
  if (next < from) {
    year += 1;
    next = occurrence(year);
  }
  return next;
}

export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

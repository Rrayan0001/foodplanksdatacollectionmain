// Indian phone normalisation + validation. Mirrors spec §4.1 / §7.
// Accepts: 9975985300, +91 99759 85300, 099759-85300, +919975985300
// Stores: +919975985300 (E.164). Valid Indian mobile ^[6-9]\d{9}$ after stripping.

const DUMMY_SEQUENCES_UP = "01234567890123456789";
const DUMMY_SEQUENCES_DOWN = "98765432109876543210";

// Known dummy / test numbers seen in fake entries.
const KNOWN_DUMMY = new Set([
  "9999999999",
  "8888888888",
  "7777777777",
  "6666666666",
  "1234567890",
  "9876543210",
  "0000000000",
  "1111111111",
  "2222222222",
  "3333333333",
  "4444444444",
  "5555555555",
  "0123456789",
  "9876543211",
  "9999900000",
  "9000000000",
  "1000000000",
  "9090909090",
  "1010101010",
  "1212121212",
  "1234512345",
  "1122334455",
  "9988776655",
  "9876543212",
]);

export function normalisePhone(raw: string): string | null {
  if (typeof raw !== "string") return null;
  let d = raw.replace(/\D/g, "");
  if (d.length === 0) return null;
  // Strip +91 / 91 country code and leading 0 (handled by digit-strip already).
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (!/^[6-9]\d{9}$/.test(d)) return null;
  if (/^(\d)\1{9}$/.test(d)) return null; // all same digit, e.g. 9999999999
  if (DUMMY_SEQUENCES_UP.includes(d) || DUMMY_SEQUENCES_DOWN.includes(d)) return null; // sequences
  if (KNOWN_DUMMY.has(d)) return null; // known dummy numbers
  return "+91" + d;
}

// '9975985300' -> '99759853xx'. Mask last 2 digits. e164 = +91XXXXXXXXXX.
export const mask = (e164: string): string => e164.slice(3, 11) + "xx";

// Last-4-digit search key. Returns null if fewer than 4 digits.
export function last4(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  if (d.length < 4) return null;
  return d.slice(-4);
}

// Auto-format a partially-typed number for display: 99759 85300.
export function formatDisplay(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 10);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)} ${d.slice(5)}`;
}

// Validate admin re-entry password format quickly before server check (UI only).
export const MIN_ADMIN_PASSWORD_LENGTH = 10;

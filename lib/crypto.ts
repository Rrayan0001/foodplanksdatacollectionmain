// Phone protection at rest. Spec §5 / §7.
// phoneHash: HMAC-SHA256(e164, PEPPER) -> lookup key (never reversible).
// phoneEnc:  AES-256-GCM(e164) -> recoverable only for admin reveal/export.
// Keys live in env vars, never in DB or Git.
import { createHmac, createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";

function getPepper(): string {
  const p = process.env.PHONE_HASH_PEPPER;
  if (!p || p.length < 16) throw new Error("PHONE_HASH_PEPPER must be set (32+ random bytes)");
  return p;
}

function getKey(): Buffer {
  const k = process.env.PHONE_ENC_KEY;
  if (!k) throw new Error("PHONE_ENC_KEY must be set (base64 of 32 random bytes)");
  const buf = Buffer.from(k, "base64");
  if (buf.length !== 32) throw new Error("PHONE_ENC_KEY must decode to exactly 32 bytes");
  return buf;
}

export const phoneHash = (e164: string): string =>
  createHmac("sha256", getPepper()).update(e164).digest("hex");

export function encrypt(text: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", getKey(), iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

export function decrypt(payload: string): string {
  const [iv, tag, enc] = payload.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", getKey(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

// Constant-time string comparison for secrets.
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export function anonymisedEnc(): string {
  // Overwritten value for anonymised customers; no longer decrypts to a number.
  return encrypt("");
}

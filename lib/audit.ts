// Audit logging. Spec §6 audit_log + §11 "Audit every reveal, export, import, delete and login."
import { headers } from "next/headers";
import { isIP } from "node:net";
import { db } from "./db";
import { auditLog } from "./schema";

export async function clientIp(): Promise<string | null> {
  try {
    const h = await headers();
    // Prefer the platform-set single-value header; only fall back to the
    // left-most X-Forwarded-For entry. This reduces trivial IP spoofing.
    const real = h.get("x-real-ip");
    const fwd = h.get("x-forwarded-for");
    const candidate = real && isIP(real) ? real : fwd ? fwd.split(",")[0].trim() : null;
    return candidate && isIP(candidate) ? candidate : null; // inet column requires a valid IP
  } catch {
    return null;
  }
}

export async function writeAudit(
  userId: string | null,
  action: string,
  targetId?: string | null,
  meta?: Record<string, unknown> | null,
): Promise<void> {
  try {
    const ip = await clientIp();
    await db.insert(auditLog).values({
      userId,
      action,
      targetId: targetId ?? null,
      meta: meta ?? null,
      ip: ip ?? null,
    });
  } catch (e) {
    // Never break the main action, but make a failed audit visible in logs.
    console.error("audit write failed", action, e instanceof Error ? e.message : e);
  }
}

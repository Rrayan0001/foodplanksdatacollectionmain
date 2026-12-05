import { describe, it, expect, beforeAll } from "vitest";
import { normalisePhone, mask, last4, formatDisplay } from "../lib/phone";
import { phoneHash, encrypt, decrypt, safeEqual } from "../lib/crypto";
import { decideOutcome } from "../lib/visits";
import { parseCsv, csvToRecords, findColumn } from "../lib/csv";
import { toCsv } from "../lib/export";

beforeAll(() => {
  process.env.PHONE_HASH_PEPPER = "test-pepper-32-bytes-of-randomness-abcdefgh";
  process.env.PHONE_ENC_KEY = Buffer.alloc(32, 7).toString("base64");
});

describe("phone normalisation (spec §4.1 / §7 / testing checklist)", () => {
  it("maps all accepted formats to the same E.164", () => {
    expect(normalisePhone("9975985300")).toBe("+919975985300");
    expect(normalisePhone("+91 99759 85300")).toBe("+919975985300");
    expect(normalisePhone("099759-85300")).toBe("+919975985300");
    expect(normalisePhone("+919975985300")).toBe("+919975985300");
  });

  it("rejects invalid / junk numbers", () => {
    for (const bad of [
      "12345", "abcdefghij", "0997598530", "1234567890", "9876543210",
      "9999999999", "0000000000", "5123456789", "",
    ]) {
      expect(normalisePhone(bad), bad).toBeNull();
    }
  });

  it("masks last 2 digits and extracts last 4", () => {
    expect(mask("+919975985300")).toBe("99759853xx");
    expect(last4("9975985300")).toBe("5300");
    expect(formatDisplay("9975985300")).toBe("99759 85300");
  });
});

describe("crypto (spec §6.1 / §7)", () => {
  it("hash is deterministic and hides the number", () => {
    const h1 = phoneHash("+919975985300");
    const h2 = phoneHash("+919975985300");
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
    expect(h1).not.toContain("9975985300");
    expect(phoneHash("+919975985301")).not.toBe(h1);
  });

  it("encrypt/decrypt round-trip and use random IVs", () => {
    const a = encrypt("+919975985300");
    const b = encrypt("+919975985300");
    expect(a).not.toBe(b);
    expect(decrypt(a)).toBe("+919975985300");
    expect(decrypt(b)).toBe("+919975985300");
  });

  it("safeEqual compares constant-time", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("counting rule (spec §4.2)", () => {
  it("brand-new guest, first entry -> new_customer (= 1)", () => {
    expect(decideOutcome({ exists: false, recentVisitInWindow: false })).toBe("new_customer");
  });

  it("same guest, new day -> new_visit (= 2)", () => {
    expect(decideOutcome({ exists: true, consentStatus: "notice_given", recentVisitInWindow: false })).toBe("new_visit");
  });

  it("same number inside visit window -> ignored", () => {
    expect(decideOutcome({ exists: true, consentStatus: "notice_given", recentVisitInWindow: true })).toBe("duplicate_in_window");
  });

  it("legacy guest first portal entry -> new_visit (baseline 1 + 1 = 2)", () => {
    expect(decideOutcome({ exists: true, consentStatus: "legacy_unverified", recentVisitInWindow: false })).toBe("new_visit");
  });

  it("opted-out or anonymised number is silently not recorded", () => {
    expect(decideOutcome({ exists: true, consentStatus: "opted_out", recentVisitInWindow: false })).toBe("duplicate_in_window");
    expect(decideOutcome({ exists: true, consentStatus: "notice_given", deletedAt: new Date(), recentVisitInWindow: false })).toBe("duplicate_in_window");
  });
});

describe("CSV import helpers (spec §7.1)", () => {
  it("parses quoted fields, escaped quotes and CRLF", () => {
    const rows = parseCsv('phone,name\r\n"99759 85300","O""Brien"\r\n9876543211,Bob\r\n');
    expect(rows[0]).toEqual(["phone", "name"]);
    expect(rows[1]).toEqual(["99759 85300", 'O"Brien']);
    expect(rows[2]).toEqual(["9876543211", "Bob"]);
  });

  it("finds header columns case-insensitively", () => {
    const { header } = csvToRecords("Phone,Mobile Number\n9975985300,x\n");
    expect(findColumn(header, ["phone"])).toBe("Phone");
    expect(findColumn(header, ["mobile_number"])).toBe("Mobile Number");
  });

  it("escapes CSV output", () => {
    expect(toCsv(["a", "b"], [["x,y", 'he said "hi"']])).toBe('a,b\r\n"x,y","he said ""hi"""');
  });
});

// argon2id password hashing. Spec §5 / §11.
import { hash, verify, type Algorithm } from "@node-rs/argon2";

const OPTS = {
  // 2 = Argon2id (ambient const enum cannot be referenced under isolatedModules)
  algorithm: 2 as unknown as Algorithm,
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
} as const;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, OPTS);
}

export async function verifyPassword(storedHash: string, password: string): Promise<boolean> {
  try {
    return await verify(storedHash, password, OPTS);
  } catch {
    return false;
  }
}

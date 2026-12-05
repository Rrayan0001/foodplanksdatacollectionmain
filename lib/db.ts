// Neon Postgres + Drizzle. Spec §5: @neondatabase/serverless (+ Drizzle ORM).
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

// Neon is remote and each new WebSocket costs ~1s+ to establish. Keep at least
// one connection warm and hold idle connections for a while so busy periods
// (and brief pauses) don't pay the reconnect cost repeatedly.
export const pool = new Pool({
  connectionString,
  max: 10,
  min: 1,
  idleTimeoutMillis: 300_000,
  connectionTimeoutMillis: 15_000,
});
export const db = drizzle(pool, { schema });
export type DB = typeof db;

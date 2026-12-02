// Neon Postgres + Drizzle. Spec §5: @neondatabase/serverless (+ Drizzle ORM).
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

export const pool = new Pool({ connectionString });
export const db = drizzle(pool, { schema });
export type DB = typeof db;

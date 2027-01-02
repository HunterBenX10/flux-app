import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

/** Null when no database is configured: Flux then runs as the demo only. */
export const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 5000 })
  : null;

if (pool) {
  // Lets Vercel close idle connections before it suspends the function.
  attachDatabasePool(pool);
  pool.on("error", (error) => console.error("Idle database connection failed:", error.message));
}

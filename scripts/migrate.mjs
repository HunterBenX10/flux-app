// Creates or updates the database tables. Run with: npm run db:migrate
import { readFile } from "node:fs/promises";
import { getMigrations } from "better-auth/db/migration";
import pg from "pg";

const connectionString = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL isn't set. Run `vercel env pull` first.");
  process.exit(1);
}
const pool = new pg.Pool({ connectionString });
try {
  const { toBeCreated, toBeAdded, runMigrations } = await getMigrations({ database: pool, emailAndPassword: { enabled: true } });
  await runMigrations();
  await pool.query(await readFile(new URL("./schema.sql", import.meta.url), "utf8"));
  console.log(`Sign-in tables created: ${toBeCreated.length}, updated: ${toBeAdded.length}. Flux tables are up to date.`);
} finally {
  await pool.end();
}

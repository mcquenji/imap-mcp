import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");

const migrationsFolder = resolve(dirname(fileURLToPath(import.meta.url)), "../drizzle");
const client = new Client({ connectionString: process.env.DATABASE_URL });

try {
  await client.connect();
  // Use one database session for the lock and all migration queries.
  await client.query("SELECT pg_advisory_lock(hashtextextended('imap-mcp:migrations', 0))");
  await migrate(drizzle(client), { migrationsFolder });
  console.log("Database migrations are up to date.");
} finally {
  await client.end();
}

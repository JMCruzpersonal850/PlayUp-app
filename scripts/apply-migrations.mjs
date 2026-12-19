// Applies Prisma migrations to whichever database DATABASE_URL points at.
// Local SQLite files use the regular Prisma CLI; hosted Turso (libsql:// or
// https://) databases are migrated through @libsql/client because the Prisma
// CLI does not understand the libsql:// scheme.
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@libsql/client";
import { config as loadEnv } from "dotenv";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(root, ".env");
if (existsSync(envPath)) {
  loadEnv({ path: envPath, quiet: true });
}

const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";

function isRemote(url) {
  return url.startsWith("libsql:") || url.startsWith("https://");
}

function runPrismaMigrations() {
  const prismaCli = path.join(root, "node_modules", "prisma", "build", "index.js");
  const result = spawnSync(
    process.execPath,
    [prismaCli, "migrate", "deploy"],
    { cwd: root, stdio: "inherit", env: process.env },
  );
  process.exit(result.status ?? 1);
}

async function runRemoteMigrations() {
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!authToken) {
    throw new Error("TURSO_AUTH_TOKEN is required when DATABASE_URL is a Turso/libSQL database.");
  }

  const client = createClient({ url: databaseUrl, authToken });

  await client.execute(`
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
      "id" TEXT PRIMARY KEY NOT NULL,
      "checksum" TEXT NOT NULL,
      "finished_at" DATETIME,
      "migration_name" TEXT NOT NULL,
      "logs" TEXT,
      "rolled_back_at" DATETIME,
      "started_at" DATETIME NOT NULL DEFAULT current_timestamp,
      "applied_steps_count" INTEGER UNSIGNED NOT NULL DEFAULT 0
    )
  `);

  const migrationsDir = path.join(root, "prisma", "migrations");
  const migrationNames = readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  let appliedCount = 0;

  for (const name of migrationNames) {
    const sqlPath = path.join(migrationsDir, name, "migration.sql");
    if (!existsSync(sqlPath)) continue;

    const already = await client.execute({
      sql: 'SELECT 1 FROM "_prisma_migrations" WHERE "migration_name" = ? AND "finished_at" IS NOT NULL',
      args: [name],
    });
    if (already.rows.length > 0) continue;

    const sql = readFileSync(sqlPath, "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    const startedAt = new Date().toISOString();

    try {
      await client.executeMultiple(sql);
    } catch (error) {
      throw new Error(`Migration ${name} failed: ${error instanceof Error ? error.message : String(error)}`);
    }

    await client.execute({
      sql: `INSERT INTO "_prisma_migrations"
        ("id", "checksum", "finished_at", "migration_name", "started_at", "applied_steps_count")
        VALUES (?, ?, ?, ?, ?, 1)`,
      args: [randomUUID(), checksum, new Date().toISOString(), name, startedAt],
    });
    appliedCount += 1;
    console.log(`Applied migration ${name}`);
  }

  console.log(appliedCount > 0 ? `Applied ${appliedCount} migration(s) to Turso.` : "Turso database is up to date.");
}

if (isRemote(databaseUrl)) {
  try {
    await runRemoteMigrations();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
} else {
  runPrismaMigrations();
}

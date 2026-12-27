import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { seedCodingProblems } from "./dsa/seed";

const globalForDb = globalThis as unknown as {
  prisma?: PrismaClient;
  pgPool?: Pool;
  pglite?: PGlite;
  dbInitPromise?: Promise<void>;
};

export function getDatabaseMode(): "postgresql" | "pglite" {
  const url = process.env.DATABASE_URL ?? "";
  if (url.startsWith("postgresql://") || url.startsWith("postgres://")) {
    return "postgresql";
  }
  return "pglite";
}

function getOrCreatePrisma(): PrismaClient {
  if (globalForDb.prisma) {
    return globalForDb.prisma;
  }

  const mode = getDatabaseMode();

  if (mode === "postgresql") {
    const pool =
      globalForDb.pgPool ??
      new Pool({
        connectionString: process.env.DATABASE_URL,
      });
    globalForDb.pgPool = pool;
    const adapter = new PrismaPg(pool);
    const client = new PrismaClient({ adapter });
    globalForDb.prisma = client;
    return client;
  }

  const url = process.env.DATABASE_URL ?? "pglite://./prisma/pgdata";
  const dataPath = url.replace(/^pglite:\/\//, "") || "./prisma/pgdata";
  const resolvedDir = path.isAbsolute(dataPath)
    ? dataPath
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), dataPath);

  fs.mkdirSync(path.dirname(resolvedDir), { recursive: true });

  const pglite = globalForDb.pglite ?? new PGlite(resolvedDir);
  globalForDb.pglite = pglite;
  const adapter = new PrismaPGlite(pglite);
  const client = new PrismaClient({ adapter });
  globalForDb.prisma = client;
  return client;
}

export async function ensureDbReady(): Promise<PrismaClient> {
  const client = getOrCreatePrisma();
  if (!globalForDb.dbInitPromise) {
    globalForDb.dbInitPromise = (async () => {
      if (getDatabaseMode() === "pglite" && globalForDb.pglite) {
        await globalForDb.pglite.waitReady;
        const check = await globalForDb.pglite.query<{ exists: string | null }>(
          `SELECT to_regclass('public."User"') AS exists;`
        );
        if (!check.rows[0]?.exists) {
          const sqlPath = path.resolve(
            /*turbopackIgnore: true*/ process.cwd(),
            "prisma",
            "init.sql"
          );
          if (!fs.existsSync(sqlPath)) {
            throw new Error("Missing prisma/init.sql for embedded PostgreSQL initialization.");
          }
          const ddl = fs.readFileSync(sqlPath, "utf8");
          await globalForDb.pglite.exec(ddl);
        }
      }
      await seedCodingProblems(client);
    })().catch((err) => {
      globalForDb.dbInitPromise = undefined;
      throw err;
    });
  }
  await globalForDb.dbInitPromise;
  return client;
}

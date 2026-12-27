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

const ENHANCEMENT_MIGRATION_SQL = `
ALTER TABLE "InterviewSession" ADD COLUMN IF NOT EXISTS "githubRepoId" TEXT;

CREATE TABLE IF NOT EXISTS "GitHubConnection" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "githubId" TEXT NOT NULL,
  "username" TEXT NOT NULL,
  "avatarUrl" TEXT,
  "profileUrl" TEXT,
  "encryptedToken" TEXT NOT NULL,
  "scopes" TEXT NOT NULL DEFAULT 'read:user',
  "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GitHubConnection_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GitHubConnection_userId_key" ON "GitHubConnection"("userId");

CREATE TABLE IF NOT EXISTS "GitHubRepository" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "fullName" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "owner" TEXT NOT NULL,
  "htmlUrl" TEXT NOT NULL,
  "description" TEXT,
  "defaultBranch" TEXT NOT NULL DEFAULT 'main',
  "isPrivate" BOOLEAN NOT NULL DEFAULT false,
  "primaryLanguage" TEXT,
  "starsCount" INTEGER NOT NULL DEFAULT 0,
  "sourceType" TEXT NOT NULL DEFAULT 'public_url',
  "analyzedWithAI" BOOLEAN NOT NULL DEFAULT false,
  "analysis" JSONB NOT NULL DEFAULT '{}',
  "analyzedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GitHubRepository_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GitHubRepository_userId_fullName_key" ON "GitHubRepository"("userId", "fullName");

CREATE TABLE IF NOT EXISTS "CoachProfile" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "recurringMistakes" JSONB NOT NULL DEFAULT '[]',
  "weakTopics" JSONB NOT NULL DEFAULT '[]',
  "improvingTopics" JSONB NOT NULL DEFAULT '[]',
  "practiceTopics" JSONB NOT NULL DEFAULT '[]',
  "dsaDifficulties" JSONB NOT NULL DEFAULT '{}',
  "communicationWeaknesses" JSONB NOT NULL DEFAULT '[]',
  "hintDependencyRate" INTEGER NOT NULL DEFAULT 0,
  "smartNextActivity" JSONB NOT NULL DEFAULT '{}',
  "coachSummary" TEXT,
  "roadmapDays" JSONB NOT NULL DEFAULT '[]',
  "lastSynthesizedAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CoachProfile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CoachProfile_userId_key" ON "CoachProfile"("userId");

ALTER TABLE "UserPreference" ADD COLUMN IF NOT EXISTS "preferredVoice" TEXT NOT NULL DEFAULT 'auto';
`;

export function normalizePostgresPoolUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.hostname.endsWith(".pooler.supabase.com") &&
      (parsed.port === "5432" || !parsed.port)
    ) {
      parsed.port = "6543";
      return parsed.toString();
    }
  } catch {
    // Keep original URL if URL parsing fails
  }
  return rawUrl;
}

function getPostgresConnectionString(): string | undefined {
  const url =
    process.env.DATABASE_URL_POOLED ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.DATABASE_URL;
  if (url && (url.startsWith("postgresql://") || url.startsWith("postgres://"))) {
    return normalizePostgresPoolUrl(url);
  }
  return undefined;
}

export function getDatabaseMode(): "postgresql" | "pglite" {
  return getPostgresConnectionString() ? "postgresql" : "pglite";
}

function getOrCreatePrisma(): PrismaClient {
  if (globalForDb.prisma) {
    return globalForDb.prisma;
  }

  const pgUrl = getPostgresConnectionString();

  if (pgUrl) {
    const isLocal = pgUrl.includes("localhost") || pgUrl.includes("127.0.0.1");
    const isServerless = Boolean(process.env.VERCEL);
    const pool =
      globalForDb.pgPool ??
      new Pool({
        connectionString: pgUrl,
        max: isServerless ? 2 : 5,
        idleTimeoutMillis: isServerless ? 3000 : 15000,
        connectionTimeoutMillis: 10000,
        allowExitOnIdle: isServerless,
        ssl: isLocal ? undefined : { rejectUnauthorized: false },
      });
    globalForDb.pgPool = pool;
    const adapter = new PrismaPg(pool);
    const client = new PrismaClient({ adapter });
    globalForDb.prisma = client;
    return client;
  }

  const defaultDataDir = process.env.VERCEL
    ? "/tmp/interviewiq-pgdata"
    : "./prisma/pgdata";
  const url = process.env.DATABASE_URL ?? `pglite://${defaultDataDir}`;
  const dataPath = url.replace(/^pglite:\/\//, "") || defaultDataDir;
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
      const sqlPath = path.resolve(
        /*turbopackIgnore: true*/ process.cwd(),
        "prisma",
        "init.sql"
      );

      if (getDatabaseMode() === "postgresql" && globalForDb.pgPool) {
        const check = await globalForDb.pgPool.query<{
          user_exists: string | null;
          coach_exists: string | null;
          voice_col_exists: boolean;
        }>(
          `SELECT to_regclass('public."User"') AS user_exists,
                  to_regclass('public."CoachProfile"') AS coach_exists,
                  EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'UserPreference' AND column_name = 'preferredVoice'
                  ) AS voice_col_exists;`
        );
        if (!check.rows[0]?.user_exists && fs.existsSync(sqlPath)) {
          const ddl = fs.readFileSync(sqlPath, "utf8");
          await globalForDb.pgPool.query(ddl);
        } else if (!check.rows[0]?.coach_exists || !check.rows[0]?.voice_col_exists) {
          await globalForDb.pgPool.query(ENHANCEMENT_MIGRATION_SQL);
        }
      } else if (getDatabaseMode() === "pglite" && globalForDb.pglite) {
        await globalForDb.pglite.waitReady;
        const check = await globalForDb.pglite.query<{
          user_exists: string | null;
          coach_exists: string | null;
          voice_col_exists: boolean;
        }>(
          `SELECT to_regclass('public."User"') AS user_exists,
                  to_regclass('public."CoachProfile"') AS coach_exists,
                  EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'UserPreference' AND column_name = 'preferredVoice'
                  ) AS voice_col_exists;`
        );
        if (!check.rows[0]?.user_exists) {
          if (!fs.existsSync(sqlPath)) {
            throw new Error("Missing prisma/init.sql for embedded PostgreSQL initialization.");
          }
          const ddl = fs.readFileSync(sqlPath, "utf8");
          await globalForDb.pglite.exec(ddl);
        } else if (!check.rows[0]?.coach_exists || !check.rows[0]?.voice_col_exists) {
          await globalForDb.pglite.exec(ENHANCEMENT_MIGRATION_SQL);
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

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import {
  fetchGitHubUser,
  fetchRepositorySnapshot,
  listUserRepositories,
  parseGitHubRepoUrl,
} from "@/lib/github/client";
import { analyzeGitHubRepository } from "@/lib/github/analyzer";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("connect_token"),
    token: z.string().trim().min(10, "Enter a valid GitHub read-only token."),
  }),
  z.object({
    action: z.literal("import_repo"),
    repoUrlOrSlug: z.string().trim().min(3),
    sourceType: z.enum(["oauth", "public_url"]).default("public_url"),
  }),
  z.object({
    action: z.literal("reanalyze"),
    repoId: z.string().min(1),
  }),
]);

async function getUserGitHubToken(userId: string): Promise<string | null> {
  const db = await ensureDbReady();
  const conn = await db.gitHubConnection.findUnique({ where: { userId } });
  if (!conn) return null;
  try {
    return decryptSecret(conn.encryptedToken);
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const [conn, importedRepos] = await Promise.all([
    db.gitHubConnection.findUnique({
      where: { userId: auth.user.userId },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        profileUrl: true,
        scopes: true,
        connectedAt: true,
      },
    }),
    db.gitHubRepository.findMany({
      where: { userId: auth.user.userId },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const includeRemote = req.nextUrl.searchParams.get("remote") === "1";
  let remoteRepos: Awaited<ReturnType<typeof listUserRepositories>> = [];
  let remoteError: string | null = null;

  if (includeRemote && conn) {
    const token = await getUserGitHubToken(auth.user.userId);
    if (token) {
      try {
        remoteRepos = await listUserRepositories(token);
      } catch (err) {
        remoteError = err instanceof Error ? err.message : "Could not list GitHub repositories.";
      }
    }
  }

  return NextResponse.json({
    oauthConfigured: Boolean(
      process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim()
    ),
    connection: conn,
    importedRepos,
    remoteRepos,
    remoteError,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const rl = checkRateLimit(`github:api:${auth.user.userId}`, 30, 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "GitHub API rate limit exceeded." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid GitHub request." },
      { status: 400 }
    );
  }

  const db = await ensureDbReady();
  const data = parsed.data;

  if (data.action === "connect_token") {
    try {
      const ghUser = await fetchGitHubUser(data.token);
      const connection = await db.gitHubConnection.upsert({
        where: { userId: auth.user.userId },
        update: {
          githubId: ghUser.githubId,
          username: ghUser.username,
          avatarUrl: ghUser.avatarUrl,
          profileUrl: ghUser.profileUrl,
          encryptedToken: encryptSecret(data.token),
          scopes: "read-only-pat",
        },
        create: {
          userId: auth.user.userId,
          githubId: ghUser.githubId,
          username: ghUser.username,
          avatarUrl: ghUser.avatarUrl,
          profileUrl: ghUser.profileUrl,
          encryptedToken: encryptSecret(data.token),
          scopes: "read-only-pat",
        },
        select: {
          id: true,
          username: true,
          avatarUrl: true,
          profileUrl: true,
          scopes: true,
          connectedAt: true,
        },
      });
      return NextResponse.json({ connection });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid GitHub token." },
        { status: 400 }
      );
    }
  }

  if (data.action === "import_repo") {
    const slug = parseGitHubRepoUrl(data.repoUrlOrSlug);
    if (!slug) {
      return NextResponse.json(
        { error: "Enter a valid GitHub repository URL (https://github.com/owner/repo) or owner/repo." },
        { status: 400 }
      );
    }

    try {
      const token = await getUserGitHubToken(auth.user.userId);
      const snapshot = await fetchRepositorySnapshot(slug.owner, slug.repo, token);
      const aiResult = await analyzeGitHubRepository({
        userId: auth.user.userId,
        snapshot,
      });

      const saved = await db.gitHubRepository.upsert({
        where: {
          userId_fullName: {
            userId: auth.user.userId,
            fullName: snapshot.meta.fullName,
          },
        },
        update: {
          name: snapshot.meta.name,
          owner: snapshot.meta.owner,
          htmlUrl: snapshot.meta.htmlUrl,
          description: snapshot.meta.description,
          defaultBranch: snapshot.meta.defaultBranch,
          isPrivate: snapshot.meta.isPrivate,
          primaryLanguage: snapshot.meta.primaryLanguage,
          starsCount: snapshot.meta.starsCount,
          sourceType: data.sourceType,
          analyzedWithAI: aiResult.analyzedWithAI,
          analysis: aiResult.analysis as object,
          analyzedAt: new Date(),
        },
        create: {
          userId: auth.user.userId,
          fullName: snapshot.meta.fullName,
          name: snapshot.meta.name,
          owner: snapshot.meta.owner,
          htmlUrl: snapshot.meta.htmlUrl,
          description: snapshot.meta.description,
          defaultBranch: snapshot.meta.defaultBranch,
          isPrivate: snapshot.meta.isPrivate,
          primaryLanguage: snapshot.meta.primaryLanguage,
          starsCount: snapshot.meta.starsCount,
          sourceType: data.sourceType,
          analyzedWithAI: aiResult.analyzedWithAI,
          analysis: aiResult.analysis as object,
          analyzedAt: new Date(),
        },
      });

      return NextResponse.json(
        {
          repository: saved,
          analyzedWithAI: aiResult.analyzedWithAI,
          warning: aiResult.warning ?? null,
        },
        { status: 201 }
      );
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to import repository." },
        { status: 400 }
      );
    }
  }

  if (data.action === "reanalyze") {
    const repo = await db.gitHubRepository.findFirst({
      where: { id: data.repoId, userId: auth.user.userId },
    });
    if (!repo) {
      return NextResponse.json({ error: "Repository not found." }, { status: 404 });
    }

    try {
      const token = await getUserGitHubToken(auth.user.userId);
      const snapshot = await fetchRepositorySnapshot(repo.owner, repo.name, token);
      const aiResult = await analyzeGitHubRepository({
        userId: auth.user.userId,
        snapshot,
      });

      const updated = await db.gitHubRepository.update({
        where: { id: repo.id },
        data: {
          analyzedWithAI: aiResult.analyzedWithAI,
          analysis: aiResult.analysis as object,
          analyzedAt: new Date(),
        },
      });

      return NextResponse.json({
        repository: updated,
        analyzedWithAI: aiResult.analyzedWithAI,
        warning: aiResult.warning ?? null,
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Re-analysis failed." },
        { status: 400 }
      );
    }
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const repoId = req.nextUrl.searchParams.get("repoId");
  const disconnect = req.nextUrl.searchParams.get("disconnect") === "1";

  if (repoId) {
    await db.gitHubRepository.deleteMany({
      where: { id: repoId, userId: auth.user.userId },
    });
    return NextResponse.json({ deletedRepoId: repoId });
  }

  if (disconnect) {
    await Promise.all([
      db.gitHubConnection.deleteMany({ where: { userId: auth.user.userId } }),
      db.gitHubRepository.deleteMany({ where: { userId: auth.user.userId } }),
    ]);
    return NextResponse.json({ disconnected: true });
  }

  return NextResponse.json({ error: "Specify repoId or disconnect=1." }, { status: 400 });
}

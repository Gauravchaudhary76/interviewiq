import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getSessionUser, type SessionPayload } from "./auth";
import { ensureDbReady, getDatabaseMode } from "./db";

async function resolveOrHydrateUser(session: SessionPayload): Promise<SessionPayload | null> {
  const db = await ensureDbReady();
  const existing = await db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true },
  });

  if (existing) {
    return { userId: existing.id, email: existing.email, name: existing.name };
  }

  // On Vercel without an external DATABASE_URL, each serverless instance has its own /tmp PGlite.
  // Because the session JWT is already cryptographically verified with AUTH_SECRET, hydrate the
  // user row in this instance's /tmp DB instead of bouncing an authenticated user back to /login.
  if (Boolean(process.env.VERCEL) && getDatabaseMode() === "pglite") {
    const hydrated = await db.user.upsert({
      where: { email: session.email },
      update: { name: session.name },
      create: {
        id: session.userId,
        email: session.email,
        name: session.name,
        passwordHash: "ephemeral-jwt-session",
        profile: {
          create: {
            targetRole: "Software Engineer",
            experienceLevel: "Student / Entry-Level",
            primaryLanguages: ["Python", "JavaScript", "Java"],
          },
        },
        preferences: {
          create: {
            theme: "dark",
            defaultPersonality: "PROFESSIONAL",
            defaultDurationMins: 25,
            voiceEnabled: true,
          },
        },
      },
      select: { id: true, email: true, name: true },
    });
    return { userId: hydrated.id, email: hydrated.email, name: hydrated.name };
  }

  return null;
}

export async function requirePageUser(): Promise<SessionPayload> {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }
  const user = await resolveOrHydrateUser(session);
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireApiUser(): Promise<
  | { ok: true; user: SessionPayload }
  | { ok: false; response: NextResponse }
> {
  const session = await getSessionUser();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  const user = await resolveOrHydrateUser(session);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Session user no longer exists." }, { status: 401 }),
    };
  }
  return {
    ok: true,
    user,
  };
}

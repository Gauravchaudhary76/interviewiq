import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getSessionUser, type SessionPayload } from "./auth";
import { ensureDbReady } from "./db";

export async function requirePageUser(): Promise<SessionPayload> {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }
  const db = await ensureDbReady();
  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true },
  });
  if (!user) {
    redirect("/login");
  }
  return { userId: user.id, email: user.email, name: user.name };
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
  const db = await ensureDbReady();
  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true },
  });
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Session user no longer exists." }, { status: 401 }),
    };
  }
  return {
    ok: true,
    user: { userId: user.id, email: user.email, name: user.name },
  };
}

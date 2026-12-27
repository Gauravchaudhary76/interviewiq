import { NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const user = await db.user.findUnique({
    where: { id: auth.user.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      profile: true,
      preferences: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json({ user });
}

import { NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const reports = await db.interviewReport.findMany({
    where: {
      session: { userId: auth.user.userId },
    },
    include: {
      session: {
        select: {
          id: true,
          title: true,
          mode: true,
          personality: true,
          difficulty: true,
          durationSeconds: true,
          isDemo: true,
          endedAt: true,
          createdAt: true,
          recording: {
            select: { id: true, durationSeconds: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ reports });
}

import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await ensureDbReady();

  // Accept either report.id or session.id
  const report = await db.interviewReport.findFirst({
    where: {
      OR: [{ id }, { sessionId: id }],
      session: { userId: auth.user.userId },
    },
    include: {
      session: {
        include: {
          transcript: { orderBy: { createdAt: "asc" } },
          evaluations: { orderBy: { createdAt: "asc" } },
          responses: { orderBy: { createdAt: "asc" } },
          observations: { orderBy: { timestampSec: "asc" } },
          recording: true,
          codeSubmissions: {
            include: { problem: true, testResults: true },
          },
        },
      },
    },
  });

  if (!report) {
    return NextResponse.json({ error: "Performance report not found." }, { status: 404 });
  }

  return NextResponse.json({ report });
}

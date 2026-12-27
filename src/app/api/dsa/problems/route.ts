import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { DSA_TOPICS } from "@/lib/dsa/problems-data";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const topic = req.nextUrl.searchParams.get("topic");
  const difficulty = req.nextUrl.searchParams.get("difficulty");

  const db = await ensureDbReady();
  const problems = await db.codingProblem.findMany({
    where: {
      ...(topic && topic !== "ALL" ? { topic } : {}),
      ...(difficulty && difficulty !== "ALL"
        ? { difficulty: difficulty as "EASY" | "MEDIUM" | "HARD" }
        : {}),
    },
    select: {
      id: true,
      slug: true,
      title: true,
      topic: true,
      difficulty: true,
      expectedTime: true,
      expectedSpace: true,
      submissions: {
        where: { userId: auth.user.userId },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { status: true, language: true, createdAt: true },
      },
    },
    orderBy: [{ difficulty: "asc" }, { title: "asc" }],
  });

  return NextResponse.json({
    topics: DSA_TOPICS,
    problems: problems.map((p) => ({
      ...p,
      latestStatus: p.submissions[0]?.status ?? null,
    })),
  });
}

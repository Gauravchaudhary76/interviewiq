import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { slug } = await context.params;
  const db = await ensureDbReady();
  const problem = await db.codingProblem.findUnique({
    where: { slug },
  });

  if (!problem) {
    return NextResponse.json({ error: "Coding problem not found." }, { status: 404 });
  }

  const recentSubmissions = await db.codeSubmission.findMany({
    where: { userId: auth.user.userId, problemId: problem.id },
    include: { testResults: true },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  const allCases = Array.isArray(problem.testCases)
    ? (problem.testCases as Array<{ isHidden?: boolean }>)
    : [];

  return NextResponse.json({
    problem: {
      id: problem.id,
      slug: problem.slug,
      title: problem.title,
      topic: problem.topic,
      difficulty: problem.difficulty,
      description: problem.description,
      constraints: problem.constraints,
      examples: problem.examples,
      hints: problem.hints,
      starterCode: problem.starterCode,
      expectedTime: problem.expectedTime,
      expectedSpace: problem.expectedSpace,
      visibleTestCases: allCases.filter((tc) => !tc.isHidden),
      totalTestCount: allCases.length,
    },
    recentSubmissions,
  });
}

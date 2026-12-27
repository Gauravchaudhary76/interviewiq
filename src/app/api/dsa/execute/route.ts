import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { SEED_PROBLEMS } from "@/lib/dsa/problems-data";
import { executeDsaCode } from "@/lib/sandbox/executor";
import { AiConfigurationError, generateStructuredAi } from "@/lib/ai/provider";

const executeSchema = z.object({
  problemSlug: z.string().min(1),
  language: z.enum(["python", "javascript", "java", "cpp"]),
  sourceCode: z.string().min(1).max(30000),
  isSubmit: z.boolean().default(false),
  sessionId: z.string().optional().nullable(),
  hintsUsedCount: z.number().int().min(0).default(0),
});

const codeReviewSchema = z.object({
  timeComplexity: z.string(),
  spaceComplexity: z.string(),
  readabilityScore: z.number().int().min(0).max(100),
  edgeCasesCovered: z.array(z.string()),
  edgeCasesMissed: z.array(z.string()),
  feedback: z.string(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const rl = checkRateLimit(`dsa:exec:${auth.user.userId}`, 60, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Execution rate limit exceeded. Wait a moment." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = executeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid execution request." },
      { status: 400 }
    );
  }

  const { problemSlug, language, sourceCode, isSubmit, sessionId, hintsUsedCount } =
    parsed.data;

  const seedProblem = SEED_PROBLEMS.find((p) => p.slug === problemSlug);
  if (!seedProblem) {
    return NextResponse.json({ error: "Problem specification not found." }, { status: 404 });
  }

  const db = await ensureDbReady();
  const dbProblem = await db.codingProblem.findUnique({ where: { slug: problemSlug } });
  if (!dbProblem) {
    return NextResponse.json({ error: "Problem record not found." }, { status: 404 });
  }

  const execResult = await executeDsaCode({
    language,
    userCode: sourceCode,
    problem: seedProblem,
    includeHidden: isSubmit,
  });

  const hintUsage =
    execResult.status !== "PASSED"
      ? "UNSOLVED"
      : hintsUsedCount === 0
        ? "SOLVED_INDEPENDENTLY"
        : hintsUsedCount === 1
          ? "ONE_HINT"
          : "MULTIPLE_HINTS";

  let aiReview: z.infer<typeof codeReviewSchema> | null = null;
  if (isSubmit && execResult.status !== "UNAVAILABLE") {
    try {
      const reviewRes = await generateStructuredAi({
        userId: auth.user.userId,
        system:
          "You are a Staff Software Engineer evaluating a candidate's DSA code submission. Analyze actual time & space complexity, readability, and edge cases cleanly.",
        prompt: `Problem: ${seedProblem.title}
Expected Optimal: Time ${seedProblem.expectedTime}, Space ${seedProblem.expectedSpace}
Language: ${language}
Test Results: ${execResult.passedCount}/${execResult.totalCount} passed (status: ${execResult.status})
Code:
${sourceCode.slice(0, 8000)}`,
        schema: codeReviewSchema,
        temperature: 0.2,
      });
      aiReview = reviewRes.data;
    } catch (err) {
      if (!(err instanceof AiConfigurationError)) {
        console.error("Code AI review error:", err);
      }
    }
  }

  const mappedStatus =
    execResult.status === "UNAVAILABLE" ? "ERROR" : execResult.status;

  const submission = await db.codeSubmission.create({
    data: {
      userId: auth.user.userId,
      problemId: dbProblem.id,
      sessionId: sessionId ?? null,
      language,
      sourceCode,
      isSubmit,
      status: mappedStatus,
      passedCount: execResult.passedCount,
      totalCount: execResult.totalCount,
      executionTimeMs: execResult.executionTimeMs,
      hintUsage,
      aiReview: aiReview ? (aiReview as object) : undefined,
      testResults: {
        create: execResult.results.map((r) => ({
          testCaseIndex: r.testCaseIndex,
          isHidden: r.isHidden,
          passed: r.passed,
          input: r.input,
          expectedOutput: r.expectedOutput,
          actualOutput: r.actualOutput,
          errorMessage: r.errorMessage ?? null,
        })),
      },
    },
    include: { testResults: true },
  });

  return NextResponse.json({
    execution: execResult,
    submission,
    aiReview,
  });
}

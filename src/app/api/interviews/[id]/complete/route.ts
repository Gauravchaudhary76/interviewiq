import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { AiConfigurationError } from "@/lib/ai/provider";
import { generateFullInterviewReport } from "@/lib/interviewer/evaluator";
import { refreshCoachProfile } from "@/lib/coach/engine";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await ensureDbReady();
  const session = await db.interviewSession.findFirst({
    where: { id, userId: auth.user.userId },
    include: {
      transcript: { orderBy: { createdAt: "asc" } },
      evaluations: { orderBy: { createdAt: "asc" } },
      responses: { orderBy: { createdAt: "asc" } },
      codeSubmissions: {
        include: { testResults: true, problem: true },
        orderBy: { createdAt: "desc" },
      },
      observations: { orderBy: { timestampSec: "asc" } },
      report: true,
    },
  });

  if (!session) {
    return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const finalDuration =
    typeof body.durationSeconds === "number"
      ? Math.max(session.durationSeconds, Math.round(body.durationSeconds))
      : session.durationSeconds;

  if (session.report) {
    await db.interviewSession.update({
      where: { id },
      data: {
        status: "COMPLETED",
        endedAt: session.endedAt ?? new Date(),
        durationSeconds: finalDuration,
      },
    });
    return NextResponse.json({ report: session.report });
  }

  const transcriptText = session.transcript
    .map((t) => `[${t.timestampSec}s] (${t.stage}) ${t.speaker}: ${t.content}`)
    .join("\n");

  const speechSummary = {
    totalResponses: session.responses.length,
    averageWpm:
      session.responses.filter((r) => r.wpm != null).length > 0
        ? Math.round(
            session.responses.reduce((acc, r) => acc + (r.wpm ?? 0), 0) /
              session.responses.filter((r) => r.wpm != null).length
          )
        : null,
    totalFillerWords: session.responses.reduce((acc, r) => acc + r.fillerCount, 0),
    fillerBreakdown: session.responses.flatMap(
      (r) => (r.fillerWordsFound as Array<{ word: string; count: number }>) ?? []
    ),
    repeatedPhrases: session.responses.flatMap(
      (r) => (r.repeatedPhrases as string[]) ?? []
    ),
  };

  try {
    const generated = await generateFullInterviewReport({
      userId: auth.user.userId,
      sessionTitle: session.title,
      mode: session.mode,
      personality: session.personality,
      durationSeconds: finalDuration,
      transcriptText: transcriptText || "No transcript captured.",
      turnEvaluationsJson: JSON.stringify(session.evaluations),
      codeSubmissionsJson: JSON.stringify(
        session.codeSubmissions.map((s) => ({
          problem: s.problem.title,
          language: s.language,
          status: s.status,
          passed: `${s.passedCount}/${s.totalCount}`,
          hintUsage: s.hintUsage,
          sourceCode: s.sourceCode.slice(0, 1500),
        }))
      ),
      speechSummaryJson: JSON.stringify(speechSummary),
      cameraObservationsJson:
        session.observations.length > 0
          ? JSON.stringify(session.observations.slice(0, 80))
          : "Camera analysis was not enabled for this session.",
    });

    const report = await db.interviewReport.create({
      data: {
        sessionId: id,
        overallScore: generated.overallScore,
        readinessScore: generated.readinessScore,
        technicalScore: generated.technicalScore,
        problemSolvingScore: generated.problemSolvingScore,
        communicationScore: generated.communicationScore,
        answerAccuracyScore: generated.answerAccuracyScore,
        codeQualityScore: generated.codeQualityScore,
        presentationScore: generated.presentationScore,
        interviewerReview: generated.interviewerReview,
        technicalBreakdown: generated.technicalBreakdown,
        communicationMetrics: {
          ...generated.communicationMetrics,
          speechSummary,
        },
        presentationMetrics: generated.presentationMetrics,
        evidenceItems: generated.evidenceItems,
        timelineMarkers: generated.timelineMarkers,
        improvementPlan: generated.improvementPlan,
        weakTopics: generated.weakTopics,
      },
    });

    await db.interviewSession.update({
      where: { id },
      data: {
        status: "COMPLETED",
        currentStage: "CONCLUSION",
        endedAt: new Date(),
        durationSeconds: finalDuration,
      },
    });

    await db.performanceHistory.create({
      data: {
        userId: auth.user.userId,
        sessionId: id,
        mode: session.mode,
        overallScore: generated.overallScore,
        technicalScore: generated.technicalScore,
        communicationScore: generated.communicationScore,
        dsaScore: session.mode === "DSA" ? generated.problemSolvingScore : null,
      },
    });

    // Save personalized learning recommendations
    if (generated.improvementPlan.length > 0) {
      await db.learningRecommendation.createMany({
        data: generated.improvementPlan.slice(0, 6).map((item, idx) => ({
          userId: auth.user.userId,
          topic: item.focus,
          category: item.category,
          priority: idx < 2 ? "HIGH" : idx < 4 ? "MEDIUM" : "LOW",
          reason: `Identified during ${session.title}`,
          actionItems: item.tasks,
        })),
      });
    }

    // Save weak/incorrect questions into Learning Centre Mistakes
    const weakEvals = session.evaluations.filter((e) => e.verdict !== "CORRECT");
    if (weakEvals.length > 0) {
      await db.savedQuestion.createMany({
        data: weakEvals.slice(0, 5).map((e) => ({
          userId: auth.user.userId,
          category: session.mode,
          topic: e.questionTopic,
          question: e.internalNote,
          aiGuidance: `Evidence from your answer: "${e.evidenceQuote}".`,
          isMistake: true,
        })),
      });
    }

    // Refresh long-term AI Coach memory across all sessions
    await refreshCoachProfile({
      userId: auth.user.userId,
      replaceRecommendations: false,
    }).catch((e) => console.error("Coach refresh error:", e));

    return NextResponse.json({ report });
  } catch (err) {
    if (err instanceof AiConfigurationError) {
      return NextResponse.json(
        { error: "AI_NOT_CONFIGURED", message: err.message },
        { status: 503 }
      );
    }
    console.error("Complete interview report error:", err);
    return NextResponse.json(
      { error: "Failed to generate performance report." },
      { status: 500 }
    );
  }
}

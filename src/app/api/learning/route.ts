import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { AiConfigurationError, generateTextAi } from "@/lib/ai/provider";
import { computeLongTermWeaknessMetrics, refreshCoachProfile } from "@/lib/coach/engine";

const saveQuestionSchema = z.object({
  action: z.enum(["save", "coach", "toggle_rec", "regenerate_coach"]),
  category: z.string().max(60).optional(),
  topic: z.string().max(120).optional(),
  question: z.string().max(2000).optional(),
  userNotes: z.string().max(4000).optional(),
  recommendationId: z.string().optional(),
  completed: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const [recommendations, savedQuestions, preferences, reports, existingCoach, longTermMetrics] =
    await Promise.all([
      db.learningRecommendation.findMany({
        where: { userId: auth.user.userId },
        orderBy: [{ completed: "asc" }, { createdAt: "desc" }],
      }),
      db.savedQuestion.findMany({
        where: { userId: auth.user.userId },
        orderBy: { createdAt: "desc" },
      }),
      db.userPreference.findUnique({
        where: { userId: auth.user.userId },
      }),
      db.interviewReport.findMany({
        where: { session: { userId: auth.user.userId } },
        select: { weakTopics: true },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      db.coachProfile.findUnique({
        where: { userId: auth.user.userId },
      }),
      computeLongTermWeaknessMetrics(auth.user.userId),
    ]);

  let coachProfile = existingCoach;
  if (!coachProfile && (longTermMetrics.completedInterviewsCount > 0 || longTermMetrics.dsaDifficulties.totalSubmissions > 0)) {
    const refreshed = await refreshCoachProfile({
      userId: auth.user.userId,
      replaceRecommendations: false,
    });
    coachProfile = refreshed.coachProfile;
  }

  const weakTopics = Array.from(
    new Set(
      reports.flatMap((r) =>
        Array.isArray(r.weakTopics) ? (r.weakTopics as string[]) : []
      )
    )
  );

  return NextResponse.json({
    recommendations,
    savedQuestions,
    weakTopics,
    dailyGoalMinutes: preferences?.dailyGoalMinutes ?? 30,
    coachProfile,
    longTermMetrics,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = saveQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid learning request." }, { status: 400 });
  }

  const db = await ensureDbReady();
  const data = parsed.data;

  if (data.action === "regenerate_coach") {
    const refreshed = await refreshCoachProfile({
      userId: auth.user.userId,
      replaceRecommendations: true,
    });
    return NextResponse.json(refreshed);
  }

  if (data.action === "toggle_rec" && data.recommendationId) {
    const rec = await db.learningRecommendation.findFirst({
      where: { id: data.recommendationId, userId: auth.user.userId },
    });
    if (!rec) {
      return NextResponse.json({ error: "Recommendation not found." }, { status: 404 });
    }
    const updated = await db.learningRecommendation.update({
      where: { id: rec.id },
      data: { completed: data.completed ?? !rec.completed },
    });
    return NextResponse.json({ recommendation: updated });
  }

  if (data.action === "save" && data.question) {
    const saved = await db.savedQuestion.create({
      data: {
        userId: auth.user.userId,
        category: data.category || "TECHNICAL",
        topic: data.topic || "General",
        question: data.question,
        userNotes: data.userNotes || null,
        isMistake: false,
      },
    });
    return NextResponse.json({ savedQuestion: saved }, { status: 201 });
  }

  if (data.action === "coach" && data.question) {
    try {
      const res = await generateTextAi({
        userId: auth.user.userId,
        system: `You are an encouraging Engineering Mentor in INTERVIEWIQ Learning Mode (distinct from strict interview simulation).
Give:
1. A structured hint & core intuition.
2. Key concepts an interviewer checks.
3. A strong model answer structure (or STAR framework if behavioural) and common pitfall to avoid.`,
        prompt: `Category: ${data.category ?? "Technical"} | Topic: ${data.topic ?? "General"}
Question: ${data.question}
${data.userNotes ? `Candidate's draft notes/attempt: ${data.userNotes}` : ""}`,
        temperature: 0.4,
      });
      return NextResponse.json({ guidance: res.text, provider: res.provider });
    } catch (err) {
      if (err instanceof AiConfigurationError) {
        return NextResponse.json(
          { error: "AI_NOT_CONFIGURED", message: err.message },
          { status: 503 }
        );
      }
      throw err;
    }
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Question ID required." }, { status: 400 });
  }

  const db = await ensureDbReady();
  await db.savedQuestion.deleteMany({
    where: { id, userId: auth.user.userId },
  });

  return NextResponse.json({ success: true });
}

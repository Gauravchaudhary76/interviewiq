import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const userId = auth.user.userId;

  const [sessions, history, submissions, recommendations, user, coachProfile] = await Promise.all([
    db.interviewSession.findMany({
      where: { userId },
      include: {
        report: {
          select: {
            id: true,
            overallScore: true,
            readinessScore: true,
            technicalScore: true,
            communicationScore: true,
            weakTopics: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.performanceHistory.findMany({
      where: { userId },
      orderBy: { recordedAt: "asc" },
      take: 30,
    }),
    db.codeSubmission.findMany({
      where: { userId, isSubmit: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    db.learningRecommendation.findMany({
      where: { userId, completed: false },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    db.user.findUnique({
      where: { id: userId },
      select: { name: true, profile: true, preferences: true },
    }),
    db.coachProfile.findUnique({
      where: { userId },
    }),
  ]);

  const completedSessions = sessions.filter((s) => s.status === "COMPLETED");
  const activeOrPaused = sessions.find(
    (s) => s.status === "IN_PROGRESS" || s.status === "PAUSED" || s.status === "CONFIGURED"
  );

  const scoredReports = completedSessions
    .map((s) => s.report)
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  const avg = (vals: number[]) =>
    vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;

  const overallReadiness = avg(scoredReports.map((r) => r.readinessScore));
  const avgPerformance = avg(scoredReports.map((r) => r.overallScore));
  const avgTechnical = avg(scoredReports.map((r) => r.technicalScore));
  const avgCommunication = avg(scoredReports.map((r) => r.communicationScore));

  const passedDsa = submissions.filter((s) => s.status === "PASSED").length;
  const dsaPerformance =
    submissions.length > 0 ? Math.round((passedDsa / submissions.length) * 100) : null;

  // Weekly preparation activity (last 7 days)
  const weeklyMap = new Map<string, { day: string; interviews: number; minutes: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { weekday: "short" });
    weeklyMap.set(key, { day: label, interviews: 0, minutes: 0 });
  }
  for (const s of completedSessions) {
    const key = (s.endedAt ?? s.createdAt).toISOString().slice(0, 10);
    const bucket = weeklyMap.get(key);
    if (bucket) {
      bucket.interviews += 1;
      bucket.minutes += Math.max(1, Math.round(s.durationSeconds / 60));
    }
  }

  // Weakest technical areas aggregation
  const weakCounts = new Map<string, number>();
  for (const r of scoredReports) {
    const topics = Array.isArray(r.weakTopics) ? (r.weakTopics as string[]) : [];
    for (const t of topics) {
      weakCounts.set(t, (weakCounts.get(t) ?? 0) + 1);
    }
  }
  const weakestAreas = Array.from(weakCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([topic, count]) => ({ topic, count }));

  const hasDemoData = sessions.some((s) => s.isDemo);

  return NextResponse.json({
    user: {
      name: user?.name ?? auth.user.name,
      targetRole: user?.profile?.targetRole ?? "Software Engineer",
      dailyGoalMinutes: user?.preferences?.dailyGoalMinutes ?? 30,
    },
    hasDemoData,
    metrics: {
      overallReadiness,
      totalCompleted: completedSessions.length,
      avgPerformance,
      avgTechnical,
      avgCommunication,
      dsaPerformance,
      dsaSolvedCount: passedDsa,
      dsaTotalSubmissions: submissions.length,
    },
    continueSession: activeOrPaused
      ? {
          id: activeOrPaused.id,
          title: activeOrPaused.title,
          mode: activeOrPaused.mode,
          status: activeOrPaused.status,
        }
      : null,
    recentSessions: sessions.slice(0, 5),
    weeklyActivity: Array.from(weeklyMap.values()),
    skillTrend: history.map((h) => ({
      date: h.recordedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      overall: h.overallScore,
      technical: h.technicalScore,
      communication: h.communicationScore,
    })),
    weakestAreas,
    recommendations,
    coachInsight: coachProfile
      ? {
          coachSummary: coachProfile.coachSummary,
          smartNextActivity: coachProfile.smartNextActivity,
          improvingTopics: coachProfile.improvingTopics,
        }
      : null,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => ({}));
  const db = await ensureDbReady();
  const userId = auth.user.userId;

  if (body.action === "clear_demo") {
    await db.interviewSession.deleteMany({ where: { userId, isDemo: true } });
    // Re-sync performance history for non-demo sessions
    const remainingIds = (
      await db.interviewSession.findMany({ where: { userId }, select: { id: true } })
    ).map((s) => s.id);
    await db.performanceHistory.deleteMany({
      where: { userId, sessionId: { notIn: remainingIds } },
    });
    return NextResponse.json({ cleared: true });
  }

  if (body.action === "seed_demo") {
    const existingDemo = await db.interviewSession.count({ where: { userId, isDemo: true } });
    if (existingDemo > 0) {
      return NextResponse.json({ seeded: false, message: "Demonstration dataset is already loaded." });
    }

    const demoSpecs = [
      {
        title: "[Demo] Java OOP & DBMS Technical Screen",
        mode: "TECHNICAL" as const,
        personality: "PROFESSIONAL" as const,
        daysAgo: 5,
        duration: 1320,
        overall: 68,
        technical: 65,
        communication: 74,
        problemSolving: 66,
        weakTopics: ["Time Complexity", "Database Indexing"],
      },
      {
        title: "[Demo] Resume & Expense Tracker Deep Dive",
        mode: "PROJECT_DEEP_DIVE" as const,
        personality: "FRIENDLY" as const,
        daysAgo: 3,
        duration: 1540,
        overall: 76,
        technical: 74,
        communication: 79,
        problemSolving: 75,
        weakTopics: ["Concurrency & File Locking", "Time Complexity"],
      },
      {
        title: "[Demo] Arrays & HashMap Coding Simulation",
        mode: "DSA" as const,
        personality: "STRICT" as const,
        daysAgo: 1,
        duration: 1680,
        overall: 82,
        technical: 84,
        communication: 81,
        problemSolving: 83,
        weakTopics: ["Edge Case Handling"],
      },
    ];

    for (const d of demoSpecs) {
      const date = new Date();
      date.setDate(date.getDate() - d.daysAgo);
      const cfg = await db.interviewConfiguration.create({
        data: {
          userId,
          title: d.title,
          mode: d.mode,
          personality: d.personality,
          difficulty: "MEDIUM",
          durationMinutes: 25,
          targetRole: "Software Engineer",
        },
      });
      const sess = await db.interviewSession.create({
        data: {
          userId,
          configId: cfg.id,
          title: d.title,
          mode: d.mode,
          personality: d.personality,
          difficulty: "MEDIUM",
          status: "COMPLETED",
          currentStage: "CONCLUSION",
          stagePlan: ["WELCOME", "INTRODUCTION", "TECHNICAL_ASSESSMENT", "CONCLUSION"],
          completedStages: ["WELCOME", "INTRODUCTION", "TECHNICAL_ASSESSMENT", "CONCLUSION"],
          isDemo: true,
          durationSeconds: d.duration,
          startedAt: date,
          endedAt: new Date(date.getTime() + d.duration * 1000),
          transcript: {
            create: [
              {
                speaker: "AI",
                stage: "WELCOME",
                content: "Hello! Welcome to your demonstration interview session on INTERVIEWIQ.",
                timestampSec: 5,
                markerLabel: "Session opened",
                markerSentiment: "neutral",
              },
              {
                speaker: "CANDIDATE",
                stage: "INTRODUCTION",
                content: "Hi, I am preparing for software engineering interviews with Java and Python.",
                timestampSec: 30,
                markerLabel: "Clear introduction",
                markerSentiment: "positive",
              },
            ],
          },
          report: {
            create: {
              overallScore: d.overall,
              readinessScore: d.overall,
              technicalScore: d.technical,
              problemSolvingScore: d.problemSolving,
              communicationScore: d.communication,
              answerAccuracyScore: d.technical,
              interviewerReview:
                "[Demonstration Data] Clearly labeled sample report showing progression across sessions. Start a real AI interview to generate authentic evidence-based feedback.",
              weakTopics: d.weakTopics,
              timelineMarkers: [
                {
                  timestampSec: 30,
                  label: "Clear introduction",
                  sentiment: "positive",
                  detail: "Concise background summary.",
                },
              ],
              improvementPlan: [
                {
                  day: "Day 1",
                  focus: d.weakTopics[0],
                  tasks: ["Review fundamentals and run a targeted mock session."],
                  category: "DSA",
                },
              ],
            },
          },
        },
      });
      await db.performanceHistory.create({
        data: {
          userId,
          sessionId: sess.id,
          mode: d.mode,
          overallScore: d.overall,
          technicalScore: d.technical,
          communicationScore: d.communication,
          dsaScore: d.mode === "DSA" ? d.problemSolving : null,
          recordedAt: date,
        },
      });
    }

    return NextResponse.json({ seeded: true });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}

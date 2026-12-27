import { z } from "zod";
import { ensureDbReady } from "@/lib/db";
import { AiConfigurationError, generateStructuredAi } from "@/lib/ai/provider";

const coachSynthesisSchema = z.object({
  coachSummary: z.string(),
  communicationWeaknesses: z.array(z.string()).default([]),
  smartNextActivity: z.object({
    recommendedMode: z.enum([
      "HR",
      "TECHNICAL",
      "RESUME",
      "PROJECT_DEEP_DIVE",
      "DSA",
      "SYSTEM_DESIGN",
    ]),
    title: z.string(),
    reason: z.string(),
    targetTopics: z.array(z.string()).default([]),
  }),
  roadmapDays: z
    .array(
      z.object({
        day: z.string(),
        focus: z.string(),
        category: z.enum(["DSA", "OOP", "DBMS", "OS", "CN", "HR", "COMMUNICATION", "PROJECT"]),
        priority: z.enum(["HIGH", "MEDIUM", "LOW"]),
        tasks: z.array(z.string()),
      })
    )
    .default([]),
});

export interface CoachComputedMetrics {
  completedInterviewsCount: number;
  scoreDelta: number | null;
  recurringMistakes: Array<{ topic: string; count: number; latestEvidence: string }>;
  weakTopics: Array<{ topic: string; occurrences: number }>;
  improvingTopics: string[];
  practiceTopics: string[];
  dsaDifficulties: {
    totalSubmissions: number;
    passedCount: number;
    passRate: number | null;
    hintAssistedCount: number;
    hintDependencyRate: number;
    strugglingTopics: string[];
  };
  communicationWeaknesses: string[];
}

export async function computeLongTermWeaknessMetrics(
  userId: string
): Promise<CoachComputedMetrics> {
  const db = await ensureDbReady();

  const [completedSessions, evaluations, submissions] = await Promise.all([
    db.interviewSession.findMany({
      where: { userId, status: "COMPLETED" },
      include: { report: true },
      orderBy: { createdAt: "asc" },
    }),
    db.interviewEvaluation.findMany({
      where: { session: { userId } },
      orderBy: { createdAt: "desc" },
    }),
    db.codeSubmission.findMany({
      where: { userId, isSubmit: true },
      include: { problem: { select: { topic: true, difficulty: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const reports = completedSessions
    .map((s) => s.report)
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  let scoreDelta: number | null = null;
  if (reports.length >= 2) {
    scoreDelta = reports[reports.length - 1].overallScore - reports[0].overallScore;
  }

  // Recurring mistakes from evaluations (PARTIAL / INCORRECT)
  const mistakeMap = new Map<string, { count: number; latestEvidence: string }>();
  for (const ev of evaluations) {
    if (ev.verdict === "CORRECT") continue;
    const prev = mistakeMap.get(ev.questionTopic);
    if (!prev) {
      mistakeMap.set(ev.questionTopic, {
        count: 1,
        latestEvidence: ev.evidenceQuote || ev.internalNote,
      });
    } else {
      prev.count += 1;
    }
  }

  // Include weakTopics from reports
  const weakTopicCounts = new Map<string, number>();
  for (const r of reports) {
    const wt = Array.isArray(r.weakTopics) ? (r.weakTopics as string[]) : [];
    for (const topic of wt) {
      weakTopicCounts.set(topic, (weakTopicCounts.get(topic) ?? 0) + 1);
    }
  }
  for (const [topic, info] of mistakeMap.entries()) {
    weakTopicCounts.set(topic, Math.max(weakTopicCounts.get(topic) ?? 0, info.count));
  }

  const weakTopics = Array.from(weakTopicCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([topic, occurrences]) => ({ topic, occurrences }));

  // Improving topics: appeared in earlier reports, NOT in latest report
  let improvingTopics: string[] = [];
  if (reports.length >= 2) {
    const latestWeak = new Set(
      Array.isArray(reports[reports.length - 1].weakTopics)
        ? (reports[reports.length - 1].weakTopics as string[])
        : []
    );
    const earlierWeak = new Set<string>();
    for (const r of reports.slice(0, -1)) {
      const wt = Array.isArray(r.weakTopics) ? (r.weakTopics as string[]) : [];
      wt.forEach((t) => earlierWeak.add(t));
    }
    improvingTopics = Array.from(earlierWeak).filter((t) => !latestWeak.has(t)).slice(0, 5);
  }

  const latestWeakTopics =
    reports.length > 0 && Array.isArray(reports[reports.length - 1].weakTopics)
      ? (reports[reports.length - 1].weakTopics as string[])
      : [];
  const practiceTopics = Array.from(
    new Set([...latestWeakTopics, ...weakTopics.slice(0, 4).map((w) => w.topic)])
  ).slice(0, 6);

  // DSA stats & hint usage
  const totalSubmissions = submissions.length;
  const passedCount = submissions.filter((s) => s.status === "PASSED").length;
  const passRate =
    totalSubmissions > 0 ? Math.round((passedCount / totalSubmissions) * 100) : null;
  const hintAssistedCount = submissions.filter(
    (s) => s.hintUsage === "ONE_HINT" || s.hintUsage === "MULTIPLE_HINTS"
  ).length;
  const hintDependencyRate =
    totalSubmissions > 0 ? Math.round((hintAssistedCount / totalSubmissions) * 100) : 0;

  const dsaFailCounts = new Map<string, number>();
  for (const s of submissions) {
    if (s.status !== "PASSED" || s.hintUsage === "MULTIPLE_HINTS") {
      const t = s.problem.topic;
      dsaFailCounts.set(t, (dsaFailCounts.get(t) ?? 0) + 1);
    }
  }
  const strugglingTopics = Array.from(dsaFailCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([t]) => t);

  // Communication weaknesses from reports
  const commWeakSet = new Set<string>();
  for (const r of reports.slice(-3)) {
    const cm = r.communicationMetrics as {
      recommendations?: string[];
      speechSummary?: { totalFillerWords?: number; averageWpm?: number | null };
    } | null;
    if (cm?.speechSummary?.totalFillerWords && cm.speechSummary.totalFillerWords > 5) {
      commWeakSet.add(`Elevated filler words (${cm.speechSummary.totalFillerWords} in recent session)`);
    }
    if (Array.isArray(cm?.recommendations)) {
      for (const rec of cm.recommendations.slice(0, 2)) {
        commWeakSet.add(rec);
      }
    }
  }

  return {
    completedInterviewsCount: completedSessions.length,
    scoreDelta,
    recurringMistakes: Array.from(mistakeMap.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 6)
      .map(([topic, val]) => ({
        topic,
        count: val.count,
        latestEvidence: val.latestEvidence,
      })),
    weakTopics,
    improvingTopics,
    practiceTopics,
    dsaDifficulties: {
      totalSubmissions,
      passedCount,
      passRate,
      hintAssistedCount,
      hintDependencyRate,
      strugglingTopics,
    },
    communicationWeaknesses: Array.from(commWeakSet).slice(0, 5),
  };
}

function buildFallbackNextActivity(metrics: CoachComputedMetrics, avgComm: number | null, avgTech: number | null) {
  if (
    metrics.dsaDifficulties.passRate !== null &&
    (metrics.dsaDifficulties.passRate < 65 || metrics.dsaDifficulties.hintDependencyRate > 45)
  ) {
    return {
      recommendedMode: "DSA" as const,
      title: "Targeted DSA Optimisation Session",
      reason: `Your DSA pass rate is ${metrics.dsaDifficulties.passRate}% with ${metrics.dsaDifficulties.hintDependencyRate}% hint dependency. Practise solving without hints and justifying complexity.`,
      targetTopics: metrics.dsaDifficulties.strugglingTopics,
    };
  }
  if (avgComm !== null && avgTech !== null && avgComm + 5 < avgTech) {
    return {
      recommendedMode: "HR" as const,
      title: "Structured Communication & STAR Practice",
      reason: `Communication (${avgComm}%) trails your technical score (${avgTech}%). Focus on concise STAR answers and reducing filler words.`,
      targetTopics: ["STAR Structure", "Concise Explanations"],
    };
  }
  return {
    recommendedMode: "PROJECT_DEEP_DIVE" as const,
    title: "Project Architecture Deep-Dive Mock",
    reason:
      metrics.weakTopics.length > 0
        ? `Target recurring weak concepts (${metrics.weakTopics.slice(0, 2).map((w) => w.topic).join(", ")}) in a realistic deep-dive.`
        : "Complete an interview session so the AI Coach can calibrate your personalized roadmap.",
    targetTopics: metrics.weakTopics.slice(0, 3).map((w) => w.topic),
  };
}

export async function refreshCoachProfile(params: {
  userId: string;
  replaceRecommendations?: boolean;
}) {
  const db = await ensureDbReady();
  const metrics = await computeLongTermWeaknessMetrics(params.userId);

  const reports = await db.interviewReport.findMany({
    where: { session: { userId: params.userId } },
    include: {
      session: { select: { title: true, mode: true, createdAt: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  const avgTech = reports.length
    ? Math.round(reports.reduce((a, r) => a + r.technicalScore, 0) / reports.length)
    : null;
  const avgComm = reports.length
    ? Math.round(reports.reduce((a, r) => a + r.communicationScore, 0) / reports.length)
    : null;

  let coachSummary: string | null = null;
  let smartNextActivity: z.infer<typeof coachSynthesisSchema>["smartNextActivity"] =
    buildFallbackNextActivity(metrics, avgComm, avgTech);
  let commWeaknesses = metrics.communicationWeaknesses;
  let roadmapDays: Array<{
    day: string;
    focus: string;
    category: string;
    priority: string;
    tasks: string[];
  }> = [];
  let aiSynthesized = false;
  let warning: string | undefined;

  if (reports.length > 0 || metrics.dsaDifficulties.totalSubmissions > 0) {
    try {
      const prompt = `CANDIDATE LONGITUDINAL DATA:
Completed Interviews: ${metrics.completedInterviewsCount}
Score Delta (oldest vs latest): ${metrics.scoreDelta ?? "N/A"}
Average Technical Score: ${avgTech ?? "N/A"} | Average Communication Score: ${avgComm ?? "N/A"}

RECENT INTERVIEW SUMMARIES:
${JSON.stringify(
  reports.map((r) => ({
    title: r.session.title,
    mode: r.session.mode,
    overall: r.overallScore,
    technical: r.technicalScore,
    communication: r.communicationScore,
    weakTopics: r.weakTopics,
    review: r.interviewerReview,
  })),
  null,
  2
).slice(0, 6000)}

RECURRING MISTAKES ACROSS TURNS:
${JSON.stringify(metrics.recurringMistakes)}

WEAK TOPICS: ${JSON.stringify(metrics.weakTopics)}
IMPROVING TOPICS: ${JSON.stringify(metrics.improvingTopics)}
DSA DIFFICULTIES: ${JSON.stringify(metrics.dsaDifficulties)}
COMMUNICATION OBSERVATIONS: ${JSON.stringify(metrics.communicationWeaknesses)}`;

      const aiRes = await generateStructuredAi({
        userId: params.userId,
        system: `You are INTERVIEWIQ's Senior Personal Career Coach with long-term memory across all of the candidate's interviews and coding submissions.
Synthesize concrete multi-interview patterns (e.g. recurring weaknesses across multiple sessions, topics that improved, hint dependency, communication gaps).
Do NOT give generic advice; reference actual observed topics and numbers from the candidate's data.
Recommend the single smartest next practice interview mode (HR, TECHNICAL, RESUME, PROJECT_DEEP_DIVE, DSA, or SYSTEM_DESIGN) and create a crisp 5-day adaptive preparation roadmap.`,
        prompt,
        schema: coachSynthesisSchema,
        temperature: 0.3,
      });

      coachSummary = aiRes.data.coachSummary;
      smartNextActivity = aiRes.data.smartNextActivity;
      if (aiRes.data.communicationWeaknesses.length > 0) {
        commWeaknesses = aiRes.data.communicationWeaknesses;
      }
      roadmapDays = aiRes.data.roadmapDays;
      aiSynthesized = true;
    } catch (err) {
      if (err instanceof AiConfigurationError) {
        warning = err.message;
        coachSummary =
          metrics.weakTopics.length > 0
            ? `Across ${metrics.completedInterviewsCount} completed interview(s), your most frequent weak areas are ${metrics.weakTopics
                .slice(0, 3)
                .map((w) => `${w.topic} (${w.occurrences}x)`)
                .join(", ")}. Configure an AI provider key to synthesize a full personalized coaching plan.`
            : null;
      } else {
        throw err;
      }
    }
  }

  const saved = await db.coachProfile.upsert({
    where: { userId: params.userId },
    update: {
      recurringMistakes: metrics.recurringMistakes,
      weakTopics: metrics.weakTopics,
      improvingTopics: metrics.improvingTopics,
      practiceTopics: metrics.practiceTopics,
      dsaDifficulties: metrics.dsaDifficulties,
      communicationWeaknesses: commWeaknesses,
      hintDependencyRate: metrics.dsaDifficulties.hintDependencyRate,
      smartNextActivity,
      coachSummary,
      roadmapDays,
      lastSynthesizedAt: new Date(),
    },
    create: {
      userId: params.userId,
      recurringMistakes: metrics.recurringMistakes,
      weakTopics: metrics.weakTopics,
      improvingTopics: metrics.improvingTopics,
      practiceTopics: metrics.practiceTopics,
      dsaDifficulties: metrics.dsaDifficulties,
      communicationWeaknesses: commWeaknesses,
      hintDependencyRate: metrics.dsaDifficulties.hintDependencyRate,
      smartNextActivity,
      coachSummary,
      roadmapDays,
      lastSynthesizedAt: new Date(),
    },
  });

  if (params.replaceRecommendations && roadmapDays.length > 0) {
    await db.learningRecommendation.deleteMany({
      where: { userId: params.userId, completed: false },
    });
    await db.learningRecommendation.createMany({
      data: roadmapDays.slice(0, 6).map((day) => ({
        userId: params.userId,
        topic: `${day.day}: ${day.focus}`,
        category: day.category,
        priority: day.priority,
        reason: "Adaptive AI Coach Roadmap (across interview history)",
        actionItems: day.tasks,
      })),
    });
  }

  return {
    coachProfile: saved,
    metrics,
    aiSynthesized,
    warning,
  };
}

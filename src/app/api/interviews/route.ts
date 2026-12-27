import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { buildStagePlan } from "@/lib/interviewer/prompts";

const createInterviewSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  mode: z.enum([
    "HR",
    "TECHNICAL",
    "RESUME",
    "PROJECT_DEEP_DIVE",
    "DSA",
    "SYSTEM_DESIGN",
    "CUSTOM",
  ]),
  personality: z.enum(["FRIENDLY", "PROFESSIONAL", "STRICT"]).default("PROFESSIONAL"),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD", "ADAPTIVE"]).default("ADAPTIVE"),
  durationMinutes: z.number().int().min(10).max(90).default(25),
  targetRole: z.string().trim().max(120).optional().nullable(),
  targetCompany: z.string().trim().max(120).optional().nullable(),
  jobDescription: z.string().trim().max(8000).optional().nullable(),
  customTopics: z.array(z.string().trim().max(60)).max(15).default([]),
  resumeId: z.string().optional().nullable(),
  githubRepoId: z.string().optional().nullable(),
  codingProblemId: z.string().optional().nullable(),
  voiceEnabled: z.boolean().default(true),
  cameraEnabled: z.boolean().default(false),
  recordingEnabled: z.boolean().default(false),
  learningMode: z.boolean().default(false),
});

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const sessions = await db.interviewSession.findMany({
    where: { userId: auth.user.userId },
    include: {
      report: {
        select: {
          id: true,
          overallScore: true,
          technicalScore: true,
          communicationScore: true,
          readinessScore: true,
          weakTopics: true,
        },
      },
      resume: {
        select: { id: true, fileName: true, targetCompany: true },
      },
      recording: {
        select: { id: true, durationSeconds: true, fileSize: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ sessions });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createInterviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid interview configuration." },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    const data = parsed.data;

    let validResumeId: string | null = null;
    if (data.resumeId) {
      const resume = await db.resume.findFirst({
        where: { id: data.resumeId, userId: auth.user.userId },
        select: { id: true },
      });
      if (resume) validResumeId = resume.id;
    }

    let validGithubRepoId: string | null = null;
    if (data.githubRepoId) {
      const repo = await db.gitHubRepository.findFirst({
        where: { id: data.githubRepoId, userId: auth.user.userId },
        select: { id: true },
      });
      if (repo) validGithubRepoId = repo.id;
    }

    const stagePlan = buildStagePlan(data.mode, data.durationMinutes);
    const defaultTitle =
      data.title ||
      `${data.mode.replace(/_/g, " ")} Interview${data.targetCompany ? ` — ${data.targetCompany}` : ""}`;

    const config = await db.interviewConfiguration.create({
      data: {
        userId: auth.user.userId,
        title: defaultTitle,
        mode: data.mode,
        personality: data.personality,
        difficulty: data.difficulty,
        durationMinutes: data.durationMinutes,
        targetRole: data.targetRole ?? null,
        targetCompany: data.targetCompany ?? null,
        jobDescription: data.jobDescription ?? null,
        customTopics: data.customTopics,
        voiceEnabled: data.voiceEnabled,
        cameraEnabled: data.cameraEnabled,
        recordingEnabled: data.recordingEnabled,
        learningMode: data.learningMode,
      },
    });

    const session = await db.interviewSession.create({
      data: {
        userId: auth.user.userId,
        configId: config.id,
        resumeId: validResumeId,
        githubRepoId: validGithubRepoId,
        codingProblemId: data.codingProblemId ?? null,
        title: defaultTitle,
        mode: data.mode,
        personality: data.personality,
        difficulty: data.difficulty,
        status: "CONFIGURED",
        currentStage: stagePlan[0] ?? "WELCOME",
        stagePlan,
        completedStages: [],
        currentTopic: data.customTopics[0] ?? data.mode.replace(/_/g, " "),
      },
      include: {
        config: true,
        resume: { include: { analysis: true } },
        githubRepo: true,
        codingProblem: true,
      },
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    console.error("Create interview error:", err);
    return NextResponse.json({ error: "Failed to create interview session." }, { status: 500 });
  }
}

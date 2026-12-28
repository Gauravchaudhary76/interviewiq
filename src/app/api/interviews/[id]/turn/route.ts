import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { ModelMessage } from "ai";
import type { InterviewStage } from "@prisma/client";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { AiConfigurationError, streamConversationAi } from "@/lib/ai/provider";
import {
  analyzeSpeechTelemetry,
  buildInterviewerSystemPrompt,
} from "@/lib/interviewer/prompts";
import { evaluateCandidateTurn } from "@/lib/interviewer/evaluator";

const turnRequestSchema = z.object({
  action: z
    .enum(["start", "answer", "repeat", "clarify", "hint", "silence", "wrap_up", "code_event"])
    .default("answer"),
  message: z.string().max(12000).optional().default(""),
  inputMode: z.enum(["voice", "text"]).default("text"),
  elapsedSeconds: z.number().int().min(0).default(0),
  answerDurationSeconds: z.number().int().min(0).default(15),
  pauseDurationMs: z.number().int().min(0).default(0),
  latestCode: z.string().max(20000).optional(),
  latestLanguage: z.string().max(30).optional(),
});

function formatResumeContext(analysis: {
  personalInfo: unknown;
  education: unknown;
  technicalSkills: unknown;
  programmingLangs: unknown;
  projects: unknown;
  internships: unknown;
  workExperience: unknown;
  weakClaims: unknown;
} | null): string | null {
  if (!analysis) return null;
  return JSON.stringify(
    {
      personalInfo: analysis.personalInfo,
      education: analysis.education,
      programmingLangs: analysis.programmingLangs,
      technicalSkills: analysis.technicalSkills,
      projects: analysis.projects,
      internships: analysis.internships,
      workExperience: analysis.workExperience,
      weakClaims: analysis.weakClaims,
    },
    null,
    2
  ).slice(0, 5000);
}

function formatRepoContext(
  repo: {
    fullName: string;
    primaryLanguage: string | null;
    description: string | null;
    analysis: unknown;
  } | null
): string | null {
  if (!repo) return null;
  return JSON.stringify(
    {
      repository: repo.fullName,
      primaryLanguage: repo.primaryLanguage,
      description: repo.description,
      analysis: repo.analysis,
    },
    null,
    2
  ).slice(0, 6000);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const rl = checkRateLimit(`interview:turn:${auth.user.userId}`, 120, 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Turn rate limit exceeded." }, { status: 429 });
  }

  const { id } = await context.params;
  const db = await ensureDbReady();
  const session = await db.interviewSession.findFirst({
    where: { id, userId: auth.user.userId },
    include: {
      config: true,
      resume: { include: { analysis: true } },
      githubRepo: true,
      codingProblem: true,
      transcript: { orderBy: { createdAt: "asc" } },
      questions: { orderBy: { orderIndex: "asc" } },
      codeSubmissions: { orderBy: { createdAt: "desc" }, take: 3 },
    },
  });

  if (!session) {
    return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
  }

  if (session.status === "COMPLETED" || session.status === "CANCELLED") {
    return NextResponse.json({ error: "This interview session is already closed." }, { status: 400 });
  }

  const body = await req.json();
  const parsed = turnRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid turn payload." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const stagePlan = (Array.isArray(session.stagePlan)
    ? session.stagePlan
    : ["WELCOME", "INTRODUCTION", "TECHNICAL_ASSESSMENT", "CONCLUSION"]) as InterviewStage[];
  const completedStages = (Array.isArray(session.completedStages)
    ? session.completedStages
    : []) as InterviewStage[];

  if (session.status === "CONFIGURED") {
    await db.interviewSession.update({
      where: { id },
      data: { status: "IN_PROGRESS", startedAt: new Date() },
    });
  }

  // Handle candidate message persistence + speech telemetry
  let telemetryNote: { label: string; sentiment: "positive" | "neutral" | "warning" } | null = null;
  let speechTelemetry = {
    wordCount: 0,
    wpm: null as number | null,
    fillerCount: 0,
    fillerWordsFound: [] as Array<{ word: string; count: number }>,
    repeatedPhrases: [] as string[],
  };

  if (
    (input.action === "answer" || input.action === "clarify" || input.action === "hint") &&
    input.message.trim()
  ) {
    speechTelemetry = analyzeSpeechTelemetry(input.message, input.answerDurationSeconds);
    if (speechTelemetry.fillerCount >= 4) {
      telemetryNote = {
        label: `Excessive filler words (${speechTelemetry.fillerCount})`,
        sentiment: "warning",
      };
    }

    const lastQuestion = session.questions[session.questions.length - 1];
    await db.candidateResponse.create({
      data: {
        sessionId: id,
        questionId: lastQuestion?.id ?? null,
        responseText: input.message.trim(),
        inputMode: input.inputMode,
        durationSeconds: input.answerDurationSeconds,
        wpm: speechTelemetry.wpm,
        fillerCount: speechTelemetry.fillerCount,
        fillerWordsFound: speechTelemetry.fillerWordsFound,
        pauseDurationMs: input.pauseDurationMs,
        repeatedPhrases: speechTelemetry.repeatedPhrases,
      },
    });

    await db.transcriptEntry.create({
      data: {
        sessionId: id,
        speaker: "CANDIDATE",
        stage: session.currentStage,
        content: input.message.trim(),
        timestampSec: input.elapsedSeconds,
        markerLabel: telemetryNote?.label ?? null,
        markerSentiment: telemetryNote?.sentiment ?? null,
      },
    });
  }

  if (input.action === "code_event" && input.message.trim()) {
    await db.transcriptEntry.create({
      data: {
        sessionId: id,
        speaker: "SYSTEM",
        stage: session.currentStage,
        content: input.message.trim(),
        timestampSec: input.elapsedSeconds,
        markerLabel: "Code Execution Update",
        markerSentiment: "neutral",
      },
    });
  }

  // Build conversation history
  const messages: ModelMessage[] = session.transcript.map((entry) => ({
    role: entry.speaker === "AI" ? ("assistant" as const) : ("user" as const),
    content: entry.content,
  }));

  if (input.action === "start") {
    if (session.mode === "DSA" && session.codingProblem) {
      messages.push({
        role: "user",
        content: `Begin the live DSA coding interview for "${session.codingProblem.title}". Greet the candidate briefly in one crisp sentence and immediately ask your first live question asking them to explain how they understand the problem and their initial approach.`,
      });
    } else {
      messages.push({
        role: "user",
        content:
          "Please begin the interview with a warm, realistic opening greeting and check how I am doing or ask me to briefly introduce myself.",
      });
    }
  } else if (input.action === "code_event") {
    messages.push({
      role: "user",
      content: `[IDE Execution Event: ${input.message.trim() || "Candidate ran/submitted code."}] React aloud concisely to their actual test results and current editor code above, and ask ONE live follow-up question (either probing a failing edge case/bug or checking time/space complexity & further optimisation).`,
    });
  } else if (input.action === "repeat") {
    messages.push({
      role: "user",
      content: "Could you please repeat your last question clearly?",
    });
  } else if (input.action === "silence") {
    messages.push({
      role: "user",
      content:
        "[Candidate has been quiet for a while without responding yet. Acknowledge gently, check if they need a moment or clarification, and keep the interview moving naturally.]",
    });
  } else if (input.action === "wrap_up") {
    messages.push({
      role: "user",
      content:
        "We are approaching the end of the interview. Please transition into concluding remarks or ask if I have any questions before closing professionally.",
    });
  } else if (input.action === "hint") {
    messages.push({
      role: "user",
      content:
        input.message.trim() ||
        "I am a bit stuck here. Could you give me a small nudge or hint without spoiling the full solution?",
    });
  } else if (input.message.trim()) {
    messages.push({
      role: "user",
      content: input.message.trim(),
    });
  }

  const whiteboardSummary = session.whiteboardData
    ? JSON.stringify(session.whiteboardData).slice(0, 2500)
    : null;

  const dsaSummary = session.codingProblem
    ? `Problem: ${session.codingProblem.title} (${session.codingProblem.difficulty}, ${session.codingProblem.topic})
Description: ${session.codingProblem.description}
${input.latestCode ? `Candidate's Current Editor Code (${input.latestLanguage ?? "code"}):\n${input.latestCode.slice(0, 4000)}` : ""}
Recent Submissions: ${JSON.stringify(
        session.codeSubmissions.map((s) => ({
          language: s.language,
          status: s.status,
          passed: `${s.passedCount}/${s.totalCount}`,
        }))
      )}`
    : null;

  const systemPrompt = buildInterviewerSystemPrompt({
    mode: session.mode,
    personality: session.personality,
    difficulty: session.difficulty,
    currentStage: session.currentStage,
    stagePlan,
    completedStages,
    durationMinutes: session.config.durationMinutes,
    elapsedSeconds: input.elapsedSeconds,
    targetRole: session.config.targetRole,
    targetCompany: session.config.targetCompany,
    jobDescription: session.config.jobDescription,
    customTopics: Array.isArray(session.config.customTopics)
      ? (session.config.customTopics as string[])
      : [],
    learningMode: session.config.learningMode,
    resumeSummary: formatResumeContext(session.resume?.analysis ?? null),
    repoSummary: formatRepoContext(session.githubRepo ?? null),
    whiteboardSummary,
    dsaSummary,
  });

  try {
    const { result } = await streamConversationAi({
      userId: auth.user.userId,
      system: systemPrompt,
      messages,
      temperature: 0.65,
    });

    // Run silent evaluation in parallel if candidate answered
    const lastQuestion = session.questions[session.questions.length - 1];
    const evalPromise =
      input.action === "answer" && input.message.trim() && lastQuestion
        ? evaluateCandidateTurn({
            userId: auth.user.userId,
            mode: session.mode,
            currentStage: session.currentStage,
            stagePlan,
            questionAsked: lastQuestion.questionText,
            candidateResponse: input.message.trim(),
            fillerCount: speechTelemetry.fillerCount,
            wpm: speechTelemetry.wpm,
          })
        : Promise.resolve(null);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        let fullText = "";
        try {
          for await (const chunk of result.textStream) {
            fullText += chunk;
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: "delta", text: chunk })}\n\n`)
            );
          }

          const cleanReply = fullText.trim();
          // Signal the client immediately so voice playback can begin without waiting for grading/DB writes
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: "speech_ready", text: cleanReply })}\n\n`
            )
          );
          const evalResult = await evalPromise;

          // Determine stage progression
          let nextStage = session.currentStage;
          if (input.action === "start") {
            if (session.mode === "DSA" && stagePlan.includes("PROBLEM_SOLVING")) {
              nextStage = "PROBLEM_SOLVING";
            } else if (stagePlan.includes("INTRODUCTION")) {
              nextStage = "WELCOME";
            }
          } else if (input.action === "wrap_up") {
            nextStage = "CONCLUSION";
          } else if (evalResult?.recommendedNextStage) {
            nextStage = evalResult.recommendedNextStage;
          } else {
            const idx = stagePlan.indexOf(session.currentStage);
            if (idx >= 0 && idx < stagePlan.length - 1 && session.questions.length >= idx + 1) {
              nextStage = stagePlan[idx + 1];
            }
          }

          const nextCompleted = new Set<InterviewStage>(completedStages);
          if (nextStage !== session.currentStage) {
            nextCompleted.add(session.currentStage);
          }

          if (evalResult) {
            await db.interviewEvaluation.create({
              data: {
                sessionId: id,
                questionTopic: evalResult.questionTopic,
                technicalAccuracy: evalResult.technicalAccuracy,
                clarityScore: evalResult.clarityScore,
                depthScore: evalResult.depthScore,
                verdict: evalResult.verdict,
                internalNote: evalResult.internalNote,
                evidenceQuote: evalResult.evidenceQuote,
                followUpNeeded: evalResult.followUpNeeded,
              },
            });
          }

          const topic = evalResult?.questionTopic || session.currentTopic || session.mode;

          await db.interviewQuestion.create({
            data: {
              sessionId: id,
              stage: nextStage,
              topic,
              difficulty: session.difficulty,
              questionText: cleanReply,
              orderIndex: session.questions.length + 1,
            },
          });

          await db.transcriptEntry.create({
            data: {
              sessionId: id,
              speaker: "AI",
              stage: nextStage,
              content: cleanReply,
              timestampSec: input.elapsedSeconds,
              markerLabel: evalResult?.notableMarker?.label ?? null,
              markerSentiment: evalResult?.notableMarker?.sentiment ?? null,
            },
          });

          await db.interviewSession.update({
            where: { id },
            data: {
              currentStage: nextStage,
              completedStages: Array.from(nextCompleted),
              currentTopic: topic,
              durationSeconds: input.elapsedSeconds,
            },
          });

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "done",
                fullText: cleanReply,
                stage: nextStage,
                completedStages: Array.from(nextCompleted),
                currentTopic: topic,
                learningFeedback: session.config.learningMode ? evalResult : null,
              })}\n\n`
            )
          );
          controller.close();
        } catch (err) {
          console.error("Stream turn error:", err);
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "error",
                error: err instanceof Error ? err.message : "Streaming turn failed.",
              })}\n\n`
            )
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    if (err instanceof AiConfigurationError) {
      return NextResponse.json(
        { error: "AI_NOT_CONFIGURED", message: err.message },
        { status: 503 }
      );
    }
    console.error("Interview turn error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Interview turn failed." },
      { status: 500 }
    );
  }
}

import { z } from "zod";
import { generateStructuredAi, AiConfigurationError } from "@/lib/ai/provider";
import type { InterviewStage } from "@prisma/client";

export const turnEvaluationSchema = z.object({
  questionTopic: z.string(),
  technicalAccuracy: z.number().int().min(0).max(100),
  clarityScore: z.number().int().min(0).max(100),
  depthScore: z.number().int().min(0).max(100),
  verdict: z.enum(["CORRECT", "PARTIAL", "INCORRECT"]),
  internalNote: z.string(),
  evidenceQuote: z.string(),
  followUpNeeded: z.boolean(),
  recommendedNextStage: z.enum([
    "WELCOME",
    "INTRODUCTION",
    "RESUME_DISCUSSION",
    "TECHNICAL_ASSESSMENT",
    "PROBLEM_SOLVING",
    "PROJECT_DEEP_DIVE",
    "FOLLOW_UP_QUESTIONS",
    "CANDIDATE_QUESTIONS",
    "CONCLUSION",
  ]),
  notableMarker: z
    .object({
      label: z.string(),
      sentiment: z.enum(["positive", "neutral", "warning"]),
    })
    .nullable(),
});

export const fullReportSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  readinessScore: z.number().int().min(0).max(100),
  technicalScore: z.number().int().min(0).max(100),
  problemSolvingScore: z.number().int().min(0).max(100),
  communicationScore: z.number().int().min(0).max(100),
  answerAccuracyScore: z.number().int().min(0).max(100),
  codeQualityScore: z.number().int().min(0).max(100).nullable(),
  presentationScore: z.number().int().min(0).max(100).nullable(),
  interviewerReview: z.string(),
  technicalBreakdown: z.object({
    correctAnswers: z.array(z.string()),
    partiallyCorrectAnswers: z.array(z.string()),
    incorrectAnswers: z.array(z.string()),
    weakConcepts: z.array(z.string()),
    codingMistakes: z.array(z.string()),
    optimisationAbility: z.string(),
    complexityAnalysis: z.string(),
    recommendedTopics: z.array(z.string()),
  }),
  communicationMetrics: z.object({
    speakingClarity: z.string(),
    answerStructure: z.string(),
    answerRelevance: z.string(),
    explanationQuality: z.string(),
    recommendations: z.array(z.string()),
  }),
  presentationMetrics: z.object({
    cameraFacingSummary: z.string(),
    postureSummary: z.string(),
    movementSummary: z.string(),
    limitationsNote: z.string(),
    suggestions: z.array(z.string()),
  }),
  evidenceItems: z.array(
    z.object({
      category: z.enum(["TECHNICAL", "PROBLEM_SOLVING", "COMMUNICATION", "CODE", "PRESENTATION"]),
      claim: z.string(),
      evidence: z.string(),
      impact: z.enum(["STRENGTH", "GAP", "NEUTRAL"]),
    })
  ),
  timelineMarkers: z.array(
    z.object({
      timestampSec: z.number().int().min(0),
      label: z.string(),
      sentiment: z.enum(["positive", "neutral", "warning"]),
      detail: z.string(),
    })
  ),
  improvementPlan: z.array(
    z.object({
      day: z.string(),
      focus: z.string(),
      tasks: z.array(z.string()),
      category: z.enum(["DSA", "OOP", "DBMS", "OS", "CN", "HR", "COMMUNICATION", "PROJECT"]),
    })
  ),
  weakTopics: z.array(z.string()),
});

export async function evaluateCandidateTurn(params: {
  userId: string;
  mode: string;
  currentStage: InterviewStage;
  stagePlan: InterviewStage[];
  questionAsked: string;
  candidateResponse: string;
  fillerCount: number;
  wpm: number | null;
}) {
  try {
    const res = await generateStructuredAi({
      userId: params.userId,
      system: `You are an objective Interview Evaluation Engine assessing a candidate's single response during a ${params.mode} interview.
Separate technical correctness from communication delivery.
Cite a verbatim short quote from the candidate's response in evidenceQuote.
Recommend the next stage from [${params.stagePlan.join(", ")}] based on whether the current stage goals are met or follow-up is still needed.`,
      prompt: `Current stage: ${params.currentStage}
Question asked by interviewer: "${params.questionAsked}"
Candidate response: "${params.candidateResponse}"
Observable speech metrics: WPM=${params.wpm ?? "N/A"}, fillerWords=${params.fillerCount}`,
      schema: turnEvaluationSchema,
      temperature: 0.2,
    });
    return res.data;
  } catch (err) {
    if (err instanceof AiConfigurationError) {
      return null;
    }
    console.error("Silent turn evaluation error:", err);
    return null;
  }
}

export async function generateFullInterviewReport(params: {
  userId: string;
  sessionTitle: string;
  mode: string;
  personality: string;
  durationSeconds: number;
  transcriptText: string;
  turnEvaluationsJson: string;
  codeSubmissionsJson: string;
  speechSummaryJson: string;
  cameraObservationsJson: string;
}) {
  const res = await generateStructuredAi({
    userId: params.userId,
    system: `You are the INTERVIEWIQ Senior Assessment Engine. Generate an accurate, strictly evidence-based post-interview performance report.
CRITICAL RULES:
1. Every score and claim MUST be backed by concrete evidence from the transcript, code submissions, test results, or observable telemetry.
2. Clearly separate technical performance from communication & presentation observations.
3. For presentation observations (camera/posture/gaze), ONLY state observable signals (e.g., frame presence, head orientation, movement) and NEVER claim to detect emotions, nervousness, confidence, or dishonesty. Always include a limitationsNote explaining that visual signals reflect framing/orientation only.
4. Create a practical 6-day personalized improvement roadmap targeting the candidate's actual weak areas observed in this session.`,
    prompt: `Session: ${params.sessionTitle} | Mode: ${params.mode} | Personality: ${params.personality} | Duration: ${params.durationSeconds}s

TRANSCRIPT:
${params.transcriptText.slice(0, 18000)}

TURN-BY-TURN EVALUATIONS:
${params.turnEvaluationsJson.slice(0, 6000)}

CODE SUBMISSIONS & TEST RESULTS:
${params.codeSubmissionsJson.slice(0, 4000)}

SPEECH TELEMETRY SUMMARY:
${params.speechSummaryJson}

OBSERVABLE CAMERA TELEMETRY (if enabled):
${params.cameraObservationsJson}`,
    schema: fullReportSchema,
    temperature: 0.2,
  });

  return res.data;
}

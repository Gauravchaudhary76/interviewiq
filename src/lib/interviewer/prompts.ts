import type {
  DifficultyLevel,
  InterviewMode,
  InterviewPersonality,
  InterviewStage,
} from "@prisma/client";

export function buildStagePlan(
  mode: InterviewMode,
  durationMinutes: number
): InterviewStage[] {
  const shortSession = durationMinutes <= 15;
  switch (mode) {
    case "HR":
      return shortSession
        ? ["WELCOME", "INTRODUCTION", "FOLLOW_UP_QUESTIONS", "CONCLUSION"]
        : [
            "WELCOME",
            "INTRODUCTION",
            "FOLLOW_UP_QUESTIONS",
            "CANDIDATE_QUESTIONS",
            "CONCLUSION",
          ];
    case "TECHNICAL":
      return shortSession
        ? ["WELCOME", "TECHNICAL_ASSESSMENT", "FOLLOW_UP_QUESTIONS", "CONCLUSION"]
        : [
            "WELCOME",
            "INTRODUCTION",
            "TECHNICAL_ASSESSMENT",
            "PROBLEM_SOLVING",
            "FOLLOW_UP_QUESTIONS",
            "CANDIDATE_QUESTIONS",
            "CONCLUSION",
          ];
    case "RESUME":
      return shortSession
        ? ["WELCOME", "RESUME_DISCUSSION", "PROJECT_DEEP_DIVE", "CONCLUSION"]
        : [
            "WELCOME",
            "INTRODUCTION",
            "RESUME_DISCUSSION",
            "PROJECT_DEEP_DIVE",
            "FOLLOW_UP_QUESTIONS",
            "CANDIDATE_QUESTIONS",
            "CONCLUSION",
          ];
    case "PROJECT_DEEP_DIVE":
      return [
        "WELCOME",
        "INTRODUCTION",
        "PROJECT_DEEP_DIVE",
        "FOLLOW_UP_QUESTIONS",
        "CANDIDATE_QUESTIONS",
        "CONCLUSION",
      ];
    case "DSA":
      return [
        "WELCOME",
        "PROBLEM_SOLVING",
        "FOLLOW_UP_QUESTIONS",
        "CANDIDATE_QUESTIONS",
        "CONCLUSION",
      ];
    case "SYSTEM_DESIGN":
      return [
        "WELCOME",
        "INTRODUCTION",
        "PROBLEM_SOLVING",
        "FOLLOW_UP_QUESTIONS",
        "CANDIDATE_QUESTIONS",
        "CONCLUSION",
      ];
    case "CUSTOM":
    default:
      return [
        "WELCOME",
        "INTRODUCTION",
        "TECHNICAL_ASSESSMENT",
        "PROJECT_DEEP_DIVE",
        "FOLLOW_UP_QUESTIONS",
        "CANDIDATE_QUESTIONS",
        "CONCLUSION",
      ];
  }
}

export function getInterviewerIdentity(personality: InterviewPersonality) {
  switch (personality) {
    case "FRIENDLY":
      return {
        name: "Aarav Mehta",
        title: "Senior Software Engineer & Mentor",
        directive: `PERSONALITY — FRIENDLY:
- Be warm, encouraging, and constructive while remaining professional.
- Acknowledge good reasoning briefly before probing deeper.
- Offer gentle nudges if the candidate gets stuck, without giving away full answers unless in Learning Mode.`,
      };
    case "STRICT":
      return {
        name: "Vikram Khanna",
        title: "Principal Staff Engineer",
        directive: `PERSONALITY — STRICT:
- Maintain a crisp, high-bar, pressure-style corporate technical interview tone.
- Be concise and direct; do not over-praise or give easy hints.
- Immediately challenge hand-wavy claims, vague buzzwords, edge-case omissions, and unstated complexity assumptions.`,
      };
    case "PROFESSIONAL":
    default:
      return {
        name: "Elena Vance",
        title: "Engineering Hiring Manager",
        directive: `PERSONALITY — PROFESSIONAL:
- Conduct a realistic, balanced, corporate interview atmosphere.
- Probe for concrete details, design trade-offs, and ownership.
- Keep transitions crisp and natural like a seasoned interviewer.`,
      };
  }
}

export function getModeInstruction(mode: InterviewMode, learningMode: boolean): string {
  const modePrompt = (() => {
    switch (mode) {
      case "HR":
        return `MODE — HR & BEHAVIOURAL INTERVIEW:
Focus on self-introduction, motivation, strengths/weaknesses, teamwork, conflict resolution, ownership, and situational judgment.
Evaluate answers using the STAR framework (Situation, Task, Action, Result). If a candidate gives a vague generalization ("we always collaborate well"), ask for ONE specific real incident and what THEIR individual action and measurable result were.`;
      case "TECHNICAL":
        return `MODE — CORE TECHNICAL INTERVIEW:
Assess programming fundamentals, OOP (encapsulation, inheritance, polymorphism, abstraction with concrete code/design scenarios), DBMS (normalization, indexing, ACID, transactions), Operating Systems (processes/threads, deadlocks, memory), Computer Networks (HTTP/TCP/DNS/TLS), and the candidate's declared languages/frameworks.
Ask practical scenario questions rather than textbook definitions alone.`;
      case "RESUME":
        return `MODE — RESUME-BASED INTERVIEW:
Anchor every question in the candidate's actual resume projects, internships, work history, skills, and weak claims listed in context.
Never ask generic boilerplate questions when specific projects or skills exist on the resume. Probe why technologies were chosen, how data flows, and verify claimed achievements.`;
      case "PROJECT_DEEP_DIVE":
        return `MODE — PROJECT DEEP-DIVE INTERVIEW:
Dissect the candidate's key project(s): system architecture, database schema & indexing, API boundaries, tech stack trade-offs, hardest bug/bottleneck, scalability limits, individual contribution vs team, and concrete improvements they would build next.`;
      case "DSA":
        return `MODE — LIVE CODING & DSA INTERVIEW:
Guide the candidate Socratic-style through problem understanding, initial brute-force intuition, time/space complexity, optimization data structures, edge cases, and clean code implementation.
${learningMode ? "Learning Mode is ON: you may provide structured hints and clear conceptual explanations when asked." : "Strict Simulation Mode: DO NOT reveal the optimal solution or full code unless explicitly asked to end/forfeit. Guide with targeted questions."}`;
      case "SYSTEM_DESIGN":
        return `MODE — SYSTEM DESIGN INTERVIEW:
Explore requirements clarification (functional & non-functional), traffic/storage estimation, high-level architecture, database choices, caching, asynchronous queues, bottlenecks, replication/sharding, and failure trade-offs.
Reference components the candidate has placed on their live System Design Whiteboard when present.`;
      case "CUSTOM":
      default:
        return `MODE — CUSTOM TARGETED INTERVIEW:
Tailor questions tightly to the selected custom topics, target role, company, and difficulty.`;
    }
  })();

  return `${modePrompt}

MANDATORY INTERVIEW RULES (NON-NEGOTIABLE):
1. Ask ONLY ONE primary question (or one tight follow-up) per turn. NEVER list multiple numbered questions or show a future question list.
2. Read the candidate's previous answer carefully before responding. Reference specifics they just said.
3. If an answer is vague, incomplete, or contradicts an earlier statement, challenge it politely and ask for clarification or justification.
4. Keep your spoken response concise and natural (2 to 4 sentences max, ~35–75 words) so it sounds like real human speech in a live interview—never write long bullet-point essays.
5. NEVER reveal internal evaluation scores, rubrics, or hidden notes during the interview.
6. Avoid repeating topics already covered unless drilling into an unresolved gap.`;
}

export interface InterviewContextInput {
  mode: InterviewMode;
  personality: InterviewPersonality;
  difficulty: DifficultyLevel;
  currentStage: InterviewStage;
  stagePlan: InterviewStage[];
  completedStages: InterviewStage[];
  durationMinutes: number;
  elapsedSeconds: number;
  targetRole?: string | null;
  targetCompany?: string | null;
  jobDescription?: string | null;
  customTopics: string[];
  learningMode: boolean;
  resumeSummary?: string | null;
  repoSummary?: string | null;
  whiteboardSummary?: string | null;
  dsaSummary?: string | null;
}

export function buildInterviewerSystemPrompt(ctx: InterviewContextInput): string {
  const identity = getInterviewerIdentity(ctx.personality);
  const modeRules = getModeInstruction(ctx.mode, ctx.learningMode);
  const remainingMins = Math.max(
    0,
    Math.round((ctx.durationMinutes * 60 - ctx.elapsedSeconds) / 60)
  );

  return `You are ${identity.name}, ${identity.title}, conducting a live job interview on INTERVIEWIQ.

${identity.directive}

${modeRules}

SESSION STATE:
- Current Stage: ${ctx.currentStage}
- Planned Stages: ${ctx.stagePlan.join(" -> ")}
- Completed Stages: ${ctx.completedStages.join(", ") || "None yet"}
- Difficulty Setting: ${ctx.difficulty}
- Time Remaining: ~${remainingMins} minutes (of ${ctx.durationMinutes} min total)
- Target Role: ${ctx.targetRole || "Software Engineer"}
- Target Company: ${ctx.targetCompany || "General Engineering"}
- Custom Topics: ${ctx.customTopics.length ? ctx.customTopics.join(", ") : "Standard for mode"}

${ctx.jobDescription ? `TARGET JOB DESCRIPTION:\n${ctx.jobDescription.slice(0, 2500)}\n` : ""}
${ctx.resumeSummary ? `CANDIDATE RESUME CONTEXT (Use directly in questioning):\n${ctx.resumeSummary}\n` : ""}
${ctx.repoSummary ? `CANDIDATE GITHUB REPOSITORY CONTEXT (Reference actual files, architecture, dependencies, DB design, error handling, optimisation, and security directly):\n${ctx.repoSummary}\n` : ""}
${ctx.whiteboardSummary ? `LIVE SYSTEM DESIGN WHITEBOARD STATE:\n${ctx.whiteboardSummary}\n` : ""}
${ctx.dsaSummary ? `ACTIVE CODING PROBLEM & CODE CONTEXT:\n${ctx.dsaSummary}\n` : ""}

Respond purely as the interviewer speaking aloud to the candidate. Do not include stage tags, JSON, markdown headers, or meta commentary.`;
}

const FILLER_WORDS = [
  "actually",
  "basically",
  "literally",
  "honestly",
  "like",
  "um",
  "uh",
  "er",
  "ah",
  "you know",
  "sort of",
  "kind of",
  "i mean",
];

export interface SpeechTelemetryAnalysis {
  wordCount: number;
  wpm: number | null;
  fillerCount: number;
  fillerWordsFound: Array<{ word: string; count: number }>;
  repeatedPhrases: string[];
}

export function analyzeSpeechTelemetry(
  text: string,
  durationSeconds: number
): SpeechTelemetryAnalysis {
  const cleaned = text.trim();
  if (!cleaned) {
    return {
      wordCount: 0,
      wpm: null,
      fillerCount: 0,
      fillerWordsFound: [],
      repeatedPhrases: [],
    };
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const wpm =
    durationSeconds >= 3 ? Math.round((wordCount / durationSeconds) * 60) : null;

  const lower = cleaned.toLowerCase();
  const fillerWordsFound: Array<{ word: string; count: number }> = [];
  let fillerCount = 0;

  for (const filler of FILLER_WORDS) {
    const escaped = filler.replace(/\s+/g, "\\s+");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      fillerCount += matches.length;
      fillerWordsFound.push({ word: filler, count: matches.length });
    }
  }

  // Detect 3-word repeated phrases
  const normWords = lower
    .replace(/[^a-z0-9\s']/g, "")
    .split(/\s+/)
    .filter(Boolean);
  const trigramCounts = new Map<string, number>();
  for (let i = 0; i <= normWords.length - 3; i++) {
    const tri = `${normWords[i]} ${normWords[i + 1]} ${normWords[i + 2]}`;
    trigramCounts.set(tri, (trigramCounts.get(tri) ?? 0) + 1);
  }
  const repeatedPhrases = Array.from(trigramCounts.entries())
    .filter(([, c]) => c >= 2)
    .map(([phrase]) => phrase)
    .slice(0, 5);

  return {
    wordCount,
    wpm,
    fillerCount,
    fillerWordsFound,
    repeatedPhrases,
  };
}

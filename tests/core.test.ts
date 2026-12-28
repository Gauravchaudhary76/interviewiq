import { describe, it, expect } from "vitest";
import { encryptSecret, decryptSecret, maskApiKey } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rate-limit";
import { validateResumeFile } from "@/lib/resume/parser";
import { extractBasicResumeStructure } from "@/lib/resume/analyzer";
import { analyzeSpeechTelemetry, buildStagePlan } from "@/lib/interviewer/prompts";
import { DSA_TOPICS, SEED_PROBLEMS } from "@/lib/dsa/problems-data";
import { checkCodeSafety, executeDsaCode } from "@/lib/sandbox/executor";
import { ensureDbReady, normalizePostgresPoolUrl } from "@/lib/db";
import { parseGitHubRepoUrl } from "@/lib/github/client";
import { extractBasicRepoMetadata } from "@/lib/github/analyzer";
import { computeLongTermWeaknessMetrics } from "@/lib/coach/engine";
import {
  VOICE_CATALOG,
  defaultGeminiVoiceForPersonality,
  pcmToWavBuffer,
  pickBestBrowserVoice,
} from "@/lib/voice/voices";
import { INTERVIEWER_IDENTITIES } from "@/lib/voice/use-voice-interview";

describe("Security & Crypto", () => {
  it("encrypts and decrypts API keys with AES-256-GCM", () => {
    const raw = "AIzaSyExampleKey1234567890";
    const enc = encryptSecret(raw);
    expect(enc).not.toContain(raw);
    expect(decryptSecret(enc)).toBe(raw);
    expect(maskApiKey(raw)).toBe("AIza••••7890");
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10000).allowed).toBe(false);
  });
});

describe("Resume Parser & Extractor", () => {
  it("validates PDF/DOCX magic bytes and rejects spoofed files", () => {
    const fakePdf = Buffer.from("not a pdf", "utf8");
    const bad = validateResumeFile("resume.pdf", "application/pdf", fakePdf);
    expect(bad.valid).toBe(false);

    const realPdfHeader = Buffer.from("%PDF-1.7\n1 0 obj", "utf8");
    const ok = validateResumeFile("resume.pdf", "application/pdf", realPdfHeader);
    expect(ok.valid).toBe(true);
  });

  it("extracts basic email, links, and languages deterministically", () => {
    const text = `Aarav Sharma
aarav@example.com
https://github.com/aarav
Skills: Java, Python, React, PostgreSQL`;
    const parsed = extractBasicResumeStructure(text);
    expect(parsed.personalInfo.email).toBe("aarav@example.com");
    expect(parsed.programmingLangs).toContain("Java");
    expect(parsed.programmingLangs).toContain("Python");
    expect(parsed.toolsAndTech).toContain("PostgreSQL");
  });
});

describe("AI Interviewer State & Telemetry", () => {
  it("builds tailored stage plans by mode and duration", () => {
    const hr = buildStagePlan("HR", 25);
    expect(hr).toContain("CANDIDATE_QUESTIONS");
    const dsa = buildStagePlan("DSA", 25);
    expect(dsa).toContain("PROBLEM_SOLVING");
  });

  it("analyzes WPM, filler words, and repeated phrases", () => {
    const sample =
      "Basically I actually used a HashMap and I actually think it works well because in my project I used a HashMap";
    const stats = analyzeSpeechTelemetry(sample, 10);
    expect(stats.fillerCount).toBeGreaterThanOrEqual(3);
    expect(stats.wpm).toBeGreaterThan(80);
  });
});

describe("DSA Library & Isolated Sandbox", () => {
  it("covers all 18 required DSA topics", () => {
    const covered = new Set(SEED_PROBLEMS.map((p) => p.topic));
    for (const topic of DSA_TOPICS) {
      expect(covered.has(topic)).toBe(true);
    }
  });

  it("blocks dangerous system imports in candidate code", () => {
    const issue = checkCodeSafety(`import os\nos.system("whoami")`);
    expect(issue).not.toBeNull();
  });

  it("executes valid Python and JavaScript Two Sum solutions in isolated worker", async () => {
    const twoSum = SEED_PROBLEMS.find((p) => p.slug === "two-sum")!;
    const pyRes = await executeDsaCode({
      language: "python",
      userCode: `def twoSum(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        if target - x in seen:\n            return [seen[target - x], i]\n        seen[x] = i\n`,
      problem: twoSum,
      includeHidden: true,
    });
    expect(pyRes.status).toBe("PASSED");
    expect(pyRes.passedCount).toBe(twoSum.testCases.length);

    const jsRes = await executeDsaCode({
      language: "javascript",
      userCode: `function twoSum(nums, target) {\n  const m = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    if (m.has(target - nums[i])) return [m.get(target - nums[i]), i];\n    m.set(nums[i], i);\n  }\n  return [];\n}\n`,
      problem: twoSum,
      includeHidden: true,
    });
    expect(jsRes.status).toBe("PASSED");
  }, 15000);
});

describe("PostgreSQL / PGlite Database Readiness", () => {
  it("initializes schema and seeds DSA problem library", async () => {
    const db = await ensureDbReady();
    const count = await db.codingProblem.count();
    expect(count).toBeGreaterThanOrEqual(SEED_PROBLEMS.length);
  }, 15000);
});

describe("GitHub Repository Integration", () => {
  it("parses valid GitHub URLs/slugs and rejects non-GitHub hosts", () => {
    expect(parseGitHubRepoUrl("https://github.com/Gauravchaudhary76/interviewiq")).toEqual({
      owner: "Gauravchaudhary76",
      repo: "interviewiq",
      fullName: "Gauravchaudhary76/interviewiq",
    });
    expect(parseGitHubRepoUrl("vercel/next.js")).toEqual({
      owner: "vercel",
      repo: "next.js",
      fullName: "vercel/next.js",
    });
    expect(parseGitHubRepoUrl("https://evil.example.com/owner/repo")).toBeNull();
  });

  it("extracts frameworks, dependencies, and databases from package.json snapshot", () => {
    const meta = extractBasicRepoMetadata({
      meta: {
        id: 1,
        name: "demo-app",
        fullName: "dev/demo-app",
        owner: "dev",
        htmlUrl: "https://github.com/dev/demo-app",
        description: "Fullstack app",
        defaultBranch: "main",
        isPrivate: false,
        primaryLanguage: "TypeScript",
        starsCount: 5,
        updatedAt: new Date().toISOString(),
      },
      languages: { TypeScript: 12000 },
      treePaths: ["package.json", "src/index.ts", "prisma/schema.prisma"],
      files: [
        {
          path: "package.json",
          content: JSON.stringify({
            dependencies: { react: "^19.0.0", express: "^4.18.0", pg: "^8.0.0" },
          }),
        },
      ],
    });
    expect(meta.programmingLanguages).toContain("TypeScript");
    expect(meta.frameworksAndTech).toContain("react");
    expect(meta.databaseTech).toContain("pg");
  });
});

describe("AI Personal Coach Long-Term Memory", () => {
  it("computes recurring mistakes and improving topics across completed sessions", async () => {
    const db = await ensureDbReady();
    const user = await db.user.create({
      data: {
        email: `coach_test_${Date.now()}@interviewiq.local`,
        name: "Coach Test User",
        passwordHash: "hashed",
      },
    });
    const cfg = await db.interviewConfiguration.create({
      data: {
        userId: user.id,
        title: "Coach Test Config",
        mode: "TECHNICAL",
        personality: "PROFESSIONAL",
        difficulty: "MEDIUM",
      },
    });

    const s1 = await db.interviewSession.create({
      data: {
        userId: user.id,
        configId: cfg.id,
        title: "Session 1",
        mode: "TECHNICAL",
        personality: "PROFESSIONAL",
        difficulty: "MEDIUM",
        status: "COMPLETED",
        report: {
          create: {
            overallScore: 60,
            readinessScore: 60,
            technicalScore: 58,
            problemSolvingScore: 62,
            communicationScore: 64,
            answerAccuracyScore: 58,
            interviewerReview: "Early baseline",
            weakTopics: ["Arrays", "Time Complexity"],
          },
        },
        evaluations: {
          create: {
            questionTopic: "Time Complexity",
            technicalAccuracy: 45,
            clarityScore: 60,
            depthScore: 50,
            verdict: "INCORRECT",
            internalNote: "Missed O(n log n) bound",
            evidenceQuote: "I think sorting is O(n)",
          },
        },
      },
    });

    const s2 = await db.interviewSession.create({
      data: {
        userId: user.id,
        configId: cfg.id,
        title: "Session 2",
        mode: "TECHNICAL",
        personality: "PROFESSIONAL",
        difficulty: "MEDIUM",
        status: "COMPLETED",
        report: {
          create: {
            overallScore: 78,
            readinessScore: 78,
            technicalScore: 80,
            problemSolvingScore: 76,
            communicationScore: 77,
            answerAccuracyScore: 80,
            interviewerReview: "Arrays improved, complexity still weak",
            weakTopics: ["Time Complexity"],
          },
        },
        evaluations: {
          create: {
            questionTopic: "Time Complexity",
            technicalAccuracy: 55,
            clarityScore: 75,
            depthScore: 60,
            verdict: "PARTIAL",
            internalNote: "Unsure on space trade-off",
            evidenceQuote: "Maybe constant space",
          },
        },
      },
    });

    const metrics = await computeLongTermWeaknessMetrics(user.id);
    expect(s1.id).toBeTruthy();
    expect(s2.id).toBeTruthy();
    expect(metrics.completedInterviewsCount).toBe(2);
    expect(metrics.scoreDelta).toBe(18);
    expect(metrics.recurringMistakes[0].topic).toBe("Time Complexity");
    expect(metrics.recurringMistakes[0].count).toBe(2);
    expect(metrics.improvingTopics).toContain("Arrays");

    await db.user.delete({ where: { id: user.id } });
  }, 15000);
});

describe("Voice Model Catalog & WAV Packaging", () => {
  it("provides Gemini, OpenAI, ElevenLabs, and browser voice options", () => {
    expect(VOICE_CATALOG.some((v) => v.id === "auto")).toBe(true);
    expect(VOICE_CATALOG.some((v) => v.id === "gemini:Kore")).toBe(true);
    expect(VOICE_CATALOG.some((v) => v.id === "gemini-pro:Fenrir")).toBe(true);
    expect(VOICE_CATALOG.some((v) => v.id === "openai:nova")).toBe(true);
    expect(defaultGeminiVoiceForPersonality("FRIENDLY")).toBe("Puck");
    expect(defaultGeminiVoiceForPersonality("PROFESSIONAL")).toBe("Kore");
    expect(defaultGeminiVoiceForPersonality("STRICT")).toBe("Charon");
    expect(INTERVIEWER_IDENTITIES.PROFESSIONAL.name).toBe("Elena Vance");
    expect(INTERVIEWER_IDENTITIES.STRICT.name).toBe("Vikram Khanna");
    const bestFriendly = pickBestBrowserVoice("FRIENDLY", [
      { name: "Microsoft David - English (United States)", lang: "en-US" },
      { name: "Microsoft Aria Online (Natural) - English (United States)", lang: "en-US" },
    ]);
    expect(bestFriendly?.name).toContain("Aria Online");
  });

  it("wraps raw 24kHz PCM audio with a valid RIFF/WAVE header", () => {
    const pcm = Buffer.alloc(1600, 1);
    const wav = pcmToWavBuffer(pcm, 24000, 1, 16);
    expect(wav.length).toBe(44 + pcm.length);
    expect(wav.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(wav.subarray(8, 12).toString("ascii")).toBe("WAVE");
    expect(wav.readUInt32LE(24)).toBe(24000);
    expect(wav.readUInt32LE(40)).toBe(pcm.length);
  });
});

describe("Database Pooler Normalization", () => {
  it("switches Supabase Session Pooler (5432) to Transaction Pooler (6543)", () => {
    const sessionUrl =
      "postgresql://user.ref:pass@aws-0-ap-south-1.pooler.supabase.com:5432/postgres";
    const normalized = normalizePostgresPoolUrl(sessionUrl);
    expect(normalized).toContain(":6543/postgres");

    const localUrl = "postgresql://postgres:pass@localhost:5432/interviewiq";
    expect(normalizePostgresPoolUrl(localUrl)).toBe(localUrl);
  });
});

describe("DSA Sandbox Piston Fallback", () => {
  it("falls back seamlessly to isolated worker/Codapi when Piston returns 401", async () => {
    const prevProvider = process.env.CODE_EXECUTION_PROVIDER;
    const prevPiston = process.env.PISTON_API_URL;
    const origFetch = globalThis.fetch;

    process.env.CODE_EXECUTION_PROVIDER = "piston";
    process.env.PISTON_API_URL = "https://emkc.org/api/v2/piston";
    globalThis.fetch = (async () =>
      new Response("Unauthorized", { status: 401 })) as unknown as typeof fetch;

    try {
      const twoSum = SEED_PROBLEMS.find((p) => p.slug === "two-sum")!;
      const jsRes = await executeDsaCode({
        language: "javascript",
        userCode: `function twoSum(nums, target) {\n  const m = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    if (m.has(target - nums[i])) return [m.get(target - nums[i]), i];\n    m.set(nums[i], i);\n  }\n  return [];\n}\n`,
        problem: twoSum,
        includeHidden: false,
      });
      expect(jsRes.status).toBe("PASSED");
      expect(jsRes.providerUsed).toBe("isolated-worker");
    } finally {
      globalThis.fetch = origFetch;
      if (prevProvider === undefined) delete process.env.CODE_EXECUTION_PROVIDER;
      else process.env.CODE_EXECUTION_PROVIDER = prevProvider;
      if (prevPiston === undefined) delete process.env.PISTON_API_URL;
      else process.env.PISTON_API_URL = prevPiston;
    }
  });
});

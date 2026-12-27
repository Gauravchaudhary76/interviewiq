import { z } from "zod";
import { AiConfigurationError, generateStructuredAi } from "@/lib/ai/provider";

export const resumeAnalysisSchema = z.object({
  personalInfo: z.object({
    name: z.string().default(""),
    email: z.string().default(""),
    phone: z.string().default(""),
    location: z.string().default(""),
    summary: z.string().default(""),
    links: z.array(z.string()).default([]),
  }),
  education: z
    .array(
      z.object({
        institution: z.string(),
        degree: z.string(),
        field: z.string().default(""),
        period: z.string().default(""),
        score: z.string().default(""),
      })
    )
    .default([]),
  technicalSkills: z.array(z.string()).default([]),
  programmingLangs: z.array(z.string()).default([]),
  projects: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
        techStack: z.array(z.string()).default([]),
        concepts: z.array(z.string()).default([]),
        role: z.string().default(""),
        questions: z.array(z.string()).default([]),
      })
    )
    .default([]),
  internships: z
    .array(
      z.object({
        company: z.string(),
        role: z.string(),
        period: z.string().default(""),
        highlights: z.array(z.string()).default([]),
      })
    )
    .default([]),
  workExperience: z
    .array(
      z.object({
        company: z.string(),
        role: z.string(),
        period: z.string().default(""),
        highlights: z.array(z.string()).default([]),
      })
    )
    .default([]),
  certifications: z.array(z.string()).default([]),
  achievements: z.array(z.string()).default([]),
  toolsAndTech: z.array(z.string()).default([]),
  weakClaims: z
    .array(
      z.object({
        claim: z.string(),
        issue: z.string(),
        suggestedFollowUp: z.string(),
      })
    )
    .default([]),
  generatedQuestions: z
    .array(
      z.object({
        topic: z.string(),
        sourceItem: z.string(),
        question: z.string(),
        difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
        followUpPrompt: z.string(),
      })
    )
    .default([]),
  summaryFeedback: z.string().default(""),
  atsReadinessScore: z.number().int().min(0).max(100).default(0),
});

export type ResumeAnalysisPayload = z.infer<typeof resumeAnalysisSchema>;

const KNOWN_LANGUAGES = [
  "Java",
  "Python",
  "C++",
  "C",
  "JavaScript",
  "TypeScript",
  "Go",
  "Rust",
  "SQL",
  "Kotlin",
  "Swift",
];

const KNOWN_TOOLS = [
  "React",
  "Next.js",
  "Node.js",
  "Express",
  "Spring Boot",
  "Django",
  "Flask",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "Docker",
  "Kubernetes",
  "AWS",
  "Git",
  "Linux",
  "Prisma",
  "Tailwind CSS",
];

export function extractBasicResumeStructure(rawText: string): ResumeAnalysisPayload {
  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
  const urlMatches = rawText.match(/https?:\/\/[^\s)]+|github\.com\/[^\s)]+|linkedin\.com\/in\/[^\s)]+/gi) ?? [];
  const firstLine =
    rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length > 2 && l.length < 60 && !l.includes("@")) ?? "";

  const lower = rawText.toLowerCase();
  const programmingLangs = KNOWN_LANGUAGES.filter((lang) =>
    new RegExp(`\\b${lang.replace(/[.+]/g, "\\$&")}\\b`, "i").test(lower)
  );
  const toolsAndTech = KNOWN_TOOLS.filter((tool) =>
    new RegExp(`\\b${tool.replace(/[.+]/g, "\\$&")}\\b`, "i").test(lower)
  );

  return {
    personalInfo: {
      name: firstLine,
      email: emailMatch?.[0] ?? "",
      phone: phoneMatch?.[0] ?? "",
      location: "",
      summary: "",
      links: Array.from(new Set(urlMatches)).slice(0, 6),
    },
    education: [],
    technicalSkills: Array.from(new Set([...programmingLangs, ...toolsAndTech])),
    programmingLangs,
    projects: [],
    internships: [],
    workExperience: [],
    certifications: [],
    achievements: [],
    toolsAndTech,
    weakClaims: [],
    generatedQuestions: [],
    summaryFeedback:
      "Basic text extraction completed. Configure an AI provider key in Settings → API Configuration to run deep resume intelligence, weak-claim detection, and project-specific interview question generation.",
    atsReadinessScore: 0,
  };
}

export async function analyzeResumeDocument(params: {
  userId: string;
  rawText: string;
  targetCompany?: string | null;
  jobDescription?: string | null;
}): Promise<{
  analysis: ResumeAnalysisPayload;
  analyzedWithAI: boolean;
  provider?: string;
  warning?: string;
}> {
  const system = `You are a Principal Technical Recruiter and Engineering Interviewer analyzing a candidate's resume.
Extract every factual detail accurately from the resume text without inventing experience or projects that are not present.
For EVERY project and core technical skill in the resume, generate deep, concrete, engineering-focused interview questions (never generic filler questions).
Identify weak, vague, or unquantified resume claims (e.g., "improved performance" without metrics, buzzword-heavy bullets without architecture detail) and write probing follow-up questions an interviewer would ask to test real ownership.
If a target company or job description is provided, tailor questions and gap feedback specifically to that role.`;

  const prompt = `RESUME TEXT:
"""
${params.rawText.slice(0, 24000)}
"""

TARGET COMPANY: ${params.targetCompany?.trim() || "Not specified"}
JOB DESCRIPTION:
"""
${params.jobDescription?.trim() || "Not specified"}
"""

Extract all structured sections, identify weak or vague claims, and generate specific interview questions grounded strictly in the projects, internships, work experience, and skills found in this resume.`;

  try {
    const result = await generateStructuredAi({
      userId: params.userId,
      system,
      prompt,
      schema: resumeAnalysisSchema,
      temperature: 0.2,
    });
    return {
      analysis: result.data,
      analyzedWithAI: true,
      provider: result.provider,
    };
  } catch (err) {
    if (err instanceof AiConfigurationError) {
      return {
        analysis: extractBasicResumeStructure(params.rawText),
        analyzedWithAI: false,
        warning: err.message,
      };
    }
    throw err;
  }
}

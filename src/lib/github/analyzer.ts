import { z } from "zod";
import { AiConfigurationError, generateStructuredAi } from "@/lib/ai/provider";
import type { RepoSnapshot } from "./client";

export const repoAnalysisSchema = z.object({
  programmingLanguages: z.array(z.string()).default([]),
  frameworksAndTech: z.array(z.string()).default([]),
  architectureSummary: z.string().default(""),
  folderStructure: z
    .array(
      z.object({
        path: z.string(),
        role: z.string(),
      })
    )
    .default([]),
  importantSourceFiles: z
    .array(
      z.object({
        filePath: z.string(),
        responsibility: z.string(),
      })
    )
    .default([]),
  dependencies: z.array(z.string()).default([]),
  databaseTech: z.array(z.string()).default([]),
  implementationPatterns: z.array(z.string()).default([]),
  projectComplexity: z.object({
    level: z.enum(["LOW", "MEDIUM", "HIGH"]),
    justification: z.string(),
  }),
  howItWorks: z.string(),
  generatedQuestions: z
    .array(
      z.object({
        category: z.enum([
          "ARCHITECTURE",
          "TECH_SELECTION",
          "IMPLEMENTATION",
          "DATABASE",
          "ERROR_HANDLING",
          "OPTIMISATION",
          "SECURITY",
          "CHALLENGES",
        ]),
        question: z.string(),
        referencedFiles: z.array(z.string()).default([]),
        followUpPrompt: z.string(),
      })
    )
    .default([]),
});

export type RepoAnalysisPayload = z.infer<typeof repoAnalysisSchema>;

export function extractBasicRepoMetadata(snapshot: RepoSnapshot): RepoAnalysisPayload {
  const pkgFile = snapshot.files.find((f) => f.path.toLowerCase() === "package.json");
  let deps: string[] = [];
  if (pkgFile) {
    try {
      const parsed = JSON.parse(pkgFile.content) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      deps = [
        ...Object.keys(parsed.dependencies ?? {}),
        ...Object.keys(parsed.devDependencies ?? {}),
      ].slice(0, 20);
    } catch {
      // ignore invalid json
    }
  }

  const topDirs = Array.from(
    new Set(snapshot.treePaths.map((p) => p.split("/")[0]).filter(Boolean))
  ).slice(0, 10);

  return {
    programmingLanguages: Object.keys(snapshot.languages),
    frameworksAndTech: deps.filter((d) =>
      /next|react|express|prisma|django|flask|spring|vue|angular|tailwind/i.test(d)
    ),
    architectureSummary:
      snapshot.meta.description ||
      "Basic repository metadata extracted. Configure an AI provider key to generate deep architectural analysis and repository-specific interview questions.",
    folderStructure: topDirs.map((d) => ({ path: d, role: "Top-level directory/file" })),
    importantSourceFiles: snapshot.files.map((f) => ({
      filePath: f.path,
      responsibility: "Source file inspected from repository",
    })),
    dependencies: deps,
    databaseTech: deps.filter((d) => /prisma|pg|mysql|mongo|redis|mongoose|drizzle/i.test(d)),
    implementationPatterns: [],
    projectComplexity: {
      level: snapshot.treePaths.length > 40 ? "HIGH" : snapshot.treePaths.length > 12 ? "MEDIUM" : "LOW",
      justification: `Contains ${snapshot.treePaths.length} tracked source files across ${Object.keys(snapshot.languages).length} language(s).`,
    },
    howItWorks:
      "AI summary pending — configure an AI provider key in Settings → API Configuration and click Re-Analyze Repository.",
    generatedQuestions: [],
  };
}

export async function analyzeGitHubRepository(params: {
  userId: string;
  snapshot: RepoSnapshot;
}): Promise<{
  analysis: RepoAnalysisPayload;
  analyzedWithAI: boolean;
  warning?: string;
}> {
  const { snapshot } = params;

  const filesDigest = snapshot.files
    .map((f) => `--- FILE: ${f.path} ---\n${f.content}`)
    .join("\n\n")
    .slice(0, 24000);

  const system = `You are a Principal Software Engineer inspecting a candidate's GitHub repository before conducting a technical deep-dive interview.
Analyze ONLY what actually exists in the repository metadata, file tree, dependencies, and source excerpts provided. Do not hallucinate technologies or files not present.
Generate deeply specific interview questions grounded in the actual codebase across:
ARCHITECTURE, TECH_SELECTION, IMPLEMENTATION, DATABASE, ERROR_HANDLING, OPTIMISATION, SECURITY, and CHALLENGES.
Each question MUST cite exact file paths from the repository in referencedFiles.`;

  const prompt = `REPOSITORY: ${snapshot.meta.fullName}
DESCRIPTION: ${snapshot.meta.description || "None"}
LANGUAGES (bytes): ${JSON.stringify(snapshot.languages)}
FILE TREE (${snapshot.treePaths.length} files):
${snapshot.treePaths.slice(0, 120).join("\n")}

SOURCE & MANIFEST EXCERPTS:
${filesDigest}`;

  try {
    const res = await generateStructuredAi({
      userId: params.userId,
      system,
      prompt,
      schema: repoAnalysisSchema,
      temperature: 0.2,
    });
    return {
      analysis: res.data,
      analyzedWithAI: true,
    };
  } catch (err) {
    if (err instanceof AiConfigurationError) {
      return {
        analysis: extractBasicRepoMetadata(snapshot),
        analyzedWithAI: false,
        warning: err.message,
      };
    }
    throw err;
  }
}

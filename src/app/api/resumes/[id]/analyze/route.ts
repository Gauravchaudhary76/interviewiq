import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { analyzeResumeDocument } from "@/lib/resume/analyzer";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const rl = checkRateLimit(`resume:analyze:${auth.user.userId}`, 25, 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const { id } = await context.params;
  const db = await ensureDbReady();
  const resume = await db.resume.findFirst({
    where: { id, userId: auth.user.userId },
  });

  if (!resume) {
    return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const targetCompany =
    typeof body.targetCompany === "string"
      ? body.targetCompany.trim() || null
      : resume.targetCompany;
  const jobDescription =
    typeof body.jobDescription === "string"
      ? body.jobDescription.trim() || null
      : resume.jobDescription;

  const result = await analyzeResumeDocument({
    userId: auth.user.userId,
    rawText: resume.rawText,
    targetCompany,
    jobDescription,
  });

  const updated = await db.resume.update({
    where: { id },
    data: {
      targetCompany,
      jobDescription,
      analysis: {
        upsert: {
          create: {
            personalInfo: result.analysis.personalInfo,
            education: result.analysis.education,
            technicalSkills: result.analysis.technicalSkills,
            programmingLangs: result.analysis.programmingLangs,
            projects: result.analysis.projects,
            internships: result.analysis.internships,
            workExperience: result.analysis.workExperience,
            certifications: result.analysis.certifications,
            achievements: result.analysis.achievements,
            toolsAndTech: result.analysis.toolsAndTech,
            weakClaims: result.analysis.weakClaims,
            generatedQuestions: result.analysis.generatedQuestions,
            summaryFeedback: result.analysis.summaryFeedback,
            atsReadinessScore: result.analysis.atsReadinessScore,
            analyzedWithAI: result.analyzedWithAI,
          },
          update: {
            personalInfo: result.analysis.personalInfo,
            education: result.analysis.education,
            technicalSkills: result.analysis.technicalSkills,
            programmingLangs: result.analysis.programmingLangs,
            projects: result.analysis.projects,
            internships: result.analysis.internships,
            workExperience: result.analysis.workExperience,
            certifications: result.analysis.certifications,
            achievements: result.analysis.achievements,
            toolsAndTech: result.analysis.toolsAndTech,
            weakClaims: result.analysis.weakClaims,
            generatedQuestions: result.analysis.generatedQuestions,
            summaryFeedback: result.analysis.summaryFeedback,
            atsReadinessScore: result.analysis.atsReadinessScore,
            analyzedWithAI: result.analyzedWithAI,
          },
        },
      },
    },
    include: { analysis: true },
  });

  return NextResponse.json({
    resume: updated,
    analyzedWithAI: result.analyzedWithAI,
    warning: result.warning ?? null,
  });
}

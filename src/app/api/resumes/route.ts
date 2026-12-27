import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  extractResumeRawText,
  saveResumeFile,
  validateResumeFile,
} from "@/lib/resume/parser";
import { analyzeResumeDocument } from "@/lib/resume/analyzer";

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const resumes = await db.resume.findMany({
    where: { userId: auth.user.userId },
    include: { analysis: true },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ resumes });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const rl = checkRateLimit(`resume:upload:${auth.user.userId}`, 15, 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Upload rate limit reached. Please try again shortly." },
      { status: 429 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const targetCompany = (formData.get("targetCompany") as string | null)?.trim() || null;
    const jobDescription = (formData.get("jobDescription") as string | null)?.trim() || null;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a PDF or DOCX resume file." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validation = validateResumeFile(file.name, file.type, buffer);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const rawText = await extractResumeRawText(buffer, validation.fileType);
    if (rawText.length < 30) {
      return NextResponse.json(
        {
          error:
            "Could not extract readable text from this file. If this is a scanned image-only PDF, please upload a text-based PDF or DOCX.",
        },
        { status: 400 }
      );
    }

    const storagePath = saveResumeFile(auth.user.userId, validation.fileType, buffer);
    const analysisResult = await analyzeResumeDocument({
      userId: auth.user.userId,
      rawText,
      targetCompany,
      jobDescription,
    });

    const db = await ensureDbReady();
    await db.resume.updateMany({
      where: { userId: auth.user.userId },
      data: { isPrimary: false },
    });

    const created = await db.resume.create({
      data: {
        userId: auth.user.userId,
        fileName: file.name,
        fileType: validation.fileType,
        fileSize: buffer.length,
        storagePath,
        rawText,
        targetCompany,
        jobDescription,
        isPrimary: true,
        analysis: {
          create: {
            personalInfo: analysisResult.analysis.personalInfo,
            education: analysisResult.analysis.education,
            technicalSkills: analysisResult.analysis.technicalSkills,
            programmingLangs: analysisResult.analysis.programmingLangs,
            projects: analysisResult.analysis.projects,
            internships: analysisResult.analysis.internships,
            workExperience: analysisResult.analysis.workExperience,
            certifications: analysisResult.analysis.certifications,
            achievements: analysisResult.analysis.achievements,
            toolsAndTech: analysisResult.analysis.toolsAndTech,
            weakClaims: analysisResult.analysis.weakClaims,
            generatedQuestions: analysisResult.analysis.generatedQuestions,
            summaryFeedback: analysisResult.analysis.summaryFeedback,
            atsReadinessScore: analysisResult.analysis.atsReadinessScore,
            analyzedWithAI: analysisResult.analyzedWithAI,
          },
        },
      },
      include: { analysis: true },
    });

    return NextResponse.json(
      {
        resume: created,
        analyzedWithAI: analysisResult.analyzedWithAI,
        warning: analysisResult.warning ?? null,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Resume upload error:", err);
    const message = err instanceof Error ? err.message : "Failed to process resume.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

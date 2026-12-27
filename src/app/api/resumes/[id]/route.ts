import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";

const updateResumeSchema = z.object({
  targetCompany: z.string().trim().max(120).optional().nullable(),
  jobDescription: z.string().trim().max(10000).optional().nullable(),
  isPrimary: z.boolean().optional(),
  analysis: z
    .object({
      personalInfo: z.record(z.string(), z.unknown()).optional(),
      education: z.array(z.record(z.string(), z.unknown())).optional(),
      technicalSkills: z.array(z.string()).optional(),
      programmingLangs: z.array(z.string()).optional(),
      projects: z.array(z.record(z.string(), z.unknown())).optional(),
      internships: z.array(z.record(z.string(), z.unknown())).optional(),
      workExperience: z.array(z.record(z.string(), z.unknown())).optional(),
      certifications: z.array(z.string()).optional(),
      achievements: z.array(z.string()).optional(),
      toolsAndTech: z.array(z.string()).optional(),
    })
    .optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await ensureDbReady();
  const resume = await db.resume.findFirst({
    where: { id, userId: auth.user.userId },
    include: { analysis: true },
  });

  if (!resume) {
    return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  }

  return NextResponse.json({ resume });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await ensureDbReady();
  const existing = await db.resume.findFirst({
    where: { id, userId: auth.user.userId },
    include: { analysis: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateResumeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid resume update payload." },
      { status: 400 }
    );
  }

  if (parsed.data.isPrimary) {
    await db.resume.updateMany({
      where: { userId: auth.user.userId },
      data: { isPrimary: false },
    });
  }

  const updated = await db.resume.update({
    where: { id },
    data: {
      targetCompany:
        parsed.data.targetCompany !== undefined
          ? parsed.data.targetCompany
          : existing.targetCompany,
      jobDescription:
        parsed.data.jobDescription !== undefined
          ? parsed.data.jobDescription
          : existing.jobDescription,
      isPrimary: parsed.data.isPrimary ?? existing.isPrimary,
      analysis: parsed.data.analysis
        ? {
            update: {
              personalInfo: (parsed.data.analysis.personalInfo ?? undefined) as object | undefined,
              education: (parsed.data.analysis.education ?? undefined) as object | undefined,
              technicalSkills: parsed.data.analysis.technicalSkills ?? undefined,
              programmingLangs: parsed.data.analysis.programmingLangs ?? undefined,
              projects: (parsed.data.analysis.projects ?? undefined) as object | undefined,
              internships: (parsed.data.analysis.internships ?? undefined) as object | undefined,
              workExperience: (parsed.data.analysis.workExperience ?? undefined) as object | undefined,
              certifications: parsed.data.analysis.certifications ?? undefined,
              achievements: parsed.data.analysis.achievements ?? undefined,
              toolsAndTech: parsed.data.analysis.toolsAndTech ?? undefined,
            },
          }
        : undefined,
    },
    include: { analysis: true },
  });

  return NextResponse.json({ resume: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await ensureDbReady();
  const existing = await db.resume.findFirst({
    where: { id, userId: auth.user.userId },
  });

  if (!existing) {
    return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  }

  const absPath = path.resolve(/*turbopackIgnore: true*/ process.cwd(), existing.storagePath);
  if (fs.existsSync(absPath)) {
    fs.unlinkSync(absPath);
  }

  await db.resume.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

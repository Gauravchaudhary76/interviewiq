import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";

const settingsSchema = z.object({
  theme: z.enum(["dark", "light"]).optional(),
  defaultPersonality: z.enum(["FRIENDLY", "PROFESSIONAL", "STRICT"]).optional(),
  defaultDurationMins: z.number().int().min(10).max(90).optional(),
  voiceEnabled: z.boolean().optional(),
  preferredVoice: z.string().max(120).optional(),
  cameraAnalysisOptIn: z.boolean().optional(),
  recordingOptIn: z.boolean().optional(),
  silenceToleranceMs: z.number().int().min(1000).max(6000).optional(),
  dailyGoalMinutes: z.number().int().min(10).max(240).optional(),
});

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const preferences = await db.userPreference.upsert({
    where: { userId: auth.user.userId },
    update: {},
    create: { userId: auth.user.userId },
  });

  return NextResponse.json({ preferences });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings." },
      { status: 400 }
    );
  }

  const db = await ensureDbReady();
  const preferences = await db.userPreference.upsert({
    where: { userId: auth.user.userId },
    update: parsed.data,
    create: {
      userId: auth.user.userId,
      ...parsed.data,
    },
  });

  return NextResponse.json({ preferences });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const scope = req.nextUrl.searchParams.get("scope");
  const db = await ensureDbReady();

  if (scope === "recordings") {
    const recordings = await db.recordingMetadata.findMany({
      where: { userId: auth.user.userId },
    });
    for (const rec of recordings) {
      const abs = path.resolve(/*turbopackIgnore: true*/ process.cwd(), rec.storagePath);
      if (fs.existsSync(abs)) {
        fs.unlinkSync(abs);
      }
    }
    await db.recordingMetadata.deleteMany({ where: { userId: auth.user.userId } });
    return NextResponse.json({ deleted: "recordings", count: recordings.length });
  }

  if (scope === "history") {
    await db.interviewSession.deleteMany({ where: { userId: auth.user.userId } });
    await db.performanceHistory.deleteMany({ where: { userId: auth.user.userId } });
    await db.coachProfile.deleteMany({ where: { userId: auth.user.userId } });
    return NextResponse.json({ deleted: "history" });
  }

  if (scope === "resumes") {
    const resumes = await db.resume.findMany({
      where: { userId: auth.user.userId },
    });
    for (const r of resumes) {
      const abs = path.resolve(/*turbopackIgnore: true*/ process.cwd(), r.storagePath);
      if (fs.existsSync(abs)) {
        fs.unlinkSync(abs);
      }
    }
    await db.resume.deleteMany({ where: { userId: auth.user.userId } });
    return NextResponse.json({ deleted: "resumes", count: resumes.length });
  }

  return NextResponse.json({ error: "Invalid deletion scope." }, { status: 400 });
}

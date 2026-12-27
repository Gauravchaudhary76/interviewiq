import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";

const patchSessionSchema = z.object({
  status: z.enum(["CONFIGURED", "IN_PROGRESS", "PAUSED", "COMPLETED", "CANCELLED"]).optional(),
  candidateNotes: z.string().max(15000).optional(),
  whiteboardData: z.record(z.string(), z.unknown()).optional(),
  durationSeconds: z.number().int().min(0).max(14400).optional(),
  consentCamera: z.boolean().optional(),
  consentMic: z.boolean().optional(),
  consentRecording: z.boolean().optional(),
  observationEvent: z
    .object({
      timestampSec: z.number().int().min(0),
      source: z.enum(["CAMERA", "SPEECH"]),
      signalType: z.string().max(50),
      value: z.string().max(120),
      numericValue: z.number().optional(),
      note: z.string().max(240).optional(),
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
  const session = await db.interviewSession.findFirst({
    where: { id, userId: auth.user.userId },
    include: {
      config: true,
      resume: { include: { analysis: true } },
      codingProblem: true,
      transcript: { orderBy: { createdAt: "asc" } },
      questions: { orderBy: { orderIndex: "asc" } },
      report: true,
      recording: true,
      observations: { orderBy: { timestampSec: "asc" } },
      codeSubmissions: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });

  if (!session) {
    return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
  }

  return NextResponse.json({ session });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await ensureDbReady();
  const existing = await db.interviewSession.findFirst({
    where: { id, userId: auth.user.userId },
  });

  if (!existing) {
    return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
  }

  const body = await req.json();
  const parsed = patchSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid session update." },
      { status: 400 }
    );
  }

  if (parsed.data.observationEvent) {
    await db.observationEvent.create({
      data: {
        sessionId: id,
        ...parsed.data.observationEvent,
      },
    });
  }

  const updated = await db.interviewSession.update({
    where: { id },
    data: {
      status: parsed.data.status ?? existing.status,
      candidateNotes: parsed.data.candidateNotes ?? existing.candidateNotes,
      whiteboardData:
        parsed.data.whiteboardData !== undefined
          ? (parsed.data.whiteboardData as object)
          : (existing.whiteboardData ?? undefined),
      durationSeconds: parsed.data.durationSeconds ?? existing.durationSeconds,
      consentCamera: parsed.data.consentCamera ?? existing.consentCamera,
      consentMic: parsed.data.consentMic ?? existing.consentMic,
      consentRecording: parsed.data.consentRecording ?? existing.consentRecording,
    },
  });

  return NextResponse.json({ session: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await ensureDbReady();
  const existing = await db.interviewSession.findFirst({
    where: { id, userId: auth.user.userId },
    include: { recording: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
  }

  if (existing.recording) {
    const abs = path.resolve(/*turbopackIgnore: true*/ process.cwd(), existing.recording.storagePath);
    if (fs.existsSync(abs)) {
      fs.unlinkSync(abs);
    }
  }

  await db.interviewSession.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

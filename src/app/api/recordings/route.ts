import fs from "fs";
import path from "path";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { getStorageRoot } from "@/lib/utils";

const MAX_RECORDING_BYTES = 150 * 1024 * 1024; // 150 MB

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const sessionId = formData.get("sessionId") as string | null;
    const consentVerified = formData.get("consentVerified") === "true";
    const durationSeconds = Number(formData.get("durationSeconds") ?? 0);

    if (!consentVerified) {
      return NextResponse.json(
        { error: "Explicit recording consent is required before saving recordings." },
        { status: 403 }
      );
    }

    if (!sessionId || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Session ID and media file are required." },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    const session = await db.interviewSession.findFirst({
      where: { id: sessionId, userId: auth.user.userId },
      select: { id: true },
    });

    if (!session) {
      return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length === 0 || buffer.length > MAX_RECORDING_BYTES) {
      return NextResponse.json(
        { error: "Recording must be between 1 byte and 150 MB." },
        { status: 400 }
      );
    }

    const storageRoot = getStorageRoot();
    const userDir = path.isAbsolute(storageRoot)
      ? path.join(storageRoot, "recordings", auth.user.userId)
      : path.resolve(/*turbopackIgnore: true*/ process.cwd(), storageRoot, "recordings", auth.user.userId);
    fs.mkdirSync(userDir, { recursive: true });
    const fileName = `${crypto.randomUUID()}.webm`;
    const fullPath = path.join(userDir, fileName);
    fs.writeFileSync(fullPath, buffer);
    const relPath = path.isAbsolute(storageRoot) ? fullPath : path.relative(process.cwd(), fullPath);

    const existing = await db.recordingMetadata.findUnique({ where: { sessionId } });
    if (existing) {
      const oldAbs = path.resolve(/*turbopackIgnore: true*/ process.cwd(), existing.storagePath);
      if (fs.existsSync(oldAbs)) fs.unlinkSync(oldAbs);
    }

    const recording = await db.recordingMetadata.upsert({
      where: { sessionId },
      update: {
        fileName,
        mimeType: file.type || "video/webm",
        fileSize: buffer.length,
        durationSeconds: Number.isFinite(durationSeconds) ? Math.max(0, Math.round(durationSeconds)) : 0,
        storagePath: relPath,
        consentVerified: true,
      },
      create: {
        sessionId,
        userId: auth.user.userId,
        fileName,
        mimeType: file.type || "video/webm",
        fileSize: buffer.length,
        durationSeconds: Number.isFinite(durationSeconds) ? Math.max(0, Math.round(durationSeconds)) : 0,
        storagePath: relPath,
        consentVerified: true,
      },
    });

    return NextResponse.json({ recording }, { status: 201 });
  } catch (err) {
    console.error("Recording upload error:", err);
    return NextResponse.json({ error: "Failed to save recording." }, { status: 500 });
  }
}

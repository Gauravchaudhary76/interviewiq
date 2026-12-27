import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await ensureDbReady();
  const rec = await db.recordingMetadata.findFirst({
    where: { id, userId: auth.user.userId },
  });

  if (!rec) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }

  const absPath = path.resolve(/*turbopackIgnore: true*/ process.cwd(), rec.storagePath);
  if (!fs.existsSync(absPath)) {
    return NextResponse.json({ error: "Recording file missing from storage." }, { status: 404 });
  }

  const stat = fs.statSync(absPath);
  const fileSize = stat.size;
  const range = req.headers.get("range");

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunkSize = end - start + 1;
    const stream = fs.createReadStream(absPath, { start, end });
    return new Response(stream as unknown as BodyInit, {
      status: 206,
      headers: {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(chunkSize),
        "Content-Type": rec.mimeType || "video/webm",
      },
    });
  }

  const stream = fs.createReadStream(absPath);
  return new Response(stream as unknown as BodyInit, {
    headers: {
      "Content-Length": String(fileSize),
      "Content-Type": rec.mimeType || "video/webm",
      "Accept-Ranges": "bytes",
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await ensureDbReady();
  const rec = await db.recordingMetadata.findFirst({
    where: { id, userId: auth.user.userId },
  });

  if (!rec) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }

  const absPath = path.resolve(/*turbopackIgnore: true*/ process.cwd(), rec.storagePath);
  if (fs.existsSync(absPath)) {
    fs.unlinkSync(absPath);
  }

  await db.recordingMetadata.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

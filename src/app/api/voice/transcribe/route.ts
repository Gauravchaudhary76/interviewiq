import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/require-user";
import { ensureDbReady } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const row = await db.apiProviderConfig.findUnique({
    where: { userId_provider: { userId: auth.user.userId, provider: "openai" } },
  });

  let openAiKey = process.env.OPENAI_API_KEY?.trim() || null;
  if (row?.isActive) {
    try {
      openAiKey = decryptSecret(row.encryptedKey);
    } catch {
      // ignore
    }
  }

  if (!openAiKey) {
    return NextResponse.json(
      {
        fallback: "browser",
        message: "Server Whisper STT requires an OpenAI API key; browser SpeechRecognition is active.",
      },
      { status: 501 }
    );
  }

  const formData = await req.formData();
  const audio = formData.get("audio");
  if (!(audio instanceof File)) {
    return NextResponse.json({ error: "Audio file is required." }, { status: 400 });
  }

  const upstreamForm = new FormData();
  upstreamForm.append("file", audio, "speech.webm");
  upstreamForm.append("model", "whisper-1");

  const resp = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openAiKey}`,
    },
    body: upstreamForm,
  });

  if (!resp.ok) {
    const errText = await resp.text();
    return NextResponse.json(
      { error: `Transcription service failed: ${errText}` },
      { status: 502 }
    );
  }

  const json = (await resp.json()) as { text?: string };
  return NextResponse.json({ text: json.text ?? "" });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/require-user";
import { ensureDbReady } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";

const ttsSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  personality: z.enum(["FRIENDLY", "PROFESSIONAL", "STRICT"]).default("PROFESSIONAL"),
});

async function getUserProviderKey(userId: string, provider: string): Promise<string | null> {
  const db = await ensureDbReady();
  const row = await db.apiProviderConfig.findUnique({
    where: { userId_provider: { userId, provider } },
  });
  if (!row || !row.isActive) return null;
  try {
    return decryptSecret(row.encryptedKey);
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = ttsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid TTS input." }, { status: 400 });
  }

  const elevenKey =
    (await getUserProviderKey(auth.user.userId, "elevenlabs")) ??
    process.env.ELEVENLABS_API_KEY?.trim() ??
    null;

  if (elevenKey) {
    const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || "21m00Tcm4TlvDq8ikWAM";
    const resp = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: "POST",
      headers: {
        "xi-api-key": elevenKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: parsed.data.text,
        model_id: "eleven_turbo_v2_5",
      }),
    });
    if (resp.ok) {
      const audioBuf = await resp.arrayBuffer();
      return new Response(audioBuf, {
        headers: { "Content-Type": "audio/mpeg" },
      });
    }
  }

  const openAiKey =
    (await getUserProviderKey(auth.user.userId, "openai")) ??
    process.env.OPENAI_API_KEY?.trim() ??
    null;

  if (openAiKey) {
    const voiceMap = {
      FRIENDLY: "nova",
      PROFESSIONAL: "alloy",
      STRICT: "onyx",
    } as const;

    const resp = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "tts-1",
        voice: voiceMap[parsed.data.personality],
        input: parsed.data.text,
      }),
    });
    if (resp.ok) {
      const audioBuf = await resp.arrayBuffer();
      return new Response(audioBuf, {
        headers: { "Content-Type": "audio/mpeg" },
      });
    }
  }

  return NextResponse.json(
    {
      fallback: "browser",
      message: "No server TTS key configured; use browser speechSynthesis.",
    },
    { status: 501 }
  );
}

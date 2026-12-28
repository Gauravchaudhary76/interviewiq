import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/require-user";
import { ensureDbReady } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import {
  defaultGeminiVoiceForPersonality,
  pcmToWavBuffer,
} from "@/lib/voice/voices";

const ttsSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  personality: z.enum(["FRIENDLY", "PROFESSIONAL", "STRICT"]).default("PROFESSIONAL"),
  voiceId: z.string().max(120).optional(),
});

async function getAllUserVoiceKeys(
  userId: string
): Promise<Partial<Record<"gemini" | "openai" | "elevenlabs", string>>> {
  const db = await ensureDbReady();
  const rows = await db.apiProviderConfig.findMany({
    where: {
      userId,
      isActive: true,
      provider: { in: ["gemini", "openai", "elevenlabs"] },
    },
    select: { provider: true, encryptedKey: true },
  });

  const out: Partial<Record<"gemini" | "openai" | "elevenlabs", string>> = {};
  for (const row of rows) {
    try {
      const dec = decryptSecret(row.encryptedKey).trim();
      if (dec) {
        out[row.provider as "gemini" | "openai" | "elevenlabs"] = dec;
      }
    } catch {
      // Ignore malformed encrypted config row
    }
  }
  return out;
}

async function synthesizeGeminiTts(
  apiKey: string,
  model: "gemini-2.5-flash-preview-tts" | "gemini-2.5-pro-preview-tts",
  voiceName: string,
  text: string
): Promise<Response | null> {
  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        contents: [{ parts: [{ text }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      }),
    }
  );
  if (!resp.ok) return null;

  const data = (await resp.json().catch(() => null)) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { data?: string; mimeType?: string };
        }>;
      };
    }>;
  } | null;

  const b64 = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!b64) return null;

  const pcm = Buffer.from(b64, "base64");
  const wav = pcmToWavBuffer(pcm, 24000, 1, 16);
  return new Response(new Uint8Array(wav), {
    headers: {
      "Content-Type": "audio/wav",
      "X-Voice-Provider": model,
      "X-Voice-Name": voiceName,
    },
  });
}

async function synthesizeOpenAiTts(
  apiKey: string,
  voiceName: string,
  text: string
): Promise<Response | null> {
  const resp = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      model: "tts-1",
      input: text,
      voice: voiceName,
    }),
  });
  if (!resp.ok) return null;
  const audioBuf = await resp.arrayBuffer();
  return new Response(audioBuf, {
    headers: {
      "Content-Type": "audio/mpeg",
      "X-Voice-Provider": "openai",
      "X-Voice-Name": voiceName,
    },
  });
}

async function synthesizeElevenLabsTts(
  apiKey: string,
  voiceId: string,
  text: string
): Promise<Response | null> {
  const resp = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      text,
      model_id: "eleven_turbo_v2_5",
    }),
  });
  if (!resp.ok) return null;
  const audioBuf = await resp.arrayBuffer();
  return new Response(audioBuf, {
    headers: {
      "Content-Type": "audio/mpeg",
      "X-Voice-Provider": "elevenlabs",
      "X-Voice-Name": voiceId,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = ttsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid TTS input." }, { status: 400 });
  }

  let effectiveVoiceId = parsed.data.voiceId?.trim() || "";
  if (!effectiveVoiceId) {
    const db = await ensureDbReady();
    const pref = await db.userPreference.findUnique({
      where: { userId: auth.user.userId },
      select: { preferredVoice: true },
    });
    effectiveVoiceId = pref?.preferredVoice || "auto";
  }

  if (effectiveVoiceId.startsWith("browser:")) {
    return NextResponse.json(
      {
        fallback: "browser",
        voiceId: effectiveVoiceId,
        reason: "Browser SpeechSynthesis voice selected.",
      },
      { status: 501 }
    );
  }

  // Single batched DB lookup for user keys (if needed) + env fallbacks
  const userKeys = await getAllUserVoiceKeys(auth.user.userId);
  const geminiKey = userKeys.gemini ?? process.env.GEMINI_API_KEY?.trim() ?? null;
  const openAiKey = userKeys.openai ?? process.env.OPENAI_API_KEY?.trim() ?? null;
  const elevenKey = userKeys.elevenlabs ?? process.env.ELEVENLABS_API_KEY?.trim() ?? null;

  if (effectiveVoiceId.startsWith("gemini-pro:")) {
    const voiceName = effectiveVoiceId.slice("gemini-pro:".length) || "Kore";
    if (geminiKey) {
      const res = await synthesizeGeminiTts(
        geminiKey,
        "gemini-2.5-pro-preview-tts",
        voiceName,
        parsed.data.text
      );
      if (res) return res;
    }
  } else if (effectiveVoiceId.startsWith("gemini:")) {
    const voiceName =
      effectiveVoiceId.slice("gemini:".length) ||
      defaultGeminiVoiceForPersonality(parsed.data.personality);
    if (geminiKey) {
      const res = await synthesizeGeminiTts(
        geminiKey,
        "gemini-2.5-flash-preview-tts",
        voiceName,
        parsed.data.text
      );
      if (res) return res;
    }
  } else if (effectiveVoiceId.startsWith("openai:")) {
    const voiceName = effectiveVoiceId.slice("openai:".length) || "alloy";
    if (openAiKey) {
      const res = await synthesizeOpenAiTts(openAiKey, voiceName, parsed.data.text);
      if (res) return res;
    }
  } else if (effectiveVoiceId.startsWith("elevenlabs:")) {
    const elevenVoiceId =
      effectiveVoiceId.slice("elevenlabs:".length) ||
      process.env.ELEVENLABS_VOICE_ID?.trim() ||
      "21m00Tcm4TlvDq8ikWAM";
    if (elevenKey) {
      const res = await synthesizeElevenLabsTts(elevenKey, elevenVoiceId, parsed.data.text);
      if (res) return res;
    }
  } else {
    // "auto": ONLY use ultra-low-latency streaming server TTS (ElevenLabs / OpenAI ~400ms);
    // otherwise signal immediate browser SpeechSynthesis (<100ms) instead of waiting 4-8s on preview batch TTS.
    if (elevenKey) {
      const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || "21m00Tcm4TlvDq8ikWAM";
      const res = await synthesizeElevenLabsTts(elevenKey, voiceId, parsed.data.text);
      if (res) return res;
    }
    if (openAiKey) {
      const voice =
        parsed.data.personality === "STRICT"
          ? "onyx"
          : parsed.data.personality === "FRIENDLY"
            ? "nova"
            : "alloy";
      const res = await synthesizeOpenAiTts(openAiKey, voice, parsed.data.text);
      if (res) return res;
    }
    return NextResponse.json(
      {
        fallback: "browser",
        reason: "Auto fast mode prefers instant browser neural voice when ElevenLabs/OpenAI is not configured.",
      },
      { status: 501 }
    );
  }

  return NextResponse.json(
    {
      fallback: "browser",
      reason: "Server TTS provider key unavailable or rate-limited for selected voice; using browser SpeechSynthesis.",
    },
    { status: 501 }
  );
}

export interface VoiceOption {
  id: string;
  label: string;
  provider: "auto" | "gemini" | "gemini-pro" | "openai" | "elevenlabs" | "browser";
  voiceName: string;
  tone: string;
  requiresKey?: "gemini" | "openai" | "elevenlabs";
}

export const VOICE_CATALOG: VoiceOption[] = [
  {
    id: "auto",
    label: "Auto (Match Interviewer Personality)",
    provider: "auto",
    voiceName: "auto",
    tone: "Automatically picks Friendly, Professional, or Strict voice",
  },
  {
    id: "gemini:Kore",
    label: "Kore — Gemini 2.5 Flash TTS",
    provider: "gemini",
    voiceName: "Kore",
    tone: "Firm & Professional",
    requiresKey: "gemini",
  },
  {
    id: "gemini:Puck",
    label: "Puck — Gemini 2.5 Flash TTS",
    provider: "gemini",
    voiceName: "Puck",
    tone: "Warm & Friendly",
    requiresKey: "gemini",
  },
  {
    id: "gemini:Charon",
    label: "Charon — Gemini 2.5 Flash TTS",
    provider: "gemini",
    voiceName: "Charon",
    tone: "Deep & Authoritative (Strict)",
    requiresKey: "gemini",
  },
  {
    id: "gemini:Aoede",
    label: "Aoede — Gemini 2.5 Flash TTS",
    provider: "gemini",
    voiceName: "Aoede",
    tone: "Bright & Articulate",
    requiresKey: "gemini",
  },
  {
    id: "gemini:Fenrir",
    label: "Fenrir — Gemini 2.5 Flash TTS",
    provider: "gemini",
    voiceName: "Fenrir",
    tone: "Direct Technical Lead",
    requiresKey: "gemini",
  },
  {
    id: "gemini:Leda",
    label: "Leda — Gemini 2.5 Flash TTS",
    provider: "gemini",
    voiceName: "Leda",
    tone: "Calm Mentor",
    requiresKey: "gemini",
  },
  {
    id: "gemini-pro:Kore",
    label: "Kore HD — Gemini 2.5 Pro TTS",
    provider: "gemini-pro",
    voiceName: "Kore",
    tone: "Studio Expressive",
    requiresKey: "gemini",
  },
  {
    id: "gemini-pro:Fenrir",
    label: "Fenrir HD — Gemini 2.5 Pro TTS",
    provider: "gemini-pro",
    voiceName: "Fenrir",
    tone: "Studio Staff Engineer",
    requiresKey: "gemini",
  },
  {
    id: "openai:alloy",
    label: "Alloy — OpenAI TTS",
    provider: "openai",
    voiceName: "alloy",
    tone: "Balanced Corporate",
    requiresKey: "openai",
  },
  {
    id: "openai:nova",
    label: "Nova — OpenAI TTS",
    provider: "openai",
    voiceName: "nova",
    tone: "Warm & Clear",
    requiresKey: "openai",
  },
  {
    id: "openai:onyx",
    label: "Onyx — OpenAI TTS",
    provider: "openai",
    voiceName: "onyx",
    tone: "Deep & Strict",
    requiresKey: "openai",
  },
  {
    id: "openai:echo",
    label: "Echo — OpenAI TTS",
    provider: "openai",
    voiceName: "echo",
    tone: "Crisp Male",
    requiresKey: "openai",
  },
  {
    id: "openai:shimmer",
    label: "Shimmer — OpenAI TTS",
    provider: "openai",
    voiceName: "shimmer",
    tone: "Expressive",
    requiresKey: "openai",
  },
  {
    id: "elevenlabs:21m00Tcm4TlvDq8ikWAM",
    label: "Rachel — ElevenLabs Turbo",
    provider: "elevenlabs",
    voiceName: "21m00Tcm4TlvDq8ikWAM",
    tone: "Natural Conversational",
    requiresKey: "elevenlabs",
  },
  {
    id: "elevenlabs:pNInz6obpgDQGcFmaJgB",
    label: "Adam — ElevenLabs Turbo",
    provider: "elevenlabs",
    voiceName: "pNInz6obpgDQGcFmaJgB",
    tone: "Deep Executive",
    requiresKey: "elevenlabs",
  },
  {
    id: "browser:default",
    label: "Browser Native SpeechSynthesis",
    provider: "browser",
    voiceName: "default",
    tone: "Zero-latency local OS voice",
  },
];

export function defaultGeminiVoiceForPersonality(
  personality: "FRIENDLY" | "PROFESSIONAL" | "STRICT"
): string {
  if (personality === "FRIENDLY") return "Puck";
  if (personality === "STRICT") return "Charon";
  return "Kore";
}

export function pcmToWavBuffer(
  pcmBuffer: Buffer,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16
): Buffer {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

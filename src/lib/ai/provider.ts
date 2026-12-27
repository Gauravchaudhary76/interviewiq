import { generateText, streamText, Output, type LanguageModel, type ModelMessage } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import type { z } from "zod";
import { execFileSync } from "child_process";
import { ensureDbReady, getDatabaseMode } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";

export class AiConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiConfigurationError";
  }
}

export type SupportedProvider =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openai-compatible";

export interface ResolvedModel {
  model: LanguageModel;
  provider: SupportedProvider;
  modelName: string;
  source: "user_config" | "env";
}

function buildLanguageModel(
  provider: SupportedProvider,
  apiKey: string,
  modelName?: string | null,
  baseUrl?: string | null
): { model: LanguageModel; modelName: string } {
  switch (provider) {
    case "gemini": {
      const name = modelName?.trim() || "gemini-3.5-flash-lite";
      const google = createGoogleGenerativeAI({ apiKey });
      return { model: google(name), modelName: name };
    }
    case "openai": {
      const name = modelName?.trim() || "gpt-4.1-mini";
      const openai = createOpenAI({ apiKey });
      return { model: openai(name), modelName: name };
    }
    case "anthropic": {
      const name = modelName?.trim() || "claude-sonnet-4-20250514";
      const anthropic = createAnthropic({ apiKey });
      return { model: anthropic(name), modelName: name };
    }
    case "openai-compatible": {
      const name = modelName?.trim() || "llama-3.3-70b-versatile";
      const openaiCompat = createOpenAI({
        apiKey,
        baseURL: baseUrl?.trim() || "https://api.openai.com/v1",
      });
      return { model: openaiCompat(name), modelName: name };
    }
  }
}

export async function resolveAiModelForUser(userId?: string): Promise<ResolvedModel> {
  if (userId) {
    const db = await ensureDbReady();
    const configs = await db.apiProviderConfig.findMany({
      where: {
        userId,
        isActive: true,
        provider: { in: ["gemini", "openai", "anthropic", "openai-compatible"] },
      },
      orderBy: { updatedAt: "desc" },
    });

    for (const cfg of configs) {
      try {
        const key = decryptSecret(cfg.encryptedKey);
        if (key.trim()) {
          const provider = cfg.provider as SupportedProvider;
          const built = buildLanguageModel(provider, key.trim(), cfg.modelName, cfg.baseUrl);
          return {
            ...built,
            provider,
            source: "user_config",
          };
        }
      } catch {
        // Ignore malformed record and continue checking fallbacks
      }
    }
  }

  const preferred = (process.env.AI_PROVIDER ?? "gemini").toLowerCase();
  const candidates: SupportedProvider[] = [
    preferred as SupportedProvider,
    "gemini",
    "openai",
    "anthropic",
    "openai-compatible",
  ];

  for (const p of candidates) {
    if (p === "gemini" && process.env.GEMINI_API_KEY?.trim()) {
      const built = buildLanguageModel(
        "gemini",
        process.env.GEMINI_API_KEY.trim(),
        process.env.AI_MODEL
      );
      return { ...built, provider: "gemini", source: "env" };
    }
    if (p === "openai" && process.env.OPENAI_API_KEY?.trim()) {
      const built = buildLanguageModel(
        "openai",
        process.env.OPENAI_API_KEY.trim(),
        process.env.AI_MODEL
      );
      return { ...built, provider: "openai", source: "env" };
    }
    if (p === "anthropic" && process.env.ANTHROPIC_API_KEY?.trim()) {
      const built = buildLanguageModel(
        "anthropic",
        process.env.ANTHROPIC_API_KEY.trim(),
        process.env.AI_MODEL
      );
      return { ...built, provider: "anthropic", source: "env" };
    }
    if (
      p === "openai-compatible" &&
      process.env.OPENAI_BASE_URL?.trim() &&
      process.env.OPENAI_API_KEY?.trim()
    ) {
      const built = buildLanguageModel(
        "openai-compatible",
        process.env.OPENAI_API_KEY.trim(),
        process.env.OPENAI_COMPATIBLE_MODEL || process.env.AI_MODEL,
        process.env.OPENAI_BASE_URL.trim()
      );
      return { ...built, provider: "openai-compatible", source: "env" };
    }
  }

  throw new AiConfigurationError(
    "No AI provider API key is configured. Add your Gemini, OpenAI, Anthropic, or OpenAI-compatible API key in Settings → API Configuration or in .env."
  );
}

export async function generateStructuredAi<T>(params: {
  userId?: string;
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  temperature?: number;
}): Promise<{ data: T; provider: string; modelName: string }> {
  const resolved = await resolveAiModelForUser(params.userId);
  const result = await generateText({
    model: resolved.model,
    system: params.system,
    prompt: params.prompt,
    output: Output.object({ schema: params.schema }),
    temperature: params.temperature ?? 0.3,
  });

  return {
    data: result.output as T,
    provider: resolved.provider,
    modelName: resolved.modelName,
  };
}

export async function generateTextAi(params: {
  userId?: string;
  system: string;
  prompt: string;
  temperature?: number;
}): Promise<{ text: string; provider: string; modelName: string }> {
  const resolved = await resolveAiModelForUser(params.userId);
  const result = await generateText({
    model: resolved.model,
    system: params.system,
    prompt: params.prompt,
    temperature: params.temperature ?? 0.4,
  });
  return {
    text: result.text,
    provider: resolved.provider,
    modelName: resolved.modelName,
  };
}

export async function streamConversationAi(params: {
  userId?: string;
  system: string;
  messages: ModelMessage[];
  temperature?: number;
}) {
  const resolved = await resolveAiModelForUser(params.userId);
  const result = streamText({
    model: resolved.model,
    system: params.system,
    messages: params.messages,
    temperature: params.temperature ?? 0.6,
  });
  return { result, provider: resolved.provider, modelName: resolved.modelName };
}

function commandExists(cmd: string): boolean {
  try {
    const checker = process.platform === "win32" ? "where" : "which";
    execFileSync(checker, [cmd], { stdio: "ignore", timeout: 1500 });
    return true;
  } catch {
    return false;
  }
}

export async function getIntegrationStatus(userId?: string) {
  let aiConfigured = false;
  let aiProvider: string | null = null;
  let aiModel: string | null = null;
  let aiSource: string | null = null;

  try {
    const resolved = await resolveAiModelForUser(userId);
    aiConfigured = true;
    aiProvider = resolved.provider;
    aiModel = resolved.modelName;
    aiSource = resolved.source;
  } catch {
    aiConfigured = false;
  }

  let hasGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  let hasOpenAiKey = Boolean(process.env.OPENAI_API_KEY?.trim());
  let hasElevenLabsKey = Boolean(process.env.ELEVENLABS_API_KEY?.trim());
  let hasJudge0Key = Boolean(process.env.JUDGE0_API_KEY?.trim());

  if (userId) {
    const db = await ensureDbReady();
    const userCfgs = await db.apiProviderConfig.findMany({
      where: { userId, isActive: true },
      select: { provider: true },
    });
    const set = new Set(userCfgs.map((c) => c.provider));
    if (set.has("gemini")) hasGeminiKey = true;
    if (set.has("openai")) hasOpenAiKey = true;
    if (set.has("elevenlabs")) hasElevenLabsKey = true;
    if (set.has("judge0")) hasJudge0Key = true;
  }

  const execProvider = (process.env.CODE_EXECUTION_PROVIDER ?? "worker").toLowerCase();
  const localRuntimes = {
    javascript: commandExists("node"),
    python: commandExists("python") || commandExists("python3"),
    java: commandExists("javac") && commandExists("java"),
    cpp: commandExists("g++") || commandExists("clang++"),
  };

  return {
    database: {
      mode: getDatabaseMode(),
      ephemeralServerless: Boolean(process.env.VERCEL) && getDatabaseMode() === "pglite",
      status: "connected",
    },
    ai: {
      configured: aiConfigured,
      provider: aiProvider,
      model: aiModel,
      source: aiSource,
    },
    voice: {
      ttsMode: hasGeminiKey
        ? "gemini-2.5-tts"
        : hasElevenLabsKey
          ? "elevenlabs"
          : hasOpenAiKey
            ? "openai"
            : "browser-speech-synthesis",
      sttMode: hasOpenAiKey ? "openai-whisper+browser" : "browser-speech-recognition",
      serverTtsConfigured: hasGeminiKey || hasElevenLabsKey || hasOpenAiKey,
      serverSttConfigured: hasOpenAiKey,
      availableVoiceProviders: {
        gemini: hasGeminiKey,
        openai: hasOpenAiKey,
        elevenlabs: hasElevenLabsKey,
        browser: true,
      },
    },
    codeExecution: {
      provider: execProvider,
      remoteConfigured:
        (execProvider === "piston" && Boolean(process.env.PISTON_API_URL)) ||
        (execProvider === "judge0" && Boolean(process.env.JUDGE0_API_URL && hasJudge0Key)),
      localRuntimes,
    },
  };
}

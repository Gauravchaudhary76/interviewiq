import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { encryptSecret, maskApiKey } from "@/lib/crypto";
import { generateTextAi } from "@/lib/ai/provider";

const upsertKeySchema = z.object({
  provider: z.enum([
    "gemini",
    "openai",
    "anthropic",
    "openai-compatible",
    "elevenlabs",
    "judge0",
  ]),
  apiKey: z.string().trim().min(6, "API key appears too short."),
  baseUrl: z.string().trim().url().optional().or(z.literal("")),
  modelName: z.string().trim().max(120).optional().or(z.literal("")),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const configs = await db.apiProviderConfig.findMany({
    where: { userId: auth.user.userId },
    select: {
      id: true,
      provider: true,
      maskedKey: true,
      baseUrl: true,
      modelName: true,
      isActive: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ configs });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();

    if (body?.action === "test") {
      const result = await generateTextAi({
        userId: auth.user.userId,
        system: "You are a connectivity verification assistant. Reply with one short word: OK.",
        prompt: "Reply with OK.",
        temperature: 0,
      });
      return NextResponse.json({
        ok: true,
        provider: result.provider,
        modelName: result.modelName,
        reply: result.text.trim(),
      });
    }

    const parsed = upsertKeySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid API configuration." },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    const encryptedKey = encryptSecret(parsed.data.apiKey);
    const maskedKey = maskApiKey(parsed.data.apiKey);

    const saved = await db.apiProviderConfig.upsert({
      where: {
        userId_provider: {
          userId: auth.user.userId,
          provider: parsed.data.provider,
        },
      },
      update: {
        encryptedKey,
        maskedKey,
        baseUrl: parsed.data.baseUrl || null,
        modelName: parsed.data.modelName || null,
        isActive: parsed.data.isActive ?? true,
      },
      create: {
        userId: auth.user.userId,
        provider: parsed.data.provider,
        encryptedKey,
        maskedKey,
        baseUrl: parsed.data.baseUrl || null,
        modelName: parsed.data.modelName || null,
        isActive: parsed.data.isActive ?? true,
      },
      select: {
        id: true,
        provider: true,
        maskedKey: true,
        baseUrl: true,
        modelName: true,
        isActive: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ config: saved });
  } catch (err) {
    console.error("API config error:", err);
    const message = err instanceof Error ? err.message : "Failed to save or test API key.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const provider = req.nextUrl.searchParams.get("provider");
  if (!provider) {
    return NextResponse.json({ error: "Provider parameter is required." }, { status: 400 });
  }

  const db = await ensureDbReady();
  await db.apiProviderConfig.deleteMany({
    where: {
      userId: auth.user.userId,
      provider,
    },
  });

  return NextResponse.json({ success: true });
}

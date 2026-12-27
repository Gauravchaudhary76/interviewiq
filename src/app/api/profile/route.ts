import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  headline: z.string().trim().max(160).optional().nullable(),
  targetRole: z.string().trim().max(100).optional().nullable(),
  targetCompany: z.string().trim().max(100).optional().nullable(),
  experienceLevel: z.string().trim().max(80).optional(),
  collegeOrCompany: z.string().trim().max(120).optional().nullable(),
  degree: z.string().trim().max(120).optional().nullable(),
  graduationYear: z.number().int().min(1980).max(2035).optional().nullable(),
  primaryLanguages: z.array(z.string().trim().max(40)).max(20).optional(),
  bio: z.string().trim().max(1000).optional().nullable(),
});

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const db = await ensureDbReady();
  const user = await db.user.findUnique({
    where: { id: auth.user.userId },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      profile: true,
      preferences: true,
    },
  });

  return NextResponse.json({ user });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile data." },
      { status: 400 }
    );
  }

  const db = await ensureDbReady();
  const { name, ...profileFields } = parsed.data;

  if (name) {
    await db.user.update({
      where: { id: auth.user.userId },
      data: { name },
    });
  }

  const profile = await db.userProfile.upsert({
    where: { userId: auth.user.userId },
    update: {
      ...profileFields,
      primaryLanguages: profileFields.primaryLanguages ?? undefined,
    },
    create: {
      userId: auth.user.userId,
      ...profileFields,
      primaryLanguages: profileFields.primaryLanguages ?? [],
    },
  });

  return NextResponse.json({ profile });
}

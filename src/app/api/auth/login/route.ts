import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady, getDatabaseMode } from "@/lib/db";
import { setSessionCookie, signSessionToken, verifyPassword } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit(`auth:login:${ip}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials." },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    const user = await db.user.findUnique({
      where: { email: parsed.data.email },
    });

    if (!user) {
      if (Boolean(process.env.VERCEL) && getDatabaseMode() === "pglite") {
        return NextResponse.json(
          {
            error:
              "Account not found in temporary serverless storage (no cloud DATABASE_URL is connected in Vercel yet). Please click 'Create an account' to start, or connect a PostgreSQL DATABASE_URL in Vercel.",
          },
          { status: 401 }
        );
      }
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Failed to sign in." }, { status: 500 });
  }
}

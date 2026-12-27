import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ensureDbReady } from "@/lib/db";
import { requireApiUser } from "@/lib/require-user";
import { encryptSecret } from "@/lib/crypto";
import { fetchGitHubUser } from "@/lib/github/client";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser();
  if (!auth.ok) return NextResponse.redirect(new URL("/login", req.url));

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const cookieStore = await cookies();
  const stored = cookieStore.get("iiq_gh_oauth_state")?.value;
  cookieStore.delete("iiq_gh_oauth_state");

  if (!code || !state || !stored || stored !== `${auth.user.userId}:${state}`) {
    return NextResponse.redirect(new URL("/resume?tab=github&gh_error=invalid_state", req.url));
  }

  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/resume?tab=github&gh_error=oauth_not_configured", req.url));
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    });

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      scope?: string;
      error?: string;
    };

    if (!tokenJson.access_token) {
      return NextResponse.redirect(new URL("/resume?tab=github&gh_error=token_exchange_failed", req.url));
    }

    const ghUser = await fetchGitHubUser(tokenJson.access_token);
    const db = await ensureDbReady();

    await db.gitHubConnection.upsert({
      where: { userId: auth.user.userId },
      update: {
        githubId: ghUser.githubId,
        username: ghUser.username,
        avatarUrl: ghUser.avatarUrl,
        profileUrl: ghUser.profileUrl,
        encryptedToken: encryptSecret(tokenJson.access_token),
        scopes: tokenJson.scope || "read:user",
      },
      create: {
        userId: auth.user.userId,
        githubId: ghUser.githubId,
        username: ghUser.username,
        avatarUrl: ghUser.avatarUrl,
        profileUrl: ghUser.profileUrl,
        encryptedToken: encryptSecret(tokenJson.access_token),
        scopes: tokenJson.scope || "read:user",
      },
    });

    return NextResponse.redirect(new URL("/resume?tab=github&gh_connected=1", req.url));
  } catch (err) {
    console.error("GitHub OAuth callback error:", err);
    return NextResponse.redirect(new URL("/resume?tab=github&gh_error=oauth_failed", req.url));
  }
}
